# Module 08 — Docker Networking

## Folder Structure

```
module-08-networking/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module covers how containers talk to each other, to the host, and to the outside world: bridge networks, host networking, overlay networks (multi-host/Swarm), Macvlan, Docker's embedded DNS, and port mapping — the mechanics of `-p 3000:3000` and `mongodb://mongo:27017`.

---

## 2. Why This Topic Exists

Recall Module 03: each container gets its own **network namespace** — its own network interfaces, IP address, routing table, and `/etc/resolv.conf`. By default, a container is isolated from everything except what Docker explicitly connects it to. Docker networking exists to make these isolated namespaces communicate in controlled, predictable ways.

---

## 3. Problem It Solves

- "How does my Express container talk to my MongoDB container?" → Docker bridge network + embedded DNS
- "How do I expose my app to the host machine / internet?" → port publishing (`-p`)
- "How do containers on different hosts communicate?" → overlay networks (Swarm/K8s use similar concepts)
- "How do I give a container a real IP on my LAN?" → Macvlan

---

## 4. Network Driver Types — Architecture Overview

```mermaid
graph TB
    subgraph "Bridge Network (default)"
        B1[Container A] <-->|veth pair| Bridge[docker0 / custom bridge]
        B2[Container B] <-->|veth pair| Bridge
        Bridge <-->|NAT/iptables| HostNIC1[Host Network Interface]
    end
    subgraph "Host Network"
        H1[Container C] -.->|"shares host's<br/>network namespace directly"| HostNIC2[Host Network Interface]
    end
    subgraph "Macvlan"
        M1[Container D] -->|"own MAC address<br/>on physical network"| PhysicalLAN[Physical LAN/Switch]
    end
    subgraph "Overlay (multi-host)"
        O1[Container E - Host 1] <-->|VXLAN tunnel| O2[Container F - Host 2]
    end
```

---

## 5. Bridge Networks

**The default network type.** Docker creates a virtual bridge (`docker0` for the default bridge; user-defined bridges get their own).

### 5.1 Default bridge vs user-defined bridges

| | Default bridge (`bridge`) | User-defined bridge |
|---|---|---|
| DNS resolution by container name | No (must use `--link`, deprecated) | **Yes** — automatic |
| Created by | Docker automatically | `docker network create` |
| Isolation | All containers on it can reach each other by IP | Only containers explicitly connected |
| Recommended | No (legacy) | **Yes** — always use user-defined bridges |

### 5.2 Commands

```bash
docker network ls
docker network create mynet
docker network create --driver bridge --subnet 172.20.0.0/16 mynet
docker network inspect mynet
docker network connect mynet <container>
docker network disconnect mynet <container>
docker network rm mynet
```

### 5.3 Example: Express + MongoDB on a user-defined bridge

```bash
docker network create app-net

docker run -d --name mongo --network app-net mongo:6

docker run -d --name api --network app-net \
  -e MONGO_URL=mongodb://mongo:27017/mydb \
  -p 3000:3000 \
  myapp:1.0
```

The Express app connects to `mongodb://mongo:27017` — `mongo` resolves via Docker's embedded DNS server (at `127.0.0.11` inside each container) to `mongo`'s container IP on `app-net`.

---

## 6. Host Network

**Purpose:** The container shares the host's network namespace entirely — no isolation, no NAT, no port mapping needed (the container binds directly to host ports).

```bash
docker run -d --network host nginx
```

- `nginx` listening on port 80 inside the container = port 80 on the host directly
- `-p` flags are ignored with `--network host`
- **Linux only** — not supported on Docker Desktop (Mac/Windows) in the same way, due to the hidden VM

**Use cases:** High-performance networking (avoid NAT overhead), network monitoring tools that need to see host traffic directly.

**Trade-off:** Loses network isolation — port conflicts with host services become possible, and the container can bind to any port.

---

## 7. Overlay Networks

**Purpose:** Connect containers across **multiple Docker hosts** (Swarm mode) using VXLAN tunneling — each container gets an IP on a virtual network that spans hosts.

```bash
docker network create --driver overlay --attachable my-overlay
```

