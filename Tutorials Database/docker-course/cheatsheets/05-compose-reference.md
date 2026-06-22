# Docker Compose Reference Cheatsheet

## CLI commands

```bash
docker compose up -d                  # start all services, detached
docker compose up -d --build          # rebuild images first
docker compose up -d <service>        # start just one service (+ its dependencies)
docker compose down                   # stop and remove containers/networks
docker compose down -v                # also remove named volumes (data loss!)
docker compose ps                     # service status
docker compose logs -f <service>      # follow logs for one service
docker compose exec <service> sh      # shell into a running service
docker compose run --rm <service> <cmd>  # one-off command in a new container
docker compose restart <service>
docker compose stop / start
docker compose build --no-cache <service>
docker compose config                 # validate and print resolved config
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d  # multi-file
```

## Top-level keys

```yaml
services:    # the containers that make up your app
volumes:     # named volumes referenced by services
networks:    # custom networks referenced by services
configs:     # (Swarm) external config files
secrets:     # external/file-based secrets
```

## Service-level keys (most common)

```yaml
services:
  api:
    build:
      context: ./api
      dockerfile: Dockerfile
      target: production           # multi-stage build target
      args:
        NODE_ENV: production
    image: myapp/api:latest         # used if no `build`, or as the tag for a built image
    container_name: api             # avoid in multi-instance setups
    restart: unless-stopped         # no | always | on-failure | unless-stopped
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGO_URI=mongodb://db:27017/app
    env_file:
      - .env
    volumes:
      - ./src:/app/src               # bind mount (dev)
      - api_node_modules:/app/node_modules  # named volume
    networks:
      - backend-net
    depends_on:
      db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 10s
      timeout: 3s
      retries: 3
      start_period: 10s
    deploy:                          # resource limits (Compose v2 honors these without Swarm)
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

## depends_on with health conditions

```yaml
services:
  api:
    depends_on:
      db:
        condition: service_healthy   # waits for db's healthcheck to pass
      cache:
        condition: service_started   # just waits for container start (default)

  db:
    image: postgres:16
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5
```

> `depends_on` only controls startup order — it does NOT make a service wait if the dependency restarts later. The application itself needs connection retry/backoff logic.

## dev vs prod file split pattern

```bash
docker-compose.yml          # base: services, networks, images
docker-compose.override.yml # auto-loaded in dev: bind mounts, exposed debug ports
docker-compose.prod.yml     # explicit: resource limits, secrets, restart policies, no bind mounts
```

```bash
# dev (override.yml loaded automatically)
docker compose up -d

# prod (explicit file list, override.yml ignored)
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## Profiles (selectively start services)

```yaml
services:
  api:
    profiles: ["core"]
  worker:
    profiles: ["full"]
  admin-ui:
    profiles: ["full"]
```

```bash
docker compose --profile core up -d   # only services tagged "core" + untagged services
docker compose --profile full up -d
```

## Common mistakes

- Hardcoding secrets in `environment:` instead of `env_file` / Docker secrets.
- No `healthcheck` + `condition: service_healthy` -> race conditions on startup.
- Using `docker-compose.override.yml` settings (bind mounts, debug ports) in production.
- Not pinning image tags (`image: postgres` instead of `image: postgres:16.2`).
- Putting all services on one flat network with no segmentation.
