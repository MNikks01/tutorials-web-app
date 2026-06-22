# Interview Questions: Scenario-Based (Cross-Cutting)

These questions combine multiple modules and mirror real "what would you do" interview scenarios. Practice talking through your REASONING process, not just the final answer — interviewers are evaluating HOW you think.

---

**1. It's 2 AM. You get paged: "API response times have spiked from 100ms to 8 seconds, error rate climbing." Walk through your FIRST 10 minutes.**

> **Minute 0-1**: Acknowledge the page (stop further escalation), open the monitoring dashboard (Module 11/20) — look at the TIME the spike started, and check for CORRELATION with any recent deploy (Module 19) — "did this start right after a deploy?" is often the fastest path to root cause.
>
> **Minute 1-3**: SSH into an affected server (Module 12). Run `top`/`htop` (Module 04/06) — is CPU pegged? `free -h` (Module 06) — is memory exhausted/swapping? `df -h` (Module 14) — is a disk full? This triages between "resource exhaustion" vs "application/dependency issue."
>
> **Minute 3-5**: Check application logs (`journalctl -u app --since "15 minutes ago"` or `docker logs`/`kubectl logs`, Module 10/11/16/17) for error patterns — database connection timeouts? Unhandled exceptions? A specific endpoint dominating the errors?
>
> **Minute 5-7**: Check DEPENDENCIES — database (`mongosh --eval "db.serverStatus().connections"` for connection pool exhaustion, Module 14), external APIs (network connectivity, Module 07), or a downstream service the app calls.
>
> **Minute 7-10**: Based on findings, take a MITIGATING action: if it's a recent bad deploy, ROLLBACK (Module 19/20's rollback procedures) — this is often FASTER than root-causing the actual bug, and restores service while you investigate calmly. If it's resource exhaustion on one instance and you have multiple instances behind a load balancer, consider TEMPORARILY removing the bad instance from rotation while it's investigated. If it's database connection exhaustion, check if a recent code change introduced a connection leak (not closing connections/cursors).
>
> Throughout: communicate status to the team/stakeholders (even "still investigating, no ETA yet" is better than silence) — and START gathering diagnostic data NOW (Module 20's incident data collection) because some evidence (current process states, connection counts) disappears once you "fix" things.

---

**2. A new team member deployed code that works fine in their local Docker setup, but in the Kubernetes cluster, the Pod keeps getting OOMKilled. Locally, the same container uses 150MB; in the cluster, the Pod's memory limit is set to 128Mi. They ask you: "should we just raise the limit to 512Mi?"**

> First, understand WHY local usage (150MB, already exceeding the 128Mi limit) differs from what was apparently TESTED/approved at 128Mi — was the limit set based on outdated requirements, or is there a difference between the LOCAL and CLUSTER environment causing higher memory usage (Module 19's "works on my machine" pattern, Module 17 for the cluster-specific behavior)? Check: is the application doing something environment-dependent that uses more memory in the cluster (e.g., connection pool sizes configured via environment variables that differ between local `.env` and the cluster's ConfigMap)? Is there a MEMORY LEAK that takes longer to manifest locally (developer restarts their local container frequently, but a long-running Pod accumulates more)? Check `kubectl top pod` over TIME — does memory usage PLATEAU around 150-200MB (consistent with local), or does it CONTINUE GROWING (a leak, where even 512Mi just delays the eventual OOM kill, Module 11)? If it plateaus at a level reasonably above 128Mi (and below a sensible new limit), THEN raising the limit to something like 256Mi (with headroom, but not an arbitrary 4x jump to 512Mi which could mask future regressions and waste cluster resources/affect the scheduler's bin-packing) is reasonable — but PAIR this with adding memory monitoring/alerting so future leaks or growth are caught proactively rather than via OOMKilled Pods. The answer to "should we just raise the limit" is "investigate first, then set an INFORMED limit with monitoring — not a blind 4x increase."

---

**3. Your CI/CD pipeline (Module 19) has been deploying successfully for months. Today, a deploy succeeded (all green checkmarks) but the new feature isn't visible to users. How do you investigate?**

> Work BACKWARD through the deployment pipeline (Module 19/20): (1) Confirm the EXPECTED CODE is actually running — SSH/exec into the running container and check the deployed code's git commit hash (`git rev-parse HEAD` in the deployed directory, or check an embedded build version/commit endpoint if the app exposes one) — does it match the commit that triggered the pipeline? If NOT, the deployment step itself didn't actually update the running instance (perhaps `docker compose up -d` didn't pull the new image because of an image TAG issue — e.g., everything tagged `:latest` and Docker didn't see a "change" to trigger a pull). (2) If the CORRECT code IS running, check if there's a CACHING layer between the user and the app — CDN cache, browser cache, or nginx `proxy_cache` (Module 15) serving STALE responses. (3) Check if the feature is behind a FEATURE FLAG or environment-variable-gated configuration that wasn't updated as part of THIS deploy (e.g., `ENABLE_NEW_FEATURE=true` needs to be set in the server's `.env`/ConfigMap, Module 15/17, separately from the code deploy). (4) If running multiple instances behind a load balancer (Module 18/20), check if ALL instances were updated — perhaps the deploy script only updated SOME instances (a partial rolling deploy that didn't complete, or a script bug that only targets one server). (5) Check browser DevTools network tab — is the user's browser actually loading the NEW JavaScript bundle (check the bundle filename/hash) or a CACHED old one?

---

**4. You're asked to set up a new staging environment that mirrors production as closely as possible, but on a budget — production runs on 3 EC2 instances behind a load balancer with a managed database. What do you propose, and what tradeoffs would you explain to your manager?**

> Propose: a SINGLE EC2 instance running the application via Docker Compose (Module 16) — including a CONTAINERIZED database (rather than a managed RDS instance) for cost savings, since staging doesn't need production's availability/backup guarantees. Use the SAME Docker images/Dockerfiles as production (Module 16/19) — this is the MOST IMPORTANT similarity, since it ensures "what's tested in staging is what's deployed to production" at the APPLICATION level. Use a SMALLER instance type (e.g., `t3.small` vs production's larger instances) — acceptable since staging doesn't need to handle production load, just functional testing.
>
> TRADEOFFS to communicate: (1) Staging WON'T catch issues related to LOAD BALANCING/multi-instance behavior (e.g., session affinity bugs, race conditions between instances) — if these are a concern, occasionally running a "load test against staging with the app scaled to 2+ containers" could partially mitigate this. (2) A containerized database in staging behaves DIFFERENTLY from a managed RDS instance in terms of performance characteristics, backup/restore behavior, and some managed-service-specific features (read replicas, automated failover) — staging won't validate these. (3) Single-instance staging means staging itself has NO redundancy — acceptable for a non-production environment, but the team should know "staging being down" doesn't have the same incident-response urgency as production. (4) Cost savings should be QUANTIFIED (e.g., "staging costs ~$30/month vs an estimated ~$300/month for a production-mirror setup") so the tradeoff decision is informed, not just assumed.

---

**5. A junior engineer asks you to review a Dockerfile and docker-compose.yml before they deploy to production. What are the top things you'd look for?**

> Security (Module 13/16): does the Dockerfile specify a non-root `USER`? Are secrets (API keys, database passwords) hardcoded in the Dockerfile/image (visible via `docker history`) rather than passed as environment variables/secrets at runtime? Does `docker-compose.yml` expose ports that shouldn't be PUBLIC (e.g., a database port mapped to the host with `ports:` instead of being internal-only)?
>
> Image size/build efficiency (Module 16): is it a multi-stage build? Is `.dockerignore` present (excluding `node_modules`, `.git`, `.env`)? Is the dependency-installation layer ordered BEFORE copying application code (for cache efficiency)?
>
> Resource limits (Module 16/17/20): does `docker-compose.yml` specify memory limits? Without them, a runaway container could consume ALL of the host's memory, affecting OTHER containers/services on the same host.
>
> Restart policy and health: is `restart: unless-stopped` (or similar) set, so the container restarts automatically on crash/reboot (Module 10's systemd-equivalent for containers)? Is there a `HEALTHCHECK` instruction or equivalent external health check (Module 19/20)?
>
> Logging (Module 11/20): does the service log to STDOUT/STDERR (Docker's expected pattern, captured by `docker logs`/journald) rather than writing to files inside the container (which would be LOST when the container is removed, and could fill the container's writable layer)? Is log rotation configured (`logging.options.max-size`)?
>
> Signal handling (Module 06/15/16): does the application handle `SIGTERM` for graceful shutdown? Is `init: true` (or `tini`) used if the application doesn't reap zombie processes itself (relevant if the app spawns child processes)?
>
> Environment-specific configuration (Module 15): are there any HARDCODED values (URLs, ports) that should instead come from environment variables, so the SAME image can be used across dev/staging/production with different configuration injected at runtime (12-factor app principles)?

---

**6. Your manager asks: "We're moving from a single EC2 instance to Kubernetes. What changes for our Linux/ops team, and what stays the same?"**

> What STAYS THE SAME (Module 17's core message): the application is STILL a Linux process running in a container with namespaces and cgroups — debugging skills (`top`, `ps`, checking logs, understanding exit codes, OOM kills, networking with `ss`/`curl`) are ALL STILL DIRECTLY APPLICABLE, just accessed via `kubectl exec`/`kubectl logs` instead of direct SSH. Understanding Docker images, layers, and Dockerfiles is unchanged. Security principles (least privilege, non-root containers, capability dropping) are unchanged, just expressed via `securityContext` instead of `docker run` flags.
>
> What CHANGES: instead of manually SSHing to specific servers, the team interacts primarily via `kubectl` against the CLUSTER — "which node is my Pod on" becomes less relevant for day-to-day work (though still useful for deep debugging). DEPLOYMENT shifts from imperative scripts (Module 20's deploy script with SSH) to DECLARATIVE manifests (`kubectl apply`, or GitOps tools like ArgoCD) — the team needs to learn YAML manifest structure, and concepts like Deployments/ReplicaSets/Services/Ingress. NETWORKING becomes more abstract — Services and DNS-based service discovery REPLACE hardcoded IPs/ports in configuration, and understanding CNI/kube-proxy becomes relevant for deep network debugging (Module 17). SCALING becomes DECLARATIVE (`kubectl scale` or autoscalers) rather than manually launching new EC2 instances. The team will need to learn NEW TOOLS (`kubectl`, `helm`, possibly a service mesh) — but the underlying Linux mental model from this entire course remains the FOUNDATION that makes these new tools comprehensible rather than "magic."

---

**7. You discover that a production server has 15 different SSH keys in `~/.ssh/authorized_keys` for the `deploy` user, accumulated over 2 years, and nobody is sure which are still needed. How do you safely clean this up?**

> (Module 12/13/20) DON'T simply delete keys immediately — this could lock out someone who needs access (e.g., an automated system, or a team member who only deploys occasionally). Instead: (1) AUDIT first — check `/var/log/auth.log` (Module 11) for `Accepted publickey` entries over a meaningful time window (e.g., 90 days) to see WHICH keys (by fingerprint) have ACTUALLY been used recently — `ssh-keygen -lf` can compute a fingerprint from a public key to compare against auth.log entries (auth.log shows the key fingerprint that authenticated). (2) For keys NOT used in 90 days, REACH OUT to the team — "is this key (fingerprint X) still needed? It belongs to ___" — based on any comments/labels in `authorized_keys` (well-maintained files have a comment per key indicating its owner/purpose). (3) For keys CONFIRMED unused/unowned, REMOVE them — but consider a STAGED approach: first comment them out (prefix with `#`) for a week, monitor for any failed-login complaints, THEN delete fully. (4) Going forward, establish a PROCESS: each key should be DEDICATED to one person/system with a clear comment, keys should be ROTATED/REMOVED when someone leaves the team or a system is decommissioned, and ideally move toward a CENTRALIZED SSH key management solution (AWS Systems Manager Session Manager, which doesn't require SSH keys at all, or an SSH certificate authority) rather than managing `authorized_keys` files manually across servers.

---

**8. A company's "deployment process" is a Google Doc with manual steps: "1. SSH into server. 2. cd to app directory. 3. git pull. 4. npm install. 5. pm2 restart all." They ask you to improve this with minimal initial investment. What's your prioritized plan?**

> (Module 19/20 synthesis) Prioritize by RISK REDUCTION per unit of effort:
>
> **Step 1 (lowest effort, high value)**: Convert the manual steps into a SINGLE SHELL SCRIPT (`deploy.sh`, Module 09) on the server — eliminates "I forgot step 3" human error, and is a prerequisite for everything else. Add `set -euo pipefail` so the script STOPS on any failure rather than continuing with a partially-failed deploy.
>
> **Step 2**: Change `npm install` to `npm ci` (Module 19) — ensures reproducible installs matching `package-lock.json`.
>
> **Step 3**: Change `pm2 restart all` to `pm2 reload all` (Module 15) — zero-downtime if the app runs in PM2 cluster mode (verify `ecosystem.config.js` has `instances` > 1 and `exec_mode: 'cluster'`).
>
> **Step 4**: Add a HEALTH CHECK after the reload, with basic ROLLBACK on failure (Module 20's deployment script pattern) — if `curl -f /health` fails, `git reset --hard` to the previous commit and reload again.
>
> **Step 5**: Move execution from "someone manually SSHs and runs the script" to a CI/CD pipeline (Module 19) triggered on push to `main` — the script itself doesn't need to change much, just WHO/WHAT invokes it (a GitHub Actions workflow via SSH, using a restricted deploy key).
>
> **Step 6 (longer-term)**: Containerize the application (Module 16) for environment consistency, and consider Kubernetes (Module 17) if scaling/multi-instance management becomes a pain point.
>
> This plan delivers IMMEDIATE risk reduction (steps 1-4 can likely be done in a day) while setting up the FOUNDATION for full automation (steps 5-6) — rather than a big-bang rewrite that delays any improvement.
