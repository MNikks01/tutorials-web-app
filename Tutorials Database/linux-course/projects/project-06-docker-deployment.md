# Project 6: Deploy the App via Docker

## Objective

Containerize the MERN app's backend and frontend using multi-stage Dockerfiles, orchestrate with `docker-compose` (including MongoDB as a container), and replace PM2-based deployment with container-based deployment.

## Prerequisites

- Completed Project 2 (working MERN app code).
- Module 16 (Linux for Docker) — namespaces, cgroups, multi-stage builds, OverlayFS.

## Step-by-Step Instructions

### 1. Install Docker (Module 16)

```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Allow your user to run docker without sudo (Module 16 security note: this user effectively has root-equivalent access)
sudo usermod -aG docker $USER
newgrp docker

docker --version
docker compose version
```

### 2. Write the backend Dockerfile (multi-stage, Module 16)

```bash
cd ~/apps/mern-app/backend
nano Dockerfile
```

```dockerfile
# Stage 1: install dependencies
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --production

# Stage 2: final runtime image
FROM node:18-alpine
WORKDIR /app

# Run as non-root (Module 13/16 security)
RUN addgroup -g 1001 nodejs && adduser -S nodeuser -u 1001
COPY --from=deps /app/node_modules ./node_modules
COPY --chown=nodeuser:nodejs . .

USER nodeuser
EXPOSE 5000

# Use tini as PID 1 for proper signal handling (Module 16)
ENTRYPOINT ["node"]
CMD ["server.js"]
```

```bash
cat > .dockerignore << 'EOF'
node_modules
.env
.git
EOF
```

### 3. Write the frontend Dockerfile (multi-stage build serving via nginx)

```bash
cd ~/apps/mern-app/frontend
nano Dockerfile
```

```dockerfile
# Stage 1: build the React app
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve with nginx
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

```bash
cat > nginx.conf << 'EOF'
server {
    listen 80;

    location / {
        root /usr/share/nginx/html;
        try_files $uri /index.html;
    }

    location /api/ {
        proxy_pass http://backend:5000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
EOF

cat > .dockerignore << 'EOF'
node_modules
build
.git
EOF
```

### 4. Write docker-compose.yml

```bash
cd ~/apps/mern-app
nano docker-compose.yml
```

```yaml
version: '3.8'

services:
  mongo:
    image: mongo:7
    restart: unless-stopped
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_PASSWORD}
    volumes:
      - mongo-data:/data/db
    networks:
      - app-network
    # Do NOT expose MongoDB's port externally - only accessible within app-network

  backend:
    build: ./backend
    restart: unless-stopped
    environment:
      PORT: 5000
      MONGO_URI: mongodb://admin:${MONGO_PASSWORD}@mongo:27017/mernapp?authSource=admin
    depends_on:
      - mongo
    networks:
      - app-network
    deploy:
      resources:
        limits:
          memory: 256M   # cgroup memory limit, Module 16

  frontend:
    build: ./frontend
    restart: unless-stopped
    ports:
      - "80:80"
    depends_on:
      - backend
    networks:
      - app-network

networks:
  app-network:
    driver: bridge

volumes:
  mongo-data:
```

```bash
# Create .env for compose (gitignored)
cat > .env << 'EOF'
MONGO_PASSWORD=CHANGE_THIS_PASSWORD
EOF
echo ".env" >> .gitignore
```

### 5. Stop the old PM2-based services

```bash
pm2 delete all
pm2 save
sudo systemctl stop nginx
sudo systemctl disable nginx   # docker-compose's frontend container handles this now
```

### 6. Build and run

```bash
docker compose up -d --build

# Check status
docker compose ps
docker compose logs -f backend
```

## Verification

```bash
curl http://localhost/
curl http://localhost/api/items
curl http://localhost/health 2>/dev/null || curl http://localhost/api/  # adjust based on your routes

# Inspect resource limits (Module 16)
docker stats --no-stream

# Inspect networking - confirm mongo is NOT reachable from host
docker compose exec backend ping -c1 mongo   # works (internal network)
nc -zv localhost 27017   # should fail/timeout - not exposed
```

## Troubleshooting

- **`backend` can't connect to `mongo`**: in Docker Compose's bridge network, services reach each other by SERVICE NAME (`mongo`), not `localhost` — verify `MONGO_URI` uses `mongo` as the hostname.
- **Permission denied on docker commands**: did you run `newgrp docker` or log out/in after `usermod -aG docker`?
- **Frontend can't reach `/api/`**: the frontend's nginx config proxies to `backend:5000` — this only resolves correctly INSIDE the Docker network; verify `depends_on` and that both containers are on `app-network`.
- **Out of memory during frontend build**: `npm run build` for React is memory-hungry; on small instances, increase swap (Module 14) or build on a larger machine and just deploy the built image.

## What You Learned

- Multi-stage Docker builds for both Node.js and React (Module 16)
- Docker Compose service orchestration, internal networking, and volumes
- cgroup memory limits via `deploy.resources.limits`
- Replacing PM2+nginx (process-based) with container-based deployment

**Previous:** [Project 5](./project-05-deployment-script.md) | **Next:** [Project 7 — Deploy on AWS EC2](./project-07-aws-ec2-deployment.md)
