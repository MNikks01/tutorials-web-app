# Lab 02 (Intermediate) — Self-Hosted Registry and Tagging Strategies

## Objectives

- Run a private registry locally
- Practice a multi-tag CI-style workflow (SHA tag + environment tag)
- Inspect the registry's storage layout

## Steps

### Step 1: Run a local registry

```bash
docker run -d -p 5000:5000 --name registry --restart always \
  -v registry-data:/var/lib/registry \
  registry:2
```

### Step 2: Build an image and simulate a CI tagging workflow

```bash
mkdir tag-lab && cd tag-lab
cat > Dockerfile << 'EOF'
FROM alpine
CMD ["echo", "version 1"]
EOF

# Simulate a git SHA
GIT_SHA=$(echo "fakecommit123" | sha256sum | cut -c1-7)
echo "Simulated git SHA: $GIT_SHA"

docker build -t localhost:5000/myapp:$GIT_SHA -t localhost:5000/myapp:staging .
```

### Step 3: Push both tags

```bash
docker push localhost:5000/myapp:$GIT_SHA
docker push localhost:5000/myapp:staging
```

### Step 4: Promote staging -> production by re-tagging the SAME digest (no rebuild)

```bash
docker pull localhost:5000/myapp:staging
docker tag localhost:5000/myapp:staging localhost:5000/myapp:production
docker push localhost:5000/myapp:production

# Verify all three tags point to the same digest
docker inspect localhost:5000/myapp:$GIT_SHA --format '{{index .RepoDigests 0}}'
docker inspect localhost:5000/myapp:staging --format '{{index .RepoDigests 0}}'
docker inspect localhost:5000/myapp:production --format '{{index .RepoDigests 0}}'
```

### Step 5: Explore the registry's API and storage

```bash
curl http://localhost:5000/v2/_catalog
curl http://localhost:5000/v2/myapp/tags/list

docker exec registry ls -la /var/lib/registry/docker/registry/v2/repositories/myapp
```

## Expected Output

- Step 4: all three `docker inspect` commands print the **same** digest — proving "promotion" was a re-tag, not a rebuild
- Step 5: `_catalog` lists `myapp`; `tags/list` shows `[<sha>, "staging", "production"]`

## Verification Checklist

- [ ] Local registry running and accessible at `localhost:5000`
- [ ] Three tags pushed, all referencing identical content (same digest)
- [ ] Understand: "promote to production" = re-tag a tested digest, not rebuild from source
- [ ] Explored registry storage layout under `/var/lib/registry`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `http: server gave HTTP response to HTTPS client` | Docker defaults to HTTPS for registries | For `localhost` registries this usually works out of the box; for other hostnames add to `insecure-registries` in Docker daemon config |
| Digests differ between tags | Image was rebuilt between tagging steps | Use `docker tag` to copy an existing image's reference, don't rebuild |

## Cleanup

```bash
docker rm -f registry
docker volume rm registry-data
cd .. && rm -rf tag-lab
```
