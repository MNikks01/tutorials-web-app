# Scenario-Based Troubleshooting

These are "here's a broken system, walk me through how you'd fix it" questions — the format many DevOps interviews use instead of (or in addition to) pure knowledge questions. For each, the suggested approach references specific commands and the relevant module — practice these hands-on (Module 17's labs are designed exactly for this).

---

**Scenario 1: A container exits immediately after `docker run`, with no error visible in the terminal.**

> **Approach:** `docker ps -a` to find the container (it's `Exited`), then `docker logs <container>` to see stdout/stderr from its brief run — this usually reveals an application crash (uncaught exception, missing env var, syntax error). Check the exit code via `docker inspect <container> --format '{{.State.ExitCode}}'`: `127` means the `CMD`/`ENTRYPOINT` binary doesn't exist (Dockerfile typo or wrong base image), `1` is typically an application-level error visible in logs, `137` would be unusual for an *immediate* exit (OOM on startup is possible but rarer than a code error). If logs are empty, the issue may be before the application even starts — try overriding the entrypoint to drop into a shell: `docker run -it --entrypoint sh <image>` and manually run the intended command to see the raw error.

---

**Scenario 2: A multi-container application works fine when started with `docker compose up`, but after a host reboot, some containers can't connect to others.**

> **Approach:** This is often a startup-order problem masked by `depends_on` without health conditions — on a fresh `compose up`, builds/pulls take time, naturally staggering startup; after a reboot, all containers attempt to start near-simultaneously and a database may not be ready when a dependent service first connects. Fix: add `healthcheck:` to dependency services and `depends_on: { <service>: { condition: service_healthy } }` to dependents (Module 09), AND ensure the application itself has connection retry logic with backoff — `depends_on` only affects initial container start order, not runtime resilience if the dependency restarts later. Also check `restart: unless-stopped` (or `always`) is set on every service so they come back up automatically after a host reboot in the first place.

---

**Scenario 3: Your Node.js API container's memory usage climbs steadily over 24 hours until it's OOM-killed, then the cycle repeats.**

> **Approach:** Classic memory leak signature. First confirm via `docker inspect` (`OOMKilled: true`) and `docker stats`/Prometheus history showing the sawtooth pattern (Module 14/16). Common Node.js causes: event listeners added on each request without removal (e.g., adding a listener to a shared EventEmitter inside a request handler), unbounded in-memory caches/maps that grow with unique keys, database connections opened but not closed/returned to a pool, or closures holding references to large objects longer than needed. Investigation: take heap snapshots at intervals (`--inspect` + Chrome DevTools, or `heapdump` package) and compare growth between snapshots to find what's accumulating. As a stopgap (NOT a fix), `restart: unless-stopped` combined with a reasonable `mem_limit` turns a slow leak into periodic restarts rather than unpredictable failures — but the leak itself needs fixing.

---

**Scenario 4: A `docker build` that used to take 30 seconds now takes 8 minutes, with no Dockerfile changes.**

> **Approach:** Check what DID change — likely candidates: `package-lock.json`/`package.json` changed (invalidating the `npm ci` layer's cache, forcing a full reinstall — Module 16's layer ordering lesson), the build is running on a different machine/CI runner with no warm cache (first build after a cache eviction or on a new runner), or `.dockerignore` is missing/incomplete and the build context now includes a large new directory (e.g., someone committed a `node_modules` folder or large binary assets) — check build context size in the build output ("Sending build context to Docker daemon: X MB"). If it's CI-specific, confirm `type=gha` (or equivalent) cache is configured and hasn't expired (7-day GHA cache eviction). If it's a genuine dependency change, consider `RUN --mount=type=cache,target=/root/.npm` so future dependency changes don't require full re-downloads.

---

**Scenario 5: In production, an Nginx container serving a React app returns a blank page, but `docker logs` shows no errors.**

> **Approach:** A blank page with no server-side error usually means the issue is client-side (browser console errors, network tab 404s for JS/CSS bundles) — check those first (this is where MERN debugging skills transfer directly). Common causes: the multi-stage build copied the wrong directory (e.g., `dist/` vs `build/` — Vite vs CRA produce different output directory names, and a Dockerfile copied from a template for the other tool), the Nginx config's `root` directive points to the wrong path inside the container (`docker exec <container> ls /usr/share/nginx/html` to verify files are actually there), or the app makes API calls to a hardcoded `localhost:3000` that doesn't resolve in the deployed environment (should be a relative path proxied by Nginx, or an environment-specific API URL baked in at build time — Module 13).

---

**Scenario 6: A scheduled job (cron-like container) ran successfully in staging but silently does nothing in production — no errors, no output, no effect.**

> **Approach:** "Silently does nothing" with zero logs strongly suggests the container isn't running AT ALL, or is running but exiting before reaching application code. Check: is the container/task actually being scheduled (ECS scheduled tasks, Kubernetes CronJobs, or whatever orchestration is used) — `aws ecs list-tasks` or `kubectl get jobs` to confirm executions are happening. If executions ARE happening but produce no logs, check the logging configuration is correctly set up for THIS environment (Module 14) — a missing `awslogs-group` or misconfigured log driver in production (that exists correctly in staging) would cause exactly this symptom: the job runs and exits normally, but its output goes nowhere. Also verify environment-specific configuration (database connection strings, feature flags) isn't causing the job to determine "there's nothing to do" and exit early — add explicit logging at the start of the job (Module 17's general principle: when in doubt, add more logging at decision points) to disambiguate "didn't run" from "ran but found nothing to process."

---

**Scenario 7: You need to roll back a bad deployment RIGHT NOW — the new version is causing 500 errors for all users. Walk through your immediate response across Compose, ECS, and Kubernetes.**

> **Approach (Compose/single host):** `docker compose pull <service>:<previous-tag>` (assuming the previous image is still in the registry — this is why immutable SHA tags matter, Q1 of the CI/CD section) then `docker compose up -d <service>` to recreate just that service with the old image — fast, but brief downtime as the container restarts. **Approach (ECS):** `aws ecs update-service --cluster X --service Y --task-definition <previous-revision-arn> --force-new-deployment` — ECS performs a rolling update back to the previous task definition revision, with zero downtime if `minimumHealthyPercent` keeps capacity up throughout. **Approach (Kubernetes):** `kubectl rollout undo deployment/<name>` — instantly reverts to the previous ReplicaSet's Pod template, with the same rolling-update guarantees as a forward deployment. In all cases, the postmortem (Module 18 principles) should examine why the bad deployment passed CI/CD checks (insufficient test coverage? a difference between staging and production environments?) — the rollback is the immediate fix, not the resolution.

---

**Scenario 8: Two different engineers get different results running `docker build` on the same Dockerfile and same Git commit.**

> **Approach:** This is a reproducibility failure — investigate what's NOT pinned. Check the base image tag: `node:18` (a moving tag, resolves to whatever the latest `18.x.x` patch is at build time) vs `node:18.19.0-alpine` or a digest pin (`node:18-alpine@sha256:...`) — if engineer A built last week and engineer B builds today, `node:18` may have moved underneath them. Check `package-lock.json`/`yarn.lock` is committed and `npm ci` (which respects the lockfile exactly) is used instead of `npm install` (which can update the lockfile based on `package.json` ranges). Check for any `RUN curl <url>` or `ADD <url>` fetching content that could change over time without a checksum verification. The fix across all of these is the same principle: pin everything that affects the build to an immutable reference (digest, lockfile, checksum) so "same Dockerfile + same commit" truly means "same image," which is foundational for Module 18's CI/CD reliability.
