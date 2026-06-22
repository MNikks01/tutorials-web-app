# Cheatsheet: Docker on Linux

## Container Lifecycle (Module 16)

```bash
docker run image                   # run a container (foreground)
docker run -d image                  # run detached (background)
docker run -d -p 8080:80 --name web image  # detached, port mapping, named
docker run -it image bash               # interactive, with TTY (shell)
docker run --rm image                     # remove container when it exits

docker ps                  # list running containers
docker ps -a                 # list all containers (including stopped)
docker start CONTAINER         # start a stopped container
docker stop CONTAINER            # graceful stop (SIGTERM, then SIGKILL after timeout)
docker restart CONTAINER           # restart
docker rm CONTAINER                  # remove a stopped container
docker rm -f CONTAINER                 # force remove (running container)
```

## Images (Module 16)

```bash
docker images                  # list local images
docker pull image:tag             # download an image
docker rmi image                    # remove an image
docker build -t myapp:latest .        # build image from Dockerfile in current dir
docker build -t myapp:latest -f Dockerfile.prod .  # specify Dockerfile
docker tag myapp:latest myapp:v1.2      # add a tag
docker history image                      # show image layers
```

## Logs & Debugging (Module 16)

```bash
docker logs CONTAINER             # view logs
docker logs -f CONTAINER            # follow logs live
docker logs --tail 100 CONTAINER      # last 100 lines
docker exec -it CONTAINER bash          # shell into a running container
docker exec CONTAINER env                 # run a command without interactive shell

docker inspect CONTAINER          # full JSON metadata (env vars, mounts, network, etc.)
docker inspect -f '{{.State.OOMKilled}}' CONTAINER  # check if OOM-killed
docker stats                        # live resource usage (CPU/memory) for all containers
docker top CONTAINER                  # processes running inside a container
```

## Volumes & Networking (Module 16)

```bash
docker volume create myvolume       # create named volume
docker volume ls                      # list volumes
docker volume inspect myvolume          # details (mountpoint on host)
docker volume rm myvolume                 # remove volume

docker run -v myvolume:/data image    # named volume mount
docker run -v /host/path:/container/path image  # bind mount
docker run --tmpfs /tmp image           # tmpfs (in-memory) mount

docker network ls                  # list networks
docker network create mynet          # create a custom bridge network
docker network inspect mynet           # details (connected containers, subnet)
docker run --network mynet --name api image  # connect to custom network (DNS by name)
```

## Docker Compose (Module 16)

```bash
docker compose up -d              # start all services (detached)
docker compose up -d --build        # rebuild images and start
docker compose down                   # stop and remove containers/networks
docker compose down -v                  # also remove named volumes
docker compose ps                         # list services
docker compose logs -f                      # follow logs for all services
docker compose logs -f backend                # follow logs for one service
docker compose exec backend bash                # shell into a running service
docker compose restart backend                    # restart one service
docker compose config                               # validate and view merged config
```

## Resource Limits (Module 16, Project 6)

```yaml
# docker-compose.yml snippet
services:
  backend:
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: "0.5"
```

```bash
docker run -m 512m --cpus="0.5" image    # equivalent via docker run
```

## Cleanup (Module 16)

```bash
docker system df              # disk usage breakdown (images/containers/volumes)
docker system prune             # remove unused containers, networks, dangling images
docker system prune -a            # also remove unused (not just dangling) images
docker container prune              # remove all stopped containers
docker image prune -a                 # remove all unused images
docker volume prune                     # remove unused volumes (CAUTION: data loss)
```

## Security (Module 13, 16)

```dockerfile
# Run as non-root user (in Dockerfile)
RUN addgroup -S app && adduser -S app -G app
USER app
```

```bash
docker run --cap-drop=ALL --cap-add=NET_BIND_SERVICE image  # drop all caps, add only what's needed
docker run --read-only image                                   # read-only root filesystem
docker scan image                                                # scan for vulnerabilities (if available)
```
