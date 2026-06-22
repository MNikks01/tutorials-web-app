# Module 07: Networking

> **Module focus:** The Linux networking stack, DNS resolution, and the tools (`netstat`/`ss`, `dig`/`nslookup`, `ping`/`traceroute`, `curl`/`wget`) you'll use daily to debug connectivity in Docker, Kubernetes, and AWS environments.

---

## 1. Introduction

Every request your Node.js API receives, every database connection, every `docker pull`, every Kubernetes Service — all of it rides on the Linux networking stack. This module covers how Linux handles network interfaces, IP addressing, ports, and DNS, and the diagnostic commands you'll reach for when "it works locally but not in the container" or "the pod can't reach the database."

---

## 2. Why This Topic Matters

- **"Connection refused" vs "connection timeout"** — these mean very different things and point to different layers of the stack.
- **Docker networking** (bridge networks, port mapping `-p 8080:80`) is built directly on Linux network namespaces, virtual ethernet pairs (veth), and iptables/nftables NAT rules.
- **Kubernetes Services and DNS** (`my-service.my-namespace.svc.cluster.local`) rely on the same DNS resolution mechanisms (`/etc/resolv.conf`, `nsswitch.conf`) you'll learn here, just pointed at CoreDNS.
- **Debugging "can't connect to the database from my container"** requires `ping`, `dig`, `curl`, `nc`, and `ss` — in that order, typically.
- **Security groups, NACLs, and firewalls** (AWS, iptables) operate at the same conceptual layers (IP/port) discussed here.

---

## 3. Theory

### 3.1 The TCP/IP Model and Linux

```mermaid
flowchart TB
    subgraph Model["TCP/IP Model"]
        APP["Application Layer<br/>(HTTP, DNS, SSH) — your Node.js app"]
        TRANS["Transport Layer<br/>(TCP, UDP) — ports, connections"]
        NET["Internet Layer<br/>(IP) — routing, IP addresses"]
        LINK["Link Layer<br/>(Ethernet) — MAC addresses, NICs"]
    end
    APP --> TRANS --> NET --> LINK
```

| Layer | Examples | Linux Concepts |
|---|---|---|
| Application | HTTP, DNS, SSH | sockets, file descriptors |
| Transport | TCP, UDP | ports, `ss`/`netstat`, TCP states |
| Internet | IP | `ip addr`, routing tables, `ip route` |
| Link | Ethernet, Wi-Fi | network interfaces (`eth0`, `lo`, `docker0`) |

### 3.2 IP Addresses, Ports, and Sockets

A **socket** is the combination of (IP address, port, protocol) that identifies one endpoint of a network connection. `192.168.1.10:3000/tcp` is "this Node.js server, listening on port 3000, over TCP."

- **Well-known ports**: 22 (SSH), 80 (HTTP), 443 (HTTPS), 5432 (Postgres), 27017 (MongoDB), 6379 (Redis), 3306 (MySQL).
- **Private/local IP ranges**: `10.0.0.0/8`, `172.16.0.0/12` (Docker default bridge uses this range), `192.168.0.0/16`.
- **Loopback**: `127.0.0.1` / `localhost` — always refers to "this machine."
- **`0.0.0.0`**: "all interfaces" — a server binding to `0.0.0.0:3000` accepts connections on any network interface, vs binding to `127.0.0.1:3000` which only accepts local connections (a VERY common Docker gotcha — apps bound to `127.0.0.1` inside a container are unreachable from outside).

### 3.3 TCP Connection States and the Three-Way Handshake

```mermaid
sequenceDiagram
    participant Client
    participant Server

    Client->>Server: SYN (seq=x)
    Server->>Client: SYN-ACK (seq=y, ack=x+1)
    Client->>Server: ACK (ack=y+1)
    Note over Client,Server: Connection ESTABLISHED

    Client->>Server: HTTP GET /api/users
    Server->>Client: HTTP 200 OK + data

    Client->>Server: FIN
    Server->>Client: ACK
    Server->>Client: FIN
    Client->>Server: ACK
    Note over Client,Server: Connection CLOSED
```