```mermaid
graph TB
    subgraph "Host 1"
        C1[Container A<br/>10.0.0.2]
    end
    subgraph "Host 2"
        C2[Container B<br/>10.0.0.3]
    end
    C1 <-->|VXLAN tunnel over Host network| C2
```

**Note:** While overlay networks are a Swarm-mode feature, understanding them is valuable because **Kubernetes' CNI plugins** (Calico, Flannel, Cilium) solve the same "pod-to-pod across nodes" problem using conceptually similar overlay (VXLAN/IPIP) or routed approaches. Module 20 builds directly on this.

---

## 8. Macvlan

**Purpose:** Assign containers their own MAC address, making them appear as physical devices directly on the LAN — bypassing the Docker bridge/NAT entirely.

```bash
docker network create -d macvlan \
  --subnet=192.168.1.0/24 \
  --gateway=192.168.1.1 \
  -o parent=eth0 \
  macvlan-net

docker run -d --network macvlan-net --ip=192.168.1.50 nginx
```

**Use cases:** Legacy applications that expect to be directly addressable on the network (e.g., certain monitoring agents, network appliances). Rarely used in typical web app deployments.

---

## 9. DNS Resolution Inside Docker

- Docker runs an embedded DNS server at `127.0.0.11` inside each container's network namespace (on user-defined networks)
- Container names (and `--network-alias` values) automatically resolve to their container's IP
- `/etc/resolv.conf` inside containers points to `127.0.0.11`, which forwards external queries to the host's configured DNS

```bash
docker exec api cat /etc/resolv.conf
docker exec api nslookup mongo
```

```mermaid
sequenceDiagram
    participant App as Express Container
    participant DNS as Docker Embedded DNS (127.0.0.11)
    participant Host as Host's DNS / Internet

    App->>DNS: resolve "mongo"
    DNS-->>App: 172.20.0.3 (mongo container IP)
    App->>DNS: resolve "api.github.com"
    DNS->>Host: forward query
    Host-->>DNS: response
    DNS-->>App: response
```

---

## 10. Port Mapping Deep Dive

```bash
docker run -p 8080:80 nginx          # host:8080 -> container:80
docker run -p 127.0.0.1:8080:80 nginx # bind only to localhost
docker run -p 80 nginx                # random host port
docker run -P nginx                   # publish all EXPOSEd ports to random host ports
docker run -p 8080:80/udp nginx       # UDP
```

**Mechanism:** Docker configures `iptables` DNAT rules (on Linux) to forward traffic from `hostIP:hostPort` to `containerIP:containerPort` on the bridge network.

```bash
sudo iptables -t nat -L DOCKER -n
```

---

## 11. Container-to-Container Communication Patterns

```mermaid
graph LR
    Client[Browser/Client] -->|":3000 (published)"| API["api container<br/>(app-net)"]
    API -->|"mongo:27017<br/>(internal DNS)"| Mongo["mongo container<br/>(app-net)"]
    API -->|"redis:6379<br/>(internal DNS)"| Redis["redis container<br/>(app-net)"]
```

Only the API's port is published to the host — `mongo` and `redis` are reachable *only* by other containers on `app-net`, not from the host or internet. This is a fundamental security pattern: **don't publish ports you don't need to.**

---

## 12. Real-World Use Cases

- A typical MERN Compose stack: `client` (React, served via nginx, port 80 published), `api` (Express, port 3000 internal only or published for direct API access), `mongo` and `redis` (no published ports — internal only)
- Microservices communicate over an internal bridge network using service names as hostnames — identical pattern to Kubernetes Services + DNS

---

## 13. Production Use Cases

- Production hosts often run multiple isolated Compose stacks (different bridge networks) for different applications on the same EC2 instance, preventing cross-app container communication
- `--network host` sometimes used for high-throughput proxies (e.g., HAProxy, Envoy) to avoid NAT overhead — but with careful port management

---

## 14. Common Mistakes

