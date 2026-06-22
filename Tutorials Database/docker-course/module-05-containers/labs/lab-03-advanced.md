# Lab 03 (Advanced) — Build a Mini Health-Monitoring Script

## Objectives

- Combine `inspect`, `stats`, and `ps` into a monitoring script
- Detect unhealthy containers programmatically
- Practice Go template usage with `docker inspect`

## Steps

### Step 1: Run a few containers, including one that will become unhealthy

```bash
docker run -d --name healthy-web nginx
docker run -d --name api-with-healthcheck \
  --health-cmd="wget -qO- http://localhost:80 || exit 1" \
  --health-interval=5s --health-retries=2 --health-timeout=2s \
  nginx
docker run -d --name will-die alpine sh -c "sleep 5 && exit 1"
```

### Step 2: Write a monitoring script

```bash
cat > monitor.sh << 'SCRIPT'
#!/bin/bash
echo "=== Container Health Report ==="
for c in $(docker ps -a --format '{{.Names}}'); do
  status=$(docker inspect -f '{{.State.Status}}' "$c")
  health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$c")
  exitcode=$(docker inspect -f '{{.State.ExitCode}}' "$c")
  oom=$(docker inspect -f '{{.State.OOMKilled}}' "$c")
  printf "%-25s status=%-10s health=%-10s exit=%-5s oom=%s\n" "$c" "$status" "$health" "$exitcode" "$oom"
done

echo ""
echo "=== Resource Usage (running containers) ==="
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"
SCRIPT
chmod +x monitor.sh
```

### Step 3: Run it immediately

```bash
./monitor.sh
```

### Step 4: Wait and run again

```bash
sleep 15
./monitor.sh
```

### Step 5: Extend the script — alert on unhealthy/exited containers

```bash
cat >> monitor.sh << 'SCRIPT'

echo ""
echo "=== ALERTS ==="
for c in $(docker ps -a --format '{{.Names}}'); do
  health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$c")
  status=$(docker inspect -f '{{.State.Status}}' "$c")
  if [ "$health" = "unhealthy" ] || { [ "$status" = "exited" ] && [ "$(docker inspect -f '{{.State.ExitCode}}' "$c")" != "0" ]; }; then
    echo "ALERT: $c is in a bad state (status=$status, health=$health)"
  fi
done
SCRIPT
./monitor.sh
```

## Expected Output

- First run: `healthy-web` running, `api-with-healthcheck` health=`starting`, `will-die` running
- Second run (after 15s): `api-with-healthcheck` health=`healthy`, `will-die` status=`exited`, exit=`1`
- ALERTS section flags `will-die`

## Verification Checklist

- [ ] Script correctly reports status, health, exit code, and OOM flag for each container
- [ ] `docker stats --no-stream` integrated into the report
- [ ] ALERTS section correctly identifies the failed container

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `health=none` for all containers | No `--health-cmd` or `HEALTHCHECK` defined in image | Expected for `healthy-web`/`will-die`; only `api-with-healthcheck` has one |
| Script errors on `{{.State.Health}}` for containers without healthcheck | Go template needs the `if` guard | Already handled via `{{if .State.Health}}...{{else}}none{{end}}` |

## Cleanup

```bash
docker rm -f healthy-web api-with-healthcheck will-die
```

## Why This Matters

This is a simplified version of what Kubernetes liveness/readiness probes, ECS health checks, and tools like `docker-autoheal` do continuously. Understanding `docker inspect`'s JSON structure and Go templates is a core DevOps skill used in countless automation scripts, monitoring exporters, and CI/CD health gates.