Common states seen in `ss`/`netstat`:

| State | Meaning |
|---|---|
| `LISTEN` | Server socket waiting for incoming connections |
| `ESTABLISHED` | Active, open connection |
| `TIME_WAIT` | Connection closed, waiting to ensure delayed packets are handled (can accumulate under high load) |
| `CLOSE_WAIT` | Remote side closed; local app hasn't closed its end yet (often indicates app bug — not closing connections/sockets) |
| `SYN_SENT` | Client sent SYN, awaiting SYN-ACK (stuck here = firewall dropping packets / unreachable host) |

---

## 4. Internal Working

### 4.1 DNS Resolution Flow

```mermaid
sequenceDiagram
    participant App as Your App (curl api.example.com)
    participant Resolver as Local Resolver<br/>(/etc/resolv.conf)
    participant Cache as nscd / systemd-resolved<br/>(if present)
    participant DNSServer as DNS Server<br/>(e.g., 8.8.8.8 or VPC resolver)
    participant Root as Root/TLD/Authoritative<br/>servers (recursive)

    App->>Resolver: getaddrinfo("api.example.com")
    Resolver->>Resolver: Check /etc/hosts first
    Resolver->>Cache: Check cache
    Cache-->>Resolver: miss
    Resolver->>DNSServer: Query A/AAAA record
    DNSServer->>Root: Recursive resolution (if not cached)
    Root-->>DNSServer: IP address
    DNSServer-->>Resolver: 93.184.216.34
    Resolver-->>App: Return IP
    App->>App: Connect to 93.184.216.34:443
```

Key files:
- **`/etc/hosts`**: Static hostname-to-IP mappings, checked FIRST (before DNS). Docker auto-populates this for container names on user-defined networks.
- **`/etc/resolv.conf`**: Lists DNS servers (`nameserver 8.8.8.8`) and search domains. In Kubernetes pods, this points to CoreDNS (`10.96.0.10` typically) with search domains like `default.svc.cluster.local`.
- **`/etc/nsswitch.conf`**: Controls resolution ORDER — typically `hosts: files dns` (check `/etc/hosts` before DNS).

### 4.2 Docker Networking Under the Hood

```mermaid
flowchart TB
    subgraph Host["Host"]
        ETH0["eth0 (host's real NIC)<br/>e.g., 10.0.1.5"]
        DOCKER0["docker0 bridge<br/>172.17.0.1"]
        IPTABLES["iptables NAT rules<br/>(MASQUERADE, DNAT)"]
        ETH0 <--> IPTABLES
        IPTABLES <--> DOCKER0
        DOCKER0 <--> VETH1["veth pair → eth0 in container A<br/>172.17.0.2"]
        DOCKER0 <--> VETH2["veth pair → eth0 in container B<br/>172.17.0.3"]
    end
    subgraph ContainerA["Container A (Node.js app)"]
        APPA["node server.js<br/>listening on :3000"]
    end
    subgraph ContainerB["Container B (Postgres)"]
        APPB["postgres<br/>listening on :5432"]
    end
    VETH1 -.-> APPA
    VETH2 -.-> APPB
```

When you run `docker run -p 8080:3000 myapp`, Docker adds an **iptables DNAT rule**: traffic arriving at the host's `eth0:8080` is rewritten to `172.17.0.2:3000` (the container's IP) and routed through `docker0`. This is why `netstat -tlnp` on the host shows `dockerd`/`docker-proxy` listening on 8080, even though your app binds to 3000 inside the container.

### 4.3 Kubernetes Service Discovery (Preview)

Kubernetes runs **CoreDNS** as a cluster service. Every Service gets a DNS name: `<service-name>.<namespace>.svc.cluster.local`. Pods' `/etc/resolv.conf` is configured to query CoreDNS first, with search domains so you can use short names (`my-db` resolves to `my-db.default.svc.cluster.local` within the same namespace). Full detail in Module 17.

---

## 5. Visual Diagrams

### 5.1 `curl` Request Lifecycle (combining DNS + TCP + TLS + HTTP)

