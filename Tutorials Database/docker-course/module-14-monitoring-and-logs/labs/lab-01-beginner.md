# Lab 01 (Beginner) — Logging Drivers, Rotation, and `docker stats`

## Objectives

- Inspect the default logging driver and configure rotation
- Generate logs and view them via `docker logs`
- Use `docker stats` to monitor live resource usage

## Prerequisites

- Docker installed
- A running container that produces ongoing output

## Steps

### Step 1: Run a container that logs continuously

```bash
docker run -d --name logger alpine sh -c 'i=0; while true; do echo "log line $i"; i=$((i+1)); sleep 1; done'
```

### Step 2: View logs

```bash
docker logs logger              # all logs so far
docker logs -f logger            # follow (Ctrl+C to stop)
docker logs --tail 5 logger      # last 5 lines
docker logs --since 10s logger   # last 10 seconds
```

### Step 3: Inspect the logging driver and find the log file

```bash
docker inspect logger --format '{{.HostConfig.LogConfig.Type}}'
docker inspect logger --format '{{.LogPath}}'

# (On Linux Docker hosts; on Docker Desktop this path is inside the VM)
```

### Step 4: Recreate with log rotation configured

```bash
docker rm -f logger
docker run -d --name logger \
  --log-driver json-file \
  --log-opt max-size=1m \
  --log-opt max-file=3 \
  alpine sh -c 'i=0; while true; do echo "log line $i"; i=$((i+1)); sleep 0.01; done'

docker inspect logger --format '{{json .HostConfig.LogConfig}}'
```

### Step 5: Monitor resource usage

```bash
docker stats --no-stream logger
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}"
```

### Step 6: Compose-level logging config

```bash
mkdir lab14-logging && cd lab14-logging
cat > compose.yaml << 'EOF'
services:
  logger:
    image: alpine
    command: sh -c 'i=0; while true; do echo "log line $$i"; i=$$((i+1)); sleep 1; done'
    logging:
      driver: json-file
      options:
        max-size: "5m"
        max-file: "2"
EOF

docker compose up -d
docker compose logs -f --tail 5
```

## Expected Output

- Step 2: timestamped log lines appear
- Step 4: `LogConfig` shows `max-size: 1m`, `max-file: 3`
- Step 5: live CPU/memory stats for the `logger` container
- Step 6: Compose stack runs with rotation configured

## Verification Checklist

- [ ] `docker logs` shows generated lines
- [ ] `LogConfig` reflects custom `max-size`/`max-file`
- [ ] `docker stats` shows live resource data
- [ ] Compose `logging:` block applied (verify with `docker inspect`)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker logs` shows nothing | Container exited immediately | `docker ps -a` to check exit code; check `docker logs` for startup errors |
| `.LogPath` file not accessible | Docker Desktop runs containers in a VM, not directly on macOS/Windows host filesystem | Use `docker logs` instead of accessing the file directly; or `docker exec` into a debug container with access to the Docker socket |
| `$i` not incrementing in Compose | `$` needs escaping as `$$` in Compose YAML command strings | Use `$$i` and `$$((i+1))` as shown |

## Cleanup

```bash
docker rm -f logger
docker compose down
cd .. && rm -rf lab14-logging
```
