# Docker CLI Commands Cheatsheet

## Images

```bash
docker build -t myapp:tag .                  # build image from Dockerfile in cwd
docker build -f Dockerfile.prod -t myapp .   # specify Dockerfile
docker build --target production -t myapp .  # build specific stage (multi-stage)
docker build --no-cache -t myapp .           # ignore layer cache
docker images                                 # list local images
docker image ls -a                            # include intermediate images
docker rmi myapp:tag                          # remove image
docker image prune                            # remove dangling images
docker image prune -a                         # remove all unused images
docker tag myapp:tag myapp:v2                 # add another tag
docker history myapp:tag                      # inspect layers
docker inspect myapp:tag                      # full image metadata
docker save myapp:tag -o myapp.tar            # export image to tarball
docker load -i myapp.tar                      # import image from tarball
```

## Containers

```bash
docker run -d --name web -p 8080:80 nginx     # run detached, map port
docker run -it --rm node:18 sh                # interactive, auto-remove on exit
docker run -e KEY=value myapp                 # set env var
docker run --env-file .env myapp              # load env vars from file
docker run -v myvol:/data myapp                # named volume mount
docker run -v $(pwd):/app myapp                # bind mount
docker run --restart unless-stopped myapp      # restart policy
docker run --memory=512m --cpus=1 myapp        # resource limits
docker run --read-only --tmpfs /tmp myapp      # read-only root fs
docker run --cap-drop ALL --cap-add NET_BIND_SERVICE myapp  # capabilities

docker ps                                       # running containers
docker ps -a                                    # all containers (incl. stopped)
docker stop <container>                         # graceful stop (SIGTERM, then SIGKILL)
docker kill <container>                         # immediate stop (SIGKILL)
docker start <container>                        # start a stopped container
docker restart <container>
docker rm <container>                           # remove stopped container
docker rm -f <container>                        # force remove (stop + remove)
docker container prune                          # remove all stopped containers
```

## Inspecting & debugging

```bash
docker logs <container>                         # stdout/stderr
docker logs -f --tail 100 <container>           # follow, last 100 lines
docker exec -it <container> sh                  # shell into running container
docker exec <container> env                     # check env vars
docker inspect <container>                      # full JSON metadata
docker inspect <container> --format '{{.State.ExitCode}}'
docker inspect <container> --format '{{json .NetworkSettings.Networks}}'
docker top <container>                          # processes inside container
docker stats                                    # live resource usage (all containers)
docker stats --no-stream                        # one-shot snapshot
docker cp <container>:/path ./local-path        # copy file out of container
docker cp ./local-path <container>:/path        # copy file into container
docker diff <container>                         # filesystem changes vs image
```

## System

```bash
docker system df                                # disk usage breakdown
docker system prune                             # remove unused containers/networks/images
docker system prune -a --volumes                # aggressive cleanup (also removes volumes!)
docker version                                  # client/server versions
docker info                                     # daemon-wide info
```

## Useful format/filter flags

```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
docker images --filter "dangling=true"
docker ps --filter "status=exited"
docker ps -q                                    # quiet: just container IDs (good for piping)
docker rm $(docker ps -aq --filter status=exited)  # remove all exited containers
```
