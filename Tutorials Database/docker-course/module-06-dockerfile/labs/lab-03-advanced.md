# Lab 03 (Advanced) — BuildKit Secret Mounts for Private npm Packages

## Objectives

- Use `--mount=type=secret` to provide an npm auth token at build time
- Verify the secret is NOT present in the final image or its layer history

## Prerequisites

- BuildKit enabled (default in modern Docker; verify with `docker buildx version`)

## Steps

### Step 1: Set up a project simulating a private package install

```bash
mkdir secret-mount-lab && cd secret-mount-lab
cat > package.json << 'EOF'
{
  "name": "secret-mount-lab",
  "version": "1.0.0",
  "dependencies": { "express": "^4.19.2" }
}
EOF
cat > server.js << 'EOF'
console.log("App running");
EOF

# Simulate a private npm token
echo "//registry.npmjs.org/:_authToken=FAKE_TOKEN_abc123" > npm_token.txt
echo "npm_token.txt" >> .gitignore
```

### Step 2: Dockerfile using secret mount

```dockerfile
# syntax=docker/dockerfile:1
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./

# The secret is mounted only for this RUN instruction, never written to a layer
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    npm install --omit=dev

COPY . .
CMD ["node", "server.js"]
```

### Step 3: Build with the secret

```bash
docker build --secret id=npmrc,src=npm_token.txt -t secret-mount-demo .
```

### Step 4: Verify the secret is NOT in the image

```bash
docker history --no-trunc secret-mount-demo
docker run --rm secret-mount-demo cat /root/.npmrc 2>&1 || echo "File does not exist - GOOD"
```

### Step 5: Extract all layers and grep for the token

```bash
docker save secret-mount-demo -o secret-mount-demo.tar
mkdir extracted && tar -xf secret-mount-demo.tar -C extracted
grep -r "FAKE_TOKEN_abc123" extracted/ && echo "LEAKED!" || echo "NOT FOUND - secret mount worked correctly"
```

### Step 6: Compare with the BAD approach (`ARG`/`ENV`)

```dockerfile
# Dockerfile.bad
FROM node:18-alpine
WORKDIR /app
ARG NPM_TOKEN
COPY package*.json ./
RUN echo "//registry.npmjs.org/:_authToken=${NPM_TOKEN}" > /root/.npmrc && npm install --omit=dev
COPY . .
CMD ["node", "server.js"]
```

```bash
docker build -f Dockerfile.bad --build-arg NPM_TOKEN=FAKE_TOKEN_abc123 -t secret-bad-demo .
docker save secret-bad-demo -o secret-bad-demo.tar
mkdir extracted-bad && tar -xf secret-bad-demo.tar -C extracted-bad
grep -r "FAKE_TOKEN_abc123" extracted-bad/ && echo "LEAKED! (as expected with ARG)" || echo "not found"
```

## Expected Output

- Step 4: `/root/.npmrc` does not exist in the final image (the secret mount is ephemeral, scoped to the single `RUN`)
- Step 5: `grep` finds nothing — `NOT FOUND - secret mount worked correctly`
- Step 6: `grep` on the bad image **finds** `FAKE_TOKEN_abc123` somewhere in the layer tarballs — demonstrating the leak

## Verification Checklist

- [ ] Secret-mount build succeeds and installs dependencies
- [ ] `/root/.npmrc` absent in final image
- [ ] Token absent from all layer tarballs of `secret-mount-demo`
- [ ] Token **present** in layer tarballs of `secret-bad-demo` (proving the contrast)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `the --secret flag is not supported` | BuildKit not enabled | `export DOCKER_BUILDKIT=1` (older Docker) or update Docker |
| `secret not found: id=npmrc` | Mismatched `id` between Dockerfile mount and `--secret` flag | Ensure both use `id=npmrc` |

## Cleanup

```bash
rm -rf extracted extracted-bad *.tar npm_token.txt
docker rmi secret-mount-demo secret-bad-demo
```

## Why This Matters

This is the production-correct way to handle: private npm/PyPI registry tokens, private git repo SSH keys, cloud credentials needed only at build time (e.g., to fetch a private base layer). It directly fixes the vulnerability demonstrated in Module 04's Lab 03.
