# Lab 03 (Advanced) — The "Secret in an Earlier Layer" Problem

## Objectives

- Demonstrate that deleting a file in a later Dockerfile layer does NOT remove it from the image
- Extract a "secret" from an image's layer history
- Understand why this matters for security (Module 15 preview)

## Steps

### Step 1: Build a (deliberately) vulnerable image

```bash
mkdir secret-lab && cd secret-lab
cat > Dockerfile << 'EOF'
FROM alpine:3.19
WORKDIR /app

# BAD PRACTICE: copying a secret then deleting it
COPY secret.txt /app/secret.txt
RUN cat /app/secret.txt && rm /app/secret.txt

CMD ["sh", "-c", "echo 'App running, secret should be gone'"]
EOF

echo "SUPER_SECRET_API_KEY=sk-12345abcdef" > secret.txt
docker build -t secret-demo:1.0 .
```

### Step 2: Confirm the file is "gone" inside the final container

```bash
docker run --rm secret-demo:1.0 sh -c "ls /app && cat /app/secret.txt"
```

This should fail / show no `secret.txt`.

### Step 3: But inspect the layer history

```bash
docker history --no-trunc secret-demo:1.0
```

Notice a layer corresponding to the `COPY secret.txt` instruction.

### Step 4: Extract the layer and find the secret

```bash
docker save secret-demo:1.0 -o secret-demo.tar
mkdir extracted && tar -xf secret-demo.tar -C extracted
ls extracted
```

Find the layer tarball corresponding to the `COPY` step (you can match it via `docker history --no-trunc` size, or just grep all layers):

```bash
for f in extracted/*/layer.tar; do
  echo "=== $f ==="
  tar -tf "$f" | grep -i secret
done
```

Extract and view it:

```bash
for f in extracted/*/layer.tar; do
  tar -xf "$f" -C /tmp/layer-check 2>/dev/null || (mkdir -p /tmp/layer-check && tar -xf "$f" -C /tmp/layer-check)
  if [ -f /tmp/layer-check/app/secret.txt ]; then
    echo "FOUND IN: $f"
    cat /tmp/layer-check/app/secret.txt
  fi
  rm -rf /tmp/layer-check
done
```

### Step 5: The fix — multi-stage build (preview of Module 11)

```bash
cat > Dockerfile.fixed << 'EOF'
FROM alpine:3.19 AS builder
WORKDIR /app
COPY secret.txt /app/secret.txt
RUN cat /app/secret.txt > /app/derived_output.txt && rm /app/secret.txt

FROM alpine:3.19
WORKDIR /app
COPY --from=builder /app/derived_output.txt /app/derived_output.txt
CMD ["cat", "/app/derived_output.txt"]
EOF
docker build -f Dockerfile.fixed -t secret-demo:fixed .
docker save secret-demo:fixed -o secret-demo-fixed.tar
mkdir extracted-fixed && tar -xf secret-demo-fixed.tar -C extracted-fixed
for f in extracted-fixed/*/layer.tar; do tar -tf "$f" | grep -i secret && echo "FOUND in $f"; done
echo "Search complete (should find nothing)"
```

> Note: even the multi-stage "fix" here only avoids the secret in the **final image** — the builder stage image is still built locally and could be cached. The real fix for actual secrets is BuildKit's `--mount=type=secret` (covered in Module 06/15), which never writes the secret to any layer at all.

## Expected Output

- Step 2: `secret.txt` not found in the running container
- Step 3: `docker history` shows a layer for the `COPY secret.txt` step with non-zero size
- Step 4: the secret value `SUPER_SECRET_API_KEY=sk-12345abcdef` is found inside an extracted layer tarball
- Step 5: the multi-stage final image does not contain `secret.txt` in any of its layers

## Verification Checklist

- [ ] Confirmed secret is invisible at runtime but present in image layers
- [ ] Successfully extracted the secret from the saved image tarball
- [ ] Understood why multi-stage builds (with discipline) reduce — but `--mount=type=secret` eliminates — this exposure

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Can't find secret in any layer.tar | Layer ordering/digest naming differs by Docker version | `grep -r "SUPER_SECRET" extracted/` to brute-force search all files |
| `docker save` produces unexpected directory structure | OCI vs Docker manifest format differences | Look for `manifest.json` in the extracted tarball to map layers to Dockerfile steps |

## Why This Matters

This is one of the most commonly cited Docker security mistakes in real incidents — committed `.env` files, AWS credentials, and SSH keys baked into images that were later pushed to **public** Docker Hub repositories, exposing secrets to anyone who pulls the image. Module 15 covers proper secrets management (`--mount=type=secret`, runtime env injection, secret managers).
