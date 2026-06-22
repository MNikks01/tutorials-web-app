# Lab 01 (Beginner) — Pull, Tag, and Push to Docker Hub

## Objectives

- Build a trivial image
- Tag it for your own Docker Hub namespace
- Push and pull it back

## Prerequisites

- Free Docker Hub account (https://hub.docker.com)

## Steps

### Step 1: Login

```bash
docker login
```

### Step 2: Create a trivial image

```bash
mkdir tag-lab && cd tag-lab
cat > Dockerfile << 'EOF'
FROM alpine:3.19
RUN echo "Hello from $(whoami)" > /hello.txt
CMD ["cat", "/hello.txt"]
EOF
docker build -t hello-lab:1.0 .
```

### Step 3: Run it

```bash
docker run --rm hello-lab:1.0
```

### Step 4: Tag for your Docker Hub namespace

```bash
docker tag hello-lab:1.0 <your-dockerhub-username>/hello-lab:1.0
docker tag hello-lab:1.0 <your-dockerhub-username>/hello-lab:latest
```

### Step 5: Push both tags

```bash
docker push <your-dockerhub-username>/hello-lab:1.0
docker push <your-dockerhub-username>/hello-lab:latest
```

### Step 6: Remove local images and pull back

```bash
docker rmi hello-lab:1.0 <your-dockerhub-username>/hello-lab:1.0 <your-dockerhub-username>/hello-lab:latest
docker pull <your-dockerhub-username>/hello-lab:1.0
docker run --rm <your-dockerhub-username>/hello-lab:1.0
```

## Expected Output

- `docker run --rm hello-lab:1.0` prints `Hello from root`
- Both tags appear on hub.docker.com under your account
- After removing and re-pulling, the container still prints the same message

## Verification Checklist

- [ ] Image builds successfully
- [ ] Both tags pushed and visible on Docker Hub
- [ ] Image successfully removed locally and re-pulled
- [ ] Re-pulled image runs identically

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `denied: requested access to the resource is denied` | Not logged in, or username mismatch in tag | `docker login` again; ensure tag starts with your exact Docker Hub username |
| `unauthorized: incorrect username or password` | Bad credentials, or 2FA requires access token | Create a Docker Hub access token and use it as the password |
