# Lab 01 (Beginner) — Push an Image to Docker Hub

## Objectives

- Build an image, tag it for your Docker Hub account, and push it
- Pull it back down on a different "machine" (simulated via `docker rmi` + pull)

## Prerequisites

- A free Docker Hub account (https://hub.docker.com)

## Steps

### Step 1: Build a small image

```bash
mkdir registry-lab && cd registry-lab
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
RUN echo "console.log('Hello from registry lab')" > index.js
CMD ["node", "index.js"]
EOF
docker build -t registry-lab:1.0 .
docker run --rm registry-lab:1.0
```

### Step 2: Log in to Docker Hub

```bash
docker login
```

### Step 3: Tag for your namespace

```bash
docker tag registry-lab:1.0 <your-dockerhub-username>/registry-lab:1.0
```

### Step 4: Push

```bash
docker push <your-dockerhub-username>/registry-lab:1.0
```

### Step 5: Simulate a fresh machine — remove local images and pull

```bash
docker rmi registry-lab:1.0 <your-dockerhub-username>/registry-lab:1.0
docker images | grep registry-lab   # should be empty

docker pull <your-dockerhub-username>/registry-lab:1.0
docker run --rm <your-dockerhub-username>/registry-lab:1.0
```

### Step 6: Pull by digest

```bash
docker inspect <your-dockerhub-username>/registry-lab:1.0 --format '{{index .RepoDigests 0}}'
# copy the digest, then:
docker pull <your-dockerhub-username>/registry-lab@sha256:<digest>
```

## Expected Output

- Step 1: prints `Hello from registry lab`
- Step 4: push completes, layers uploaded
- Step 5: image successfully re-pulled and runs identically
- Step 6: pulling by digest succeeds, referencing the exact same image content

## Verification Checklist

- [ ] Image visible on hub.docker.com under your account
- [ ] Successfully removed and re-pulled the image
- [ ] Pulled by digest successfully

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `denied: requested access to the resource is denied` | Tag doesn't match your logged-in username, or not logged in | `docker login` again; confirm tag prefix matches your username exactly |
| `toomanyrequests: rate limit exceeded` | Anonymous pull rate limit | `docker login` (authenticated pulls have higher limits) |

## Cleanup

```bash
docker rmi <your-dockerhub-username>/registry-lab:1.0
cd .. && rm -rf registry-lab
```

(Optionally delete the repository from hub.docker.com if you don't want it public.)
