# Lab 01 (Beginner) — Full Container Lifecycle Walkthrough

## Objectives

- Exercise every command from this module in sequence
- Build muscle memory for the create → start → stop → remove cycle

## Steps

### Step 1: Create (without starting) and start separately

```bash
docker create --name lifecycle-demo nginx
docker ps -a    # shows "Created" status
docker start lifecycle-demo
docker ps       # shows "Up"
```

### Step 2: Inspect

```bash
docker inspect -f '{{.State.Status}}' lifecycle-demo
docker inspect -f '{{.State.Pid}}' lifecycle-demo
docker inspect -f '{{.NetworkSettings.IPAddress}}' lifecycle-demo
```

### Step 3: Exec in and explore

```bash
docker exec -it lifecycle-demo sh
# inside container:
ps aux
cat /etc/nginx/nginx.conf | head -5
exit
```

### Step 4: Logs

```bash
docker logs lifecycle-demo
docker logs -f --tail 5 lifecycle-demo &
curl localhost   # if you mapped a port; otherwise docker exec curl localhost inside
sleep 2
kill %1   # stop the background log follow
```

### Step 5: Stats snapshot

```bash
docker stats --no-stream lifecycle-demo
```

### Step 6: Copy a file out

```bash
docker cp lifecycle-demo:/etc/nginx/nginx.conf ./nginx.conf
cat ./nginx.conf | head -5
```

### Step 7: Stop, start, restart

```bash
docker stop lifecycle-demo
docker ps -a
docker start lifecycle-demo
docker restart lifecycle-demo
```

### Step 8: Remove

```bash
docker stop lifecycle-demo
docker rm lifecycle-demo
docker ps -a
```

## Expected Output

- Container progresses through Created → Up → Exited → Up → removed
- `inspect` returns valid status, PID, and IP address
- `nginx.conf` successfully copied to host
- Final `docker ps -a` shows no `lifecycle-demo`

## Verification Checklist

- [ ] Used `create` and `start` separately (not `run`)
- [ ] Extracted at least 3 fields via `docker inspect -f`
- [ ] Successfully `exec`'d into the container
- [ ] Copied a file out with `docker cp`
- [ ] Container fully removed at the end

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker exec` hangs | Container not actually running (check `docker ps`) | `docker start lifecycle-demo` first |
| `docker cp` "no such file" | Wrong path | `docker exec lifecycle-demo find / -name nginx.conf` |