```mermaid
sequenceDiagram
    participant curl
    participant DNS
    participant Server

    curl->>DNS: Resolve hostname → IP
    DNS-->>curl: IP address
    curl->>Server: TCP handshake (SYN/SYN-ACK/ACK)
    curl->>Server: TLS handshake (if HTTPS)
    curl->>Server: HTTP request (GET/POST + headers + body)
    Server-->>curl: HTTP response (status + headers + body)
    curl->>Server: Close connection (FIN) or keep-alive
```

### 5.2 Diagnostic Decision Tree

```mermaid
flowchart TD
    A["App can't connect to service X"] --> B{"Can you resolve<br/>the hostname?<br/>(dig/nslookup)"}
    B -->|No| C["DNS issue:<br/>check /etc/resolv.conf,<br/>/etc/hosts, CoreDNS"]
    B -->|Yes| D{"Can you reach<br/>the IP?<br/>(ping)"}
    D -->|No| E["Network/routing issue:<br/>check security groups,<br/>firewall, network policies"]
    D -->|Yes| F{"Is the port open?<br/>(curl/nc/telnet)"}
    F -->|No| G["Service not running,<br/>or firewall blocking the port"]
    F -->|Yes| H{"Connection<br/>established but<br/>app errors?"}
    H -->|Yes| I["Application-layer issue:<br/>check app logs, auth, protocol"]
```

---

## 6. Detailed Explanations

### 6.1 `/etc/hosts` vs DNS — Order Matters

```bash
cat /etc/hosts
# 127.0.0.1   localhost
# 172.17.0.3  api-container  (added automatically by Docker)
```

If an entry exists in `/etc/hosts`, DNS is never queried for that name. This is exploited (intentionally) by Docker Compose, which auto-adds entries for service names so containers can reach each other by name (`http://api:3000` from a `web` container).

### 6.2 Understanding `curl` Output and Common Flags

```bash
curl -v https://api.example.com/health      # verbose: shows DNS, TCP, TLS, headers
curl -I https://api.example.com              # HEAD request, headers only
curl -X POST -H "Content-Type: application/json" -d '{"name":"test"}' https://api.example.com/users
curl -o output.json https://api.example.com/data   # save to file
curl --connect-timeout 5 --max-time 10 https://api.example.com  # timeouts
curl -w "%{http_code} %{time_total}\n" -o /dev/null -s https://api.example.com  # status + timing only
```

### 6.3 Reading `ss`/`netstat` Output

```bash
ss -tlnp
# State   Recv-Q  Send-Q  Local Address:Port   Peer Address:Port  Process
# LISTEN  0       128     0.0.0.0:3000          0.0.0.0:*          users:(("node",pid=1234,fd=20))
```

