# Module 10: Containers, Docker & ECS — React Integration

## Nginx + React in Docker (Production)

```dockerfile
# Dockerfile.frontend
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build    # Outputs to /app/dist

# Production: serve with nginx
FROM nginx:1.25-alpine

# Custom nginx config for SPA (handles React Router)
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

```nginx
# nginx.conf
events { worker_connections 1024; }

http {
  include       /etc/nginx/mime.types;
  default_type  application/octet-stream;
  sendfile      on;
  gzip          on;
  gzip_types    text/plain text/css application/json application/javascript;

  server {
    listen 80;
    root   /usr/share/nginx/html;
    index  index.html;

    # React Router: serve index.html for all non-asset routes
    location / {
      try_files $uri $uri/ /index.html;
    }

    # Long-lived cache for hashed static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2)$ {
      expires 1y;
      add_header Cache-Control "public, immutable";
    }

    # No cache for index.html (always serve latest)
    location = /index.html {
      add_header Cache-Control "no-cache";
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";
    add_header Referrer-Policy "strict-origin-when-cross-origin";
  }
}
```

## Environment Variables in React (Build Time)

React env vars are baked in at build time. For ECS, use build args:

```dockerfile
# In Dockerfile.frontend
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build   # VITE_API_URL is embedded in the JS bundle
```

```bash
# Build with API URL
docker build \
  --build-arg VITE_API_URL=https://api.yourdomain.com \
  -f Dockerfile.frontend \
  -t mern-frontend:latest .
```

**Alternative (recommended):** Inject config at runtime via an API endpoint. React fetches config on mount instead of baking it in. See Module 07 react-integration.md for the `useAppConfig` pattern.

## docker-compose for Full MERN Stack

```yaml
# docker-compose.full.yml
version: '3.9'

services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.frontend
      args:
        VITE_API_URL: http://localhost:5000
    ports:
      - "3000:80"
    depends_on:
      - api

  api:
    build:
      context: ./backend
    ports:
      - "5000:5000"
    environment:
      NODE_ENV: development
      MONGODB_URI: mongodb://mongo:27017/mernapp
    depends_on:
      mongo:
        condition: service_healthy

  mongo:
    image: mongo:7
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      retries: 5

volumes:
  mongo_data:
```

## CI: Build & Push React Image (GitHub Actions)

```yaml
# .github/workflows/deploy-frontend.yml
name: Deploy Frontend

on:
  push:
    branches: [main]
    paths: ['frontend/**']

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-role
          aws-region: us-east-1

      - name: Login to ECR
        id: ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push
        env:
          REGISTRY: ${{ steps.ecr.outputs.registry }}
          SHA: ${{ github.sha }}
        run: |
          docker build \
            --build-arg VITE_API_URL=https://api.yourdomain.com \
            -f frontend/Dockerfile.frontend \
            -t $REGISTRY/mern-frontend:$SHA \
            -t $REGISTRY/mern-frontend:latest \
            ./frontend

          docker push $REGISTRY/mern-frontend:$SHA
          docker push $REGISTRY/mern-frontend:latest

      - name: Deploy to ECS
        run: |
          aws ecs update-service \
            --cluster mern-production \
            --service mern-frontend \
            --force-new-deployment
          aws ecs wait services-stable \
            --cluster mern-production \
            --services mern-frontend
```

## React API Client with Container Health Check Display

```jsx
// src/components/SystemStatus.jsx
import { useQuery } from '@tanstack/react-query';
import apiClient from '../lib/apiClient';

export function SystemStatus() {
  const { data, isLoading } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => apiClient.get('/api/health').then(r => r.data),
    refetchInterval: 30_000,   // Poll every 30s
    retry: false,
  });

  if (isLoading) return null;

  return (
    <div className="fixed bottom-4 right-4 text-xs text-gray-400">
      <span className={data?.status === 'healthy' ? 'text-green-400' : 'text-red-400'}>
        ● {data?.status ?? 'unknown'}
      </span>
      {' '}| uptime: {Math.floor((data?.uptime || 0) / 60)}m
    </div>
  );
}
```
