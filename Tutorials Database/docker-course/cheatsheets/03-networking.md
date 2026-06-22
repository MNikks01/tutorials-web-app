# Docker Networking Cheatsheet

## Network drivers

| Driver | Use case | Notes |
|---|---|---|
| `bridge` | Default for standalone containers; isolated network on the host with NAT | Containers on the same custom bridge can resolve each other by name |
| `host` | Container shares the host's network namespace directly | No port mapping needed/possible; Linux only |
| `none` | No networking at all | For fully isolated batch jobs |
| `overlay` | Multi-host networking (Swarm/K8s-style) | Not used in plain single-host Compose |
| `macvlan` | Container gets its own MAC/IP on the physical network | Advanced, rarely needed |

> The default `bridge` network does NOT provide DNS-based service discovery. Always create a custom bridge network (or let Compose create one) for name-based resolution.

## Commands

```bash
docker network ls                                    # list networks
docker network create mynet                          # create bridge network
docker network create --driver bridge --internal mynet  # no external access
docker network inspect mynet                         # details + connected containers
docker network connect mynet <container>             # attach running container
docker network disconnect mynet <container>
docker network rm mynet
docker network prune                                  # remove unused networks
```

## Running containers on a custom network

```bash
docker run -d --name api --network mynet myapi
docker run -d --name db --network mynet -e POSTGRES_PASSWORD=secret postgres
# 'api' can reach 'db' via hostname "db" — Docker's embedded DNS resolves container/service names
```

## Port publishing

```bash
docker run -p 8080:80 nginx        # host:container — bind all interfaces
docker run -p 127.0.0.1:8080:80 nginx  # bind only to localhost
docker run -p 8080:80/udp nginx    # UDP
docker run -P nginx                # publish all EXPOSEd ports to random host ports
```

`EXPOSE` in a Dockerfile is documentation only — it does not publish a port. `-p` (or Compose `ports:`) is what actually binds host -> container.

## DNS resolution inside containers

```bash
docker exec <container> getent hosts <service-name>   # resolve a service/container name
docker exec <container> cat /etc/resolv.conf          # see DNS config
docker exec <container> nslookup <service-name>       # if dnsutils installed
```

## Compose networking quick facts

- Each Compose project gets its own default network (`<project>_default`); all services in the file can reach each other by service name.
- Define explicit `networks:` to segment tiers (e.g., `frontend-net`, `backend-net`) — a database service should NOT be on `frontend-net`.
- `internal: true` on a network blocks all external (internet) access — use for databases.

```yaml
networks:
  frontend-net:
  backend-net:
    internal: true

services:
  client:
    networks: [frontend-net]
  api:
    networks: [frontend-net, backend-net]
  db:
    networks: [backend-net]
```

## Debugging connectivity

```bash
# From a sidecar that shares the target's network namespace (works even for shell-less images)
docker run -it --rm --network container:<target> nicolaka/netshoot

# Inside netshoot:
curl -v http://api:3000/health
dig db
nc -zv db 5432
tcpdump -i eth0
```

## Common mistakes

- Relying on the default bridge network for multi-container apps (no DNS).
- Mixing up `localhost` (inside a container, refers to the container itself, not the host or other containers) with service names.
- Forgetting `EXPOSE` doesn't publish ports.
- Putting databases on the same network as public-facing services.
- Hardcoding `localhost:PORT` in app config when it should be a service name.