`0.0.0.0:3000` = listening on all interfaces (reachable from outside container/host). `127.0.0.1:3000` = only reachable locally (common misconfiguration in Docker — the container itself can connect, but `docker run -p` mapping won't work).

---

## 7. Command Syntax

```bash
ip addr show
ip route show
ping [-c COUNT] HOST
traceroute HOST
curl [OPTIONS] URL
wget [OPTIONS] URL
ss [OPTIONS]
netstat [OPTIONS]   # legacy, often not pre-installed
dig [OPTIONS] DOMAIN [RECORD_TYPE]
nslookup DOMAIN
nc [OPTIONS] HOST PORT
```

---

## 8. Command Breakdown

### `ip addr` / `ip route`

| What it does | Show/configure network interfaces and routing table |
|---|---|
| **Syntax** | `ip addr show [DEVICE]`; `ip route show` |
| **Examples** | `ip addr show eth0`; `ip route get 8.8.8.8` (shows which interface/gateway would be used) |
| **Production use case** | Verifying a container/EC2 instance's assigned IP and confirming the default gateway is reachable |
| **Troubleshooting** | If `ip route show` has no `default via ...` line, the host has no default gateway — outbound internet traffic will fail |

### `ping`

| What it does | Sends ICMP echo requests to test basic reachability |
|---|---|
| **Syntax** | `ping [-c COUNT] [-i INTERVAL] HOST` |
| **Options** | `-c 4` (send 4 packets and stop, important — `ping` runs forever by default); `-W` timeout per packet |
| **Examples** | `ping -c 4 8.8.8.8`; `ping -c 4 google.com` (also tests DNS) |
| **Production use case** | First-line check: "is the host reachable at all" |
| **Troubleshooting** | **Many cloud/container environments BLOCK ICMP** (AWS security groups, Kubernetes network policies often don't allow ping) — `ping` failing does NOT necessarily mean the service is down; follow up with `curl`/`nc` on the actual port |

### `traceroute`

| What it does | Shows the network path (hops) packets take to reach a destination |
|---|---|
| **Syntax** | `traceroute HOST` (may need `apt install traceroute`) |
| **Examples** | `traceroute api.example.com` |
| **Production use case** | Diagnosing where latency/packet loss is introduced across a multi-hop path (e.g., on-prem → VPN → AWS VPC) |
| **Troubleshooting** | `* * *` at a hop often just means that router doesn't respond to traceroute probes (not necessarily a problem) — focus on where responses STOP entirely |

### `curl`

| What it does | Transfer data to/from a URL — the Swiss army knife for testing HTTP(S) APIs |
|---|---|
| **Syntax** | `curl [OPTIONS] URL` |
| **Options** | `-v` verbose; `-I` headers only; `-X METHOD`; `-H` header; `-d` data/body; `-o` output file; `-s` silent; `-L` follow redirects; `-k` skip TLS verification (debugging only!); `-w` custom output format |
| **Examples** | `curl -v http://localhost:3000/health`; `curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com` (just print status code — great for health-check scripts) |
| **Production use case** | Health checks in CI/CD pipelines and Kubernetes (`livenessProbe`/`readinessProbe` often run `curl` or use `httpGet` probes that work the same way) |
| **Troubleshooting** | "Connection refused" = nothing listening on that port; "Connection timed out" = firewall/security group/network policy dropping packets; "Could not resolve host" = DNS issue |

### `wget`

| What it does | Download files over HTTP/HTTPS/FTP, with recursive download support |
|---|---|
| **Syntax** | `wget [OPTIONS] URL` |
| **Options** | `-O filename` (output filename); `-q` quiet; `-c` continue partial download; `--no-check-certificate` |
| **Examples** | `wget https://example.com/file.tar.gz`; `wget -O app.tar.gz https://github.com/.../v1.0.tar.gz` |
| **Production use case** | Downloading release artifacts/installers in deployment scripts and Dockerfiles |
| **Troubleshooting** | If `wget` isn't installed (minimal images like `alpine`), use `curl -O` instead, or `apk add wget` |

### `ss` / `netstat`

| What it does | Show network socket/connection information |
|---|---|
| **Syntax** | `ss [OPTIONS]`; `netstat [OPTIONS]` (legacy — `ss` is the modern replacement) |
| **Options** | `-t` TCP; `-u` UDP; `-l` listening only; `-n` numeric (don't resolve hostnames — much faster); `-p` show process |
| **Examples** | `ss -tlnp` (all listening TCP sockets with process names — "what's listening on this machine?"); `ss -tn state established` (active connections) |
| **Production use case** | Confirming your Node.js app is actually listening on the expected port and interface (`0.0.0.0` vs `127.0.0.1`) |
| **Troubleshooting** | Large numbers of connections in `TIME_WAIT` can exhaust ephemeral ports under high load — tunable via `net.ipv4.tcp_fin_timeout`; many in `CLOSE_WAIT` usually indicates the application isn't closing sockets properly |

### `dig` / `nslookup`

| What it does | Query DNS records directly |
|---|---|
| **Syntax** | `dig [@SERVER] DOMAIN [TYPE]`; `nslookup DOMAIN [SERVER]` |
| **Options (dig)** | `dig +short` (concise output); `dig api.example.com A`; `dig api.example.com MX`; `dig -x 1.2.3.4` (reverse lookup) |
| **Examples** | `dig +short api.example.com`; `dig @8.8.8.8 example.com` (query a specific DNS server, bypassing local resolver — useful to isolate "is this a local resolver problem or a DNS record problem") |
| **Production use case** | Verifying DNS records after updating Route53/DNS for a new deployment; confirming Kubernetes Service DNS resolves correctly from within a pod (`kubectl exec -it pod -- dig my-service`) |
| **Troubleshooting** | `dig` returning `NXDOMAIN` = the record doesn't exist (typo or not yet propagated); `dig` timing out = can't reach the DNS server itself (network/firewall issue, distinct from a DNS record issue) |

### `nc` (netcat)

| What it does | Generic TCP/UDP "Swiss army knife" — test if a port is open, send raw data |
|---|---|
| **Syntax** | `nc [OPTIONS] HOST PORT` |
| **Options** | `-z` (zero-I/O, just check if port is open — port scanning); `-v` verbose; `-l` listen mode |
| **Examples** | `nc -zv db.internal 5432` (test if Postgres port is reachable, without needing a Postgres client); `echo -e "GET / HTTP/1.1\r\nHost: example.com\r\n\r\n" \| nc example.com 80` (raw HTTP request) |
| **Production use case** | Quick connectivity test from inside a container/pod that doesn't have `curl`/database clients installed: "is the network path to the DB even open?" |
| **Troubleshooting** | `nc -zv` hanging = port likely blocked by firewall/security group (filtered, not actively refused); immediate "Connection refused" = reachable host, but nothing listening on that port |

---

## 9. Real-World Examples

```bash
# Full diagnostic sequence for "can't connect to api.internal:3000"
dig +short api.internal              # 1. Does the name resolve?
ping -c 2 api.internal               # 2. Is the host reachable? (may be blocked by firewall - inconclusive if it fails)
nc -zv api.internal 3000             # 3. Is the port open?
curl -v http://api.internal:3000/health  # 4. Does the app respond correctly?

# Check what's listening on this machine
ss -tlnp

# Check active connections to a database
ss -tn dst 10.0.1.20:5432

# Test a health endpoint and capture only the HTTP status code (for scripts)
STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health)
if [ "$STATUS" -eq 200 ]; then echo "Healthy"; else echo "Unhealthy: $STATUS"; fi

# Inside a Docker container, check DNS resolution of another service
docker exec -it web-container sh -c "cat /etc/resolv.conf && getent hosts db"

# Inside a Kubernetes pod, test Service DNS
kubectl exec -it mypod -- nslookup my-service.default.svc.cluster.local
```

---

## 10. Production Use Cases

1. **Kubernetes `livenessProbe`/`readinessProbe`**: Use `httpGet` (essentially a `curl`) or `tcpSocket` (essentially `nc -z`) checks — understanding these tools' exit codes/behavior is directly transferable.
2. **Diagnosing DNS issues in pods**: `kubectl exec -it pod -- cat /etc/resolv.conf` and `dig` from within the pod to verify CoreDNS is reachable and resolving correctly.
3. **AWS security group debugging**: `nc -zv` from an EC2 instance to a RDS database confirms whether the security group rule allows the connection — distinguishing "security group blocks it" (timeout) from "wrong credentials" (connects, but app-level auth fails).
4. **Verifying `0.0.0.0` vs `127.0.0.1` binding**: After deploying a Node.js app in a container, `ss -tlnp` confirms it's listening on `0.0.0.0:3000` (reachable) not `127.0.0.1:3000` (container-internal only).
5. **CI/CD smoke tests**: Pipeline step that `curl`s the deployed app's `/health` endpoint and fails the build if it doesn't return 200 within N seconds.

---

## 11. Common Mistakes

1. **Binding to `127.0.0.1` instead of `0.0.0.0`** in a containerized app — works fine when testing inside the container, completely unreachable via `docker run -p`.
2. **Assuming `ping` failure means the service is down** — many environments block ICMP entirely while TCP traffic works fine.
3. **Forgetting `-c` with `ping`** — runs forever, especially confusing in scripts/CI.
4. **Confusing DNS issues with network issues** — always `dig` before `ping`/`curl` to rule out name resolution first.
5. **Not checking `/etc/resolv.conf` inside containers** — a misconfigured DNS server in the container's resolv.conf causes mysterious "can resolve from host but not from container" issues.
6. **Using `curl -k`** (skip TLS verification) in production code/scripts as a "quick fix" for certificate errors — masks real certificate problems and is a security risk.

---

## 12. Best Practices

- Always bind application servers to `0.0.0.0` in containers (control external exposure via Docker port mapping / K8s Service, not by binding to localhost).
- Use the diagnostic order: DNS (`dig`) → reachability (`ping`, with caveats) → port (`nc`/`curl`) → application (`curl -v`, logs).
- Use `ss` over `netstat` (modern, faster, more detailed) — `netstat` is often not even installed on minimal images.
- In scripts/health checks, use `curl -s -o /dev/null -w "%{http_code}"` for clean, parseable output.
- Set explicit timeouts (`--connect-timeout`, `--max-time`) on `curl` in scripts to avoid hangs.

---

## 13. Security Considerations

- **Never expose database ports (5432, 27017, 3306, 6379) directly to `0.0.0.0` on the public internet** — use security groups/firewalls/private subnets, and bind to internal networks only.
- **`curl -k` / disabling TLS verification** should never appear in production code — it allows MITM attacks.
- **DNS rebinding attacks**: be cautious with apps that make requests to user-supplied hostnames — validate resolved IPs aren't internal/private ranges (SSRF protection).
- **Open ports = attack surface**: regularly audit `ss -tlnp` on production hosts — anything listening that shouldn't be is a potential vulnerability.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Basic Connectivity Tools

**Objective:** Practice the core diagnostic commands.

**Steps:**
```bash
ip addr show
ip route show
ping -c 4 8.8.8.8
dig +short google.com
curl -I https://www.google.com
ss -tlnp
```

**Expected Output:** You can identify your machine's IP, default gateway, confirm internet connectivity, resolve a domain, and see HTTP response headers.

**Troubleshooting:** If `ping` to `8.8.8.8` fails but `curl` to `https://www.google.com` works, you're likely behind a firewall/security group blocking ICMP — this is normal in many cloud environments.

---

### Lab 2 (Intermediate): Diagnose a Broken Service

**Objective:** Use the diagnostic decision tree on a deliberately broken setup.

**Steps:**
```bash
# Start a Node.js server bound to localhost only (the "bug")
cat > ~/labs/broken-server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => res.end('OK')).listen(3000, '127.0.0.1');
console.log('Listening on 127.0.0.1:3000');
EOF
node ~/labs/broken-server.js &

# From the SAME machine, this works:
curl -v http://127.0.0.1:3000

# But ss shows the binding problem:
ss -tlnp | grep 3000

# Fix: change '127.0.0.1' to '0.0.0.0' and restart, then verify
kill %1
sed -i "s/127.0.0.1/0.0.0.0/" ~/labs/broken-server.js
node ~/labs/broken-server.js &
ss -tlnp | grep 3000
curl -v http://0.0.0.0:3000
```

**Expected Output:** `ss -tlnp` shows `127.0.0.1:3000` initially (restricted), then `0.0.0.0:3000` after the fix (accessible from any interface).

**Troubleshooting:** This exact issue is THE most common reason "my Dockerized app isn't reachable" — always check the bind address first.

---

### Lab 3 (Advanced): DNS Resolution Chain Investigation

**Objective:** Trace a DNS lookup through `/etc/hosts`, local resolver, and external DNS.

**Steps:**
```bash
# 1. Add a fake /etc/hosts entry (requires sudo)
echo "203.0.113.5 myfakehost.test" | sudo tee -a /etc/hosts

# 2. Confirm /etc/hosts takes precedence over DNS
ping -c 1 myfakehost.test    # resolves to 203.0.113.5 (fake), even though no DNS record exists
dig +short myfakehost.test    # returns NOTHING - dig bypasses /etc/hosts entirely

# 3. Compare getent (uses nsswitch order) vs dig (DNS only)
getent hosts myfakehost.test  # uses /etc/hosts -> 203.0.113.5
dig +short myfakehost.test     # DNS only -> empty

# 4. Query a specific DNS server directly, bypassing local resolver
dig @8.8.8.8 +short github.com

# Cleanup
sudo sed -i '/myfakehost.test/d' /etc/hosts
```

**Expected Output:** `getent hosts` (which respects `/etc/hosts`) resolves the fake host; `dig` (pure DNS query) does not. This demonstrates exactly why Docker Compose's auto-`/etc/hosts` entries work for inter-container name resolution even without real DNS records.

**Troubleshooting:** If `sudo` isn't available, this lab requires a VM/EC2 instance with sudo access (per Module 0 setup recommendations).

---

## 15. Mini Assignments

1. Explain the difference between `ping` failing and `curl` timing out — what does each tell you about where the problem is?
2. Write a one-line `curl` command that prints only the HTTP status code and total response time for a URL.
3. From inside a running Docker container, find the commands to check (a) its IP address, (b) its DNS configuration, (c) whether it can reach `8.8.8.8`.
4. Research: what is the difference between `CLOSE_WAIT` and `TIME_WAIT` TCP states, and which one usually indicates an application bug?

---

## 16. Quiz Questions

1. **Why might `ping google.com` fail while `curl https://google.com` succeeds?**
   <details><summary>Answer</summary>Many networks/firewalls block ICMP (used by ping) while allowing TCP traffic on port 443 (used by curl/HTTPS). Ping failure doesn't necessarily mean the host or service is unreachable.</details>

2. **What's the difference between binding a server to `0.0.0.0` vs `127.0.0.1`?**
   <details><summary>Answer</summary>`0.0.0.0` means "listen on all network interfaces" — reachable from outside the host/container. `127.0.0.1` (loopback) means "listen only for connections originating from the same machine/container" — unreachable externally, including via Docker port mapping.</details>

3. **What file does Linux check BEFORE querying DNS for hostname resolution?**
   <details><summary>Answer</summary>`/etc/hosts` — checked first per the order defined in `/etc/nsswitch.conf` (typically `hosts: files dns`).</details>

4. **What does `ss -tlnp` show, and what does each flag mean?**
   <details><summary>Answer</summary>`-t` = TCP sockets, `-l` = listening only, `-n` = numeric (don't resolve hostnames/ports), `-p` = show the process name/PID using each socket. Together: "show all TCP sockets in LISTEN state, with process info, without DNS lookups."</details>

5. **A `dig api.example.com` from your laptop returns the correct IP, but `dig` from inside a Docker container returns nothing. What would you check first?**
   <details><summary>Answer</summary>The container's `/etc/resolv.conf` — check which DNS server(s) it's configured to use; the container may be using a different (possibly broken or unreachable) DNS configuration than the host.</details>

---

## 17. Interview Questions

1. **Q: A user reports your API is down. `curl https://api.yourcompany.com/health` from your laptop times out. Walk through your debugging steps.**
   **A:** First, `dig api.yourcompany.com` to confirm DNS resolves to the expected IP (rule out DNS misconfiguration/propagation issues). If DNS is fine, `nc -zv <ip> 443` to check if the port is reachable — a timeout here suggests a firewall/security group/load balancer issue rather than the application itself. If the port IS reachable but `curl` still times out or errors, the issue is likely application-level (the app is overloaded, crashed, or hung) — I'd check the app's logs, process status (`ps`/`top` on the server), and any load balancer health check status. I'd also check from a different network (e.g., from within the same VPC/cluster) to determine if it's a localized network issue vs a global outage.

2. **Q: Explain how Docker's `-p 8080:3000` port mapping actually works at the Linux networking level.**
   **A:** Docker creates a virtual ethernet (veth) pair connecting the container's network namespace to the host's `docker0` bridge. The container gets an internal IP (e.g., `172.17.0.2`) and the app listens on port 3000 within that namespace. Docker then adds an `iptables` DNAT rule: traffic arriving at the host's `eth0:8080` is rewritten (destination NAT) to `172.17.0.2:3000` and forwarded through the bridge. So externally, clients connect to the host's IP on port 8080, and iptables transparently redirects to the container's internal port 3000.

3. **Q: What's the difference between `TIME_WAIT` and `CLOSE_WAIT` TCP states, and why does it matter operationally?**
   **A:** `TIME_WAIT` occurs after a connection is properly closed by the local side — the OS holds the socket briefly (default ~60s) to handle any delayed/duplicate packets; this is normal, but a very high volume of short-lived connections can exhaust ephemeral ports. `CLOSE_WAIT` occurs when the REMOTE side has closed the connection but the LOCAL application hasn't called `close()` on its socket yet — a persistently growing number of `CLOSE_WAIT` connections almost always indicates an application bug (not properly closing sockets/connections), which can lead to file descriptor exhaustion.

4. **Q: How does DNS resolution work for a Kubernetes Service, and how would you debug a pod that can't resolve a Service name?**
   **A:** Kubernetes runs CoreDNS as a cluster add-on; pods' `/etc/resolv.conf` is configured (via kubelet) to use CoreDNS's ClusterIP as the nameserver, with search domains like `<namespace>.svc.cluster.local`. A Service `my-db` in namespace `default` resolves to `my-db.default.svc.cluster.local`, which CoreDNS resolves to the Service's ClusterIP. To debug: `kubectl exec -it pod -- cat /etc/resolv.conf` (verify CoreDNS IP is configured), `kubectl exec -it pod -- nslookup my-db` (test resolution), `kubectl get pods -n kube-system -l k8s-app=kube-dns` (verify CoreDNS pods are running), and `kubectl logs` on CoreDNS pods for errors.

5. **Q: Why is `curl -k` (or disabling TLS certificate verification) dangerous, even for "internal" services?**
   **A:** Disabling certificate verification removes protection against man-in-the-middle attacks — anyone who can intercept traffic (compromised network, DNS spoofing, malicious proxy) can present a fake certificate and the client will accept it without warning. Even for "internal" services, this can mask legitimate certificate problems (expired certs, wrong hostnames) that should be fixed properly (correct CA chains, SANs matching hostnames) rather than bypassed — bypassing it in scripts/code often gets accidentally shipped to production.

---

## 18. Advanced Topics

- **iptables/nftables**: The packet filtering/NAT framework underlying Docker networking and Kubernetes `kube-proxy` (iptables or IPVS modes).
- **Network namespaces**: `ip netns` — how Docker/Kubernetes give each container/pod its own isolated network stack.
- **`tcpdump`**: Packet capture for deep debugging (`tcpdump -i eth0 port 3000`).
- **Container Network Interface (CNI)**: How Kubernetes pod networking plugins (Calico, Flannel, Cilium) implement pod-to-pod networking across nodes.
- **Service Mesh basics**: Istio/Linkerd sidecar proxies intercepting all pod traffic — built on the same iptables redirection concepts.

---

## 19. Summary

- The Linux networking stack maps to the TCP/IP model: link (interfaces) → internet (IP/routing) → transport (TCP/UDP/ports) → application.
- DNS resolution checks `/etc/hosts` before querying `/etc/resolv.conf`-configured DNS servers — order controlled by `/etc/nsswitch.conf`.
- The core diagnostic order is: **DNS (`dig`) → reachability (`ping`, with ICMP caveats) → port (`nc`/`curl`) → application (logs, `curl -v`)**.
- Binding to `0.0.0.0` vs `127.0.0.1` is one of the most common sources of "unreachable service" bugs in containers.
- `ss -tlnp` and `curl -v` are the two commands you'll use most for connectivity debugging.

**Connects To:**
- **Docker** → Bridge networks, `-p` port mapping = veth pairs + iptables DNAT.
- **Kubernetes** → Service discovery via CoreDNS, `livenessProbe`/`readinessProbe` (Module 17).
- **AWS** → Security groups, VPC routing, Route53 DNS (Module 18).
- **CI/CD** → Health-check smoke tests using `curl` (Module 19).

**Previous module:** [Module 06 — Process Management](../module-06-process-management/README.md) | **Next module:** [Module 08 — Package Management](../module-08-package-management/README.md)