1. Using the **default bridge** network and relying on `--link` (deprecated) instead of creating a user-defined bridge
2. Publishing database ports (`-p 27017:27017`) to `0.0.0.0` in production — exposes the DB to the internet on cloud hosts with permissive security groups
3. Hardcoding container IPs instead of using DNS names — container IPs change on restart
4. Forgetting that `--network host` ignores `-p` entirely, causing confusion about "why isn't my port mapping working"
5. Not understanding that containers on **different** user-defined networks cannot resolve each other by name unless explicitly connected to both

---

## 15. Best Practices

- Always use user-defined bridge networks, named meaningfully (`app-net`, `db-net`)
- Only publish ports that need external access
- Use `--network-alias` for additional DNS names when needed (e.g., blue/green deployments)
- Bind published ports to `127.0.0.1` when only local access is needed (`-p 127.0.0.1:5432:5432`)
- For multi-network topologies, draw the network diagram before writing Compose files

---

## 16. Security Considerations

- Treat `0.0.0.0:PORT` publishing as "exposed to the internet" on cloud instances unless firewalled — security groups/firewalls are your real boundary
- Database containers should generally have **no published ports** in production — only accessible via the internal network from app containers
- `--network host` removes network namespace isolation — avoid in multi-tenant environments

---

## 17. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Create a user-defined bridge, connect Express + MongoDB by name
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Inspect DNS resolution, iptables NAT rules, and network isolation between two networks
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Troubleshoot a broken multi-container network setup

---

## Assignments

1. Create two user-defined networks (`net-a`, `net-b`). Put container X on `net-a`, container Y on `net-b`, and container Z on both. Verify X and Y cannot resolve each other, but Z can reach both.
2. Explain why the default bridge network is discouraged, citing the DNS resolution difference specifically.
3. Draw a network diagram (Mermaid) for a MERN app with: React (nginx, published port 80), Express API (internal only, port 3000), MongoDB (internal only), Redis (internal only).
4. Run `iptables -t nat -L DOCKER -n` (Linux) after publishing a port and explain the DNAT rule you see.

---

## Interview Questions

**Q1: How does a container resolve another container's name to an IP address?**
> On user-defined bridge networks, Docker runs an embedded DNS server at `127.0.0.11` inside each container. Container names (and aliases) are automatically registered and resolved via this DNS server, which forwards non-Docker queries to the host's upstream DNS.

**Q2: Why is the default bridge network discouraged for multi-container apps?**
> It doesn't support automatic DNS resolution by container name (requires deprecated `--link`), and provides less network isolation control than user-defined bridges.

**Q3: What's the difference between `EXPOSE` (Dockerfile) and `-p`/`--publish` (docker run)?**
> `EXPOSE` is documentation/metadata about which ports the container listens on — it doesn't open anything. `-p`/`--publish` actually creates the iptables DNAT rule mapping a host port to the container port, making it accessible from outside the container.

**Q4: When would you use `--network host` and what's the trade-off?**
> When you need maximum network performance (no NAT overhead) or the app needs to bind to the host's network stack directly (e.g., certain monitoring tools). Trade-off: loses network namespace isolation; `-p` mappings are ignored; potential port conflicts with host services.

**Q5: How would you design network topology for a MERN app to minimize attack surface?**
> Put the database and cache on an internal-only network with no published ports; only the API (and/or reverse proxy/frontend) gets a published port; use a separate network per logical application boundary if running multiple apps on one host.

---

## Advanced Concepts

- **CNI (Container Network Interface)**: the plugin standard Kubernetes uses (Calico, Cilium, Flannel) — conceptually extends Docker's bridge/overlay ideas to cluster scale
- **`docker network create --internal`**: creates a network with no external connectivity at all (no default gateway) — for fully isolated backend tiers
- **eBPF-based networking** (Cilium): modern alternative to iptables-based NAT for higher performance and richer policy

---

## Summary

- Bridge (user-defined) is the default and recommended choice for single-host multi-container apps
- Host networking removes isolation for performance; Macvlan gives containers LAN-level identity; overlay connects containers across hosts
- Docker's embedded DNS (`127.0.0.11`) is what makes `mongodb://mongo:27017` work
- Port publishing (`-p`) creates iptables DNAT rules — only publish what's necessary

**Next:** [Module 09 — Docker Compose](../module-09-docker-compose/README.md) — orchestrating Node + MongoDB + Redis declaratively.
