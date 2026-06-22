# Module 17 — Debugging & Troubleshooting

## Folder Structure

```
module-17-debugging-and-troubleshooting/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module is a systematic toolkit for diagnosing container problems: containers that won't start, crash loops, networking failures, "works on my machine" discrepancies, and performance issues — bringing together diagnostic commands from across the course into structured workflows.

---

## 2. Why This Topic Exists

Every previous module assumed things work. In reality, containers fail to start, crash-loop, can't reach each other, or behave differently than on the developer's laptop. A systematic debugging approach turns "it's broken, I don't know why" into "here's exactly what's wrong and why."

---

## 3. Problem It Solves

- "The container exits immediately with no useful error"
- "It works with `docker run` but not in Compose"
- "The app can't connect to the database, but they're both running"
- "It works on my Mac but fails in CI/production"

---

## 4. The General Debugging Decision Tree

```mermaid
graph TD
    Start[Container Issue] --> Q1{Does it start?}
    Q1 -->|No| Exits[Check: docker logs,<br/>docker inspect exit code,<br/>CMD/ENTRYPOINT syntax]
    Q1 -->|Yes, but exits later| CrashLoop[Crash loop:<br/>docker logs --tail 50,<br/>check restart policy,<br/>app-level error handling]
    Q1 -->|Yes, runs| Q2{App reachable?}
    Q2 -->|No| Network[Network issue:<br/>port mapping, network mode,<br/>firewall, healthcheck]
    Q2 -->|Yes, but errors| AppLogic[App/data issue:<br/>env vars, DB connection,<br/>volume permissions]
    Q2 -->|Yes, slow| Perf[Performance:<br/>docker stats, resource limits,<br/>Module 16]
```

---

## 5. Container Won't Start

```bash
# Check exit code and reason
docker ps -a
docker inspect <container> --format '{{.State.ExitCode}} {{.State.Error}}'

# Common exit codes:
# 0   - clean exit
# 1   - general application error
# 125 - docker daemon error (bad command)
# 126 - command not executable
# 127 - command not found
# 137 - SIGKILL (often OOM-killed - check .State.OOMKilled)
# 143 - SIGTERM (graceful shutdown signal received)

# View logs even for exited containers
docker logs <container>

# Override entrypoint to get a shell instead of running CMD
docker run -it --entrypoint sh myimage
```

---

## 6. Crash Loops

```bash
docker compose up    # (without -d) to see logs streaming as it restarts

docker logs <container> --tail 50 --timestamps

# Check restart policy
docker inspect <container> --format '{{.HostConfig.RestartPolicy}}'

# Temporarily disable restart to investigate
docker update --restart=no <container>
docker start <container>
docker logs -f <container>
```

---

## 7. Networking Issues (Recap from Module 08)

```bash
# Is the container on the network you expect?
docker inspect <container> --format '{{json .NetworkSettings.Networks}}' | python3 -m json.tool

# Can it resolve other containers by name?
docker exec <container> getent hosts <other-container>
docker exec <container> nslookup <other-container>   # if available

# Is the port actually listening INSIDE the container?
docker exec <container> netstat -tlnp || docker exec <container> ss -tlnp

# Is the port mapping correct?
docker port <container>

# Can the host reach it?
curl localhost:<published-port>

# iptables NAT rules for the published port
sudo iptables -t nat -L DOCKER -n
```

---

## 8. "Works on My Machine" — Environment Drift

| Symptom | Likely Cause | Diagnostic |
|---|---|---|
| Different behavior on different hosts | Different image versions (`:latest` drift) | `docker inspect --format '{{.Image}}'`, compare digests |
| Works locally, fails in CI | Different env vars, missing `.env` file in CI | `docker compose config` to see resolved config |
| Works on amd64, fails on arm64 (Apple Silicon) | Architecture-specific binary in image | `docker image inspect --format '{{.Architecture}}'`, rebuild with `--platform` |
| File not found, but `COPY` looked right | `.dockerignore` excluding needed files, or build context wrong | `docker build --progress=plain` and check what's actually copied |

---

## 9. Interactive Debugging

```bash
# Shell into a running container
docker exec -it <container> sh    # or bash if available

# Run a NEW container from the same image with a shell, bypassing CMD
docker run -it --rm myimage sh

# Debug a container that has no shell (distroless) - attach a debug container
# to its network/process namespace (requires Docker 20.10+)
docker debug <container>    # Docker Desktop feature
# or
docker run -it --rm --pid=container:<container> --net=container:<container> nicolaka/netshoot
```

`nicolaka/netshoot` is a popular image packed with networking debug tools (curl, dig, tcpdump, iproute2) for attaching to minimal containers.

---

## 10. Volume and Permission Issues

```bash
# Check what's actually in a volume
docker run --rm -v myvolume:/data alpine ls -la /data

# Check ownership/permissions
docker run --rm -v myvolume:/data alpine stat /data

