# Debugging Flowchart Cheatsheet

## Exit code reference

| Exit code | Meaning | Typical cause |
|---|---|---|
| `0` | Success | Normal completion |
| `1` | Generic application error | Uncaught exception, failed startup check |
| `127` | Command not found | Dockerfile `CMD`/`ENTRYPOINT` typo, wrong base image missing a binary |
| `137` | `128 + SIGKILL (9)` | OOM kill, or `docker kill` |
| `143` | `128 + SIGTERM (15)` | Graceful shutdown (`docker stop`) — expected |

## First-response decision tree

```mermaid
graph TD
    A[Container not behaving as expected] --> B{docker ps -a:<br/>is it running?}
    B -->|Exited| C[docker logs container]
    B -->|Running but unresponsive| D{Healthcheck status?<br/>docker inspect}
    C --> E{Exit code?}
    E -->|127| F[CMD/ENTRYPOINT typo<br/>or missing binary]
    E -->|137| G[OOM-killed:<br/>check docker inspect OOMKilled]
    E -->|1 / other| H[Check logs for stack trace]
    D -->|unhealthy| I[Run healthcheck command manually<br/>via docker exec]
    D -->|healthy but no response| J[Check network:<br/>docker inspect Networks,<br/>docker exec getent hosts]
```

## Commands by symptom

### "Container exits immediately"
```bash
docker ps -a                                          # find it (Exited)
docker logs <container>
docker inspect <container> --format '{{.State.ExitCode}}'
docker run -it --entrypoint sh <image>                # override entrypoint to poke around
```

### "OOM-killed / restarting in a loop"
```bash
docker inspect <container> --format '{{.State.OOMKilled}}'
docker stats --no-stream
# check Node.js heap limit vs container memory limit
docker inspect <container> --format '{{.HostConfig.Memory}}'
```

### "Can't connect to another service"
```bash
docker compose ps                                      # is the target running?
docker exec <caller> getent hosts <target-service>     # DNS resolution
docker exec <target> netstat -tlnp                     # is it listening?
docker network inspect <network-name>                  # both on same network?
```

### "Container has no shell (distroless/scratch)"
```bash
# Sidecar sharing the target's network + PID namespace
docker run -it --rm --network container:<target> --pid container:<target> nicolaka/netshoot

# Copy files out for offline inspection
docker cp <container>:/app/config.json ./config.json

# Docker Desktop debug toolbox
docker debug <container>
```

### "Build is suddenly slow"
```bash
# Check build context size in the output:
# "Sending build context to Docker daemon: X MB"  <- check .dockerignore
docker build --progress=plain --no-cache -t myapp .   # see exact timings per step
```

### "Works locally, fails after deploy"
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml config  # resolved config diff
docker exec <container> env                            # compare env vars between environments
```

## Logs

```bash
docker logs -f --tail 200 --since 10m <container>
docker compose logs -f <service>
docker inspect <container> --format '{{.HostConfig.LogConfig}}'  # confirm logging driver
```

## General principle

When in doubt, ADD MORE LOGGING at decision points before assuming the worst. "Silently does nothing" is almost always "isn't running at all" or "exits before reaching the code you think it reaches."
