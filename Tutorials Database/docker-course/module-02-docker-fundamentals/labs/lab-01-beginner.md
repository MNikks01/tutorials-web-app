# Lab 01 (Beginner) — Core CLI Tour

## Objectives

- Get comfortable with the core Docker CLI surface
- Understand image vs container lifecycle commands

## Steps

### Step 1: Pull a few images

```bash
docker pull node:18-alpine
docker pull mongo:6
docker pull redis:7-alpine
```

### Step 2: List images

```bash
docker images
```

### Step 3: Run, name, and inspect a container

```bash
docker run -d --name redis-test redis:7-alpine
docker ps
docker inspect redis-test | head -50
```

### Step 4: Stop, start, restart

```bash
docker stop redis-test
docker ps -a
docker start redis-test
docker restart redis-test
```

### Step 5: Logs and exec

```bash
docker logs redis-test
docker exec -it redis-test redis-cli ping
```

### Step 6: Remove

```bash
docker stop redis-test
docker rm redis-test
```

## Expected Output

- `docker images` shows `node`, `mongo`, `redis` with sizes and tags
- `docker inspect` returns a large JSON blob describing the container's config, network, mounts
- `redis-cli ping` returns `PONG`
- After `docker rm`, `docker ps -a` no longer lists `redis-test`

## Verification Checklist

- [ ] All three images appear in `docker images`
- [ ] `redis-test` transitions through created → running → stopped → running states
- [ ] `redis-cli ping` returns `PONG`
- [ ] Container fully removed at the end

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `Error response from daemon: Conflict. The container name "/redis-test" is already in use` | Old container with same name exists | `docker rm redis-test` first, or use `docker rm -f redis-test` |
| `docker exec` returns "container is not running" | Redis crashed or container stopped | `docker logs redis-test` to check why |