# Common fix: chown in an init step or entrypoint
docker run --rm -v myvolume:/data alpine chown -R 1000:1000 /data
```

---

## 11. Real-World Use Cases

- "Container exits with code 1 immediately" → `docker logs` shows a missing required env var → fix via `.env`/Compose `environment:`
- "API can't reach Mongo" → `docker exec api getent hosts mongo` returns nothing → containers are on different networks → fix `compose.yaml` network assignment
- "Image works locally, fails on the CI runner (arm64 Mac, amd64 CI)" → rebuild with `--platform linux/amd64` or use multi-platform builds (Module 16's `buildx`)

---

## 12. Production Use Cases

- `docker debug` / ephemeral debug containers are essential for distroless production images that have no shell
- Health check failures should be debuggable without modifying the running container — use `docker inspect ... .State.Health.Log` to see the history of healthcheck results

```bash
docker inspect <container> --format '{{json .State.Health}}' | python3 -m json.tool
```

---

## 13. Common Mistakes

1. Adding `print`/`console.log` debugging and rebuilding repeatedly instead of using `docker exec` to inspect a running container
2. Not checking `docker inspect ... .State.OOMKilled` — assuming a crash is an app bug when it's a memory limit
3. Debugging networking by adding `EXPOSE`/`ports` changes without checking `docker network inspect` first
4. Assuming `:latest` is the same image across environments
5. Giving up on a container with no shell instead of using a netshoot/debug sidecar

---

## 14. Best Practices

- Follow the decision tree: starts? → reachable? → correct behavior? → performant?
- Use `docker inspect` extensively — exit codes, OOMKilled, health logs, network config are all there
- Keep a debug toolbox image (`nicolaka/netshoot`) handy for minimal/distroless containers
- Reproduce production issues locally with the same image digest, not just the same tag
- Use `docker compose config` to see the fully resolved configuration (env vars substituted, overlays merged)

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Diagnose and fix 3 broken containers (bad CMD, missing env var, OOM)
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Debug a broken multi-container Compose networking scenario
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Debug a distroless container using a netshoot sidecar

---

## Assignments

1. Intentionally misconfigure the Module 13 stack in 3 different ways (wrong env var, wrong network, missing secret) and write down the diagnostic command sequence that identifies each.
2. Use `docker inspect ... .State.Health.Log` to view the healthcheck history of a running container — trigger a failure and observe the log entries.
3. Build a distroless image of any Node.js app from this course and practice debugging it with `nicolaka/netshoot`.
4. Write a one-page "first 5 commands I run when a container is misbehaving" runbook for your team.

---

## Interview Questions

**Q1: A container exits immediately after `docker run`. What's your diagnostic process?**
> First, `docker ps -a` to confirm it exited and get its ID/exit code. Then `docker logs <container>` to see any output before exit. Check `docker inspect --format '{{.State.ExitCode}}'` — exit code 0 means clean exit (maybe the CMD just isn't long-running, like a script that finishes), 1 is a general app error, 127 is command-not-found (bad CMD/ENTRYPOINT path), 137 suggests OOM-kill (`.State.OOMKilled`). If logs are empty, override the entrypoint with `docker run -it --entrypoint sh myimage` to poke around interactively.

**Q2: Two containers are on the same Compose network but can't reach each other. What do you check?**
> `docker network ls` and `docker inspect <network>` to confirm both containers are actually attached to the same network (a service might be on a different network than expected, especially with multiple networks defined). `docker exec <container> getent hosts <other>` to test DNS resolution. If DNS resolves but connection fails, check if the target's app is actually listening on the expected port inside its container (`docker exec <other> netstat -tlnp`) — it might be bound to `127.0.0.1` instead of `0.0.0.0`.

**Q3: How do you debug a distroless container that has no shell?**
> You can't `docker exec` into it directly (no shell binary). Options: (1) temporarily switch to a debug build of the same image with a shell for local debugging; (2) run a separate debug container sharing the target's network and/or PID namespace (`--net=container:<target> --pid=container:<target>`) using a tool-rich image like `nicolaka/netshoot`, then inspect processes/network from there; (3) Docker Desktop's `docker debug` command attaches an ephemeral toolbox to any container/image.

**Q4: How would you determine if "works on my machine, fails in CI" is due to image differences vs configuration differences?**
> Compare image digests (`docker inspect --format '{{.Image}}'` or the registry digest) — if they differ, it's an image/build difference (different base image version, different platform/architecture, dependency resolution differences). If digests match, it's a configuration difference — compare `docker compose config` output (fully resolved config with env vars substituted) between the two environments to spot differing env vars, volumes, or resource limits.

**Q5: What does `docker inspect ... .State.Health.Log` show, and how is it useful?**
> It shows the history of recent healthcheck executions: each entry includes the exit code, output, start/end time. This is useful for understanding WHY a container is marked unhealthy — e.g., seeing that the healthcheck command times out vs. returns a non-zero exit vs. the endpoint returns an error response, without needing to manually reproduce the healthcheck command.

---

## Advanced Concepts

- **`strace`/`ltrace`** inside containers (where available) for syscall-level debugging of why a binary fails
- **Core dumps** from containerized processes — configuring `ulimit -c unlimited` and a shared volume to capture crash dumps for post-mortem analysis
- **eBPF-based tools** (e.g., `bpftrace`, Pixie) for low-overhead production debugging without modifying containers

---

## Summary

- Systematic debugging: does it start? is it reachable? does it behave correctly? is it performant?
- `docker inspect` is the most underused debugging tool — exit codes, OOM status, health logs, network config all live there
- Distroless/minimal containers need sidecar-based debugging (netshoot pattern)
- "Works on my machine" usually traces to image digest differences or configuration drift — compare systematically, don't guess

**Next:** [Module 18 — Docker in CI/CD](../module-18-docker-in-cicd/README.md) — automating build, test, scan, and deploy pipelines.
