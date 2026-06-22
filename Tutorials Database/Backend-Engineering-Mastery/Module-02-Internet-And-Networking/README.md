# Module 02 — Internet and Networking

> What actually happens between a client and your server. A MERN developer can build APIs without this — until latency, TLS, timeouts, connection limits, or a DNS failover decision forces it. This module makes the invisible layer concrete: DNS, TCP/UDP, TLS, HTTP/1.1→2→3, and the proxies/load balancers in front of every production system.

---

## 1. Theory

### 1.1 The Layers (just enough)

A request crosses: **DNS** (name → IP) → **TCP** (reliable connection) → **TLS** (encryption) → **HTTP** (the application protocol) → through **CDN → load balancer → reverse proxy → your app**. Each adds latency and a failure mode; debugging "the API is slow" means knowing which layer.

### 1.2 DNS

Translates `api.example.com` → `203.0.113.10` via recursive resolution: resolver → root → TLD (`.com`) → authoritative server. **TTL** controls caching: low TTL = fast failover but more queries; high TTL = fewer queries but slow failover during incidents. Record types you must know: **A** (IPv4), **AAAA** (IPv6), **CNAME** (alias), **MX** (mail), **TXT** (verification/SPF). DNS is also a load-balancing/failover tool (multiple A records, health-checked).

### 1.3 TCP vs UDP

- **TCP:** connection-oriented, reliable, ordered. A **three-way handshake** (SYN → SYN-ACK → ACK) sets it up before any data flows; retransmission + flow/congestion control guarantee delivery. The cost is latency (round trips) and head-of-line blocking.
- **UDP:** connectionless, unreliable, unordered, minimal overhead. Used where speed beats reliability: DNS, video/voice, and **QUIC** (HTTP/3's transport).

### 1.4 TLS

TLS encrypts data in transit and authenticates the server via certificates signed by a Certificate Authority. **TLS 1.3** cut the handshake to one round trip (and 0-RTT for resumption), so HTTPS is no longer "slow." Terminate TLS at the edge/load balancer to offload crypto from app servers.

### 1.5 HTTP/1.1 → HTTP/2 → HTTP/3

- **HTTP/1.1:** one request at a time per connection → head-of-line blocking; browsers open ~6 connections per host as a workaround. Keep-alive reuses connections (avoid paying TCP+TLS setup per request).
- **HTTP/2:** binary, **multiplexed** — many concurrent streams over one TCP connection. Removes HTTP-level HoL blocking, but TCP-level HoL remains (one lost packet stalls all streams).
- **HTTP/3 / QUIC:** runs over UDP, eliminating TCP head-of-line blocking entirely, with faster (0-RTT) setup. The 2026 default for performance-sensitive edges.

### 1.6 Proxies & Load Balancers

**Reverse proxy** (Nginx/Envoy) fronts your servers: TLS termination, routing, caching, hiding topology. **Load balancer** distributes traffic (round-robin / least-connections) for horizontal scaling and HA — L4 (TCP) vs L7 (HTTP-aware, can route by path/header). **NAT** lets private-subnet servers reach the internet through a shared public IP; **firewalls/security groups** filter traffic with a default-deny posture.

---

## 2. Visual Explanations

### 2.1 Full Request Journey

```
Browser
  │ 1. DNS: api.example.com → 203.0.113.10 (cached by TTL)
  │ 2. TCP handshake: SYN → SYN-ACK → ACK
  │ 3. TLS 1.3 handshake: ClientHello → ServerHello+cert → Finished (1 RTT)
  │ 4. HTTP request ───▶ CDN ─▶ Load Balancer ─▶ Reverse Proxy ─▶ App ─▶ DB
  │ 5. Response ◀── (keep-alive: reuse this connection for the next request)
```

### 2.2 TCP Handshake & HTTP/2 Multiplexing

```
TCP 3-way:   Client ─SYN─▶ Server      HTTP/1.1: [req1][resp1][req2][resp2]  (serial)
             Client ◀SYN-ACK─ Server   HTTP/2:   one connection, interleaved streams
             Client ─ACK──▶ Server               [s1][s2][s1][s3][s2] (multiplexed)
```

---

## 3. Code Examples

### 3.1 Beginner — A Raw TCP Server (what Express runs on)

```typescript
import net from "net";
// Express/HTTP is built on top of this. A TCP server is just bytes in/out.
const server = net.createServer((socket) => {
  socket.on("data", (buf) => socket.write(`echo: ${buf}`)); // raw bytes, no HTTP semantics
});
server.listen(4000, () => console.log("raw TCP on 4000"));
```

### 3.2 Intermediate — HTTPS Server With TLS

```typescript
import https from "https";
import fs from "fs";
// In production, TLS usually terminates at the LB; this shows the handshake's inputs.
const server = https.createServer(
  { key: fs.readFileSync("key.pem"), cert: fs.readFileSync("cert.pem"), minVersion: "TLSv1.3" },
  (req, res) => { res.writeHead(200); res.end("secure hello"); }
);
server.listen(443);
```

### 3.3 Advanced — WebSocket With Heartbeat (connection health)

```typescript
import { WebSocketServer } from "ws";
// Persistent bidirectional connection (used in Module 16's WhatsApp design).
// Heartbeat detects dead connections that TCP hasn't noticed yet (half-open sockets).
const wss = new WebSocketServer({ port: 8080 });
wss.on("connection", (ws) => {
  (ws as any).isAlive = true;
  ws.on("pong", () => ((ws as any).isAlive = true));
  ws.on("message", (m) => ws.send(`echo: ${m}`));
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!(ws as any).isAlive) { ws.terminate(); continue; } // no pong since last check → dead
    (ws as any).isAlive = false;
    ws.ping();
  }
}, 30_000);
```

### 3.4 Production — Nginx Reverse Proxy + TLS + Upstream Pool

```nginx
# nginx.conf — TLS termination, keep-alive to upstreams, health-checked pool.
upstream app {
  least_conn;                       # route to the least-busy backend
  server app1:3000 max_fails=3 fail_timeout=15s;
  server app2:3000 max_fails=3 fail_timeout=15s;
  keepalive 32;                     # reuse upstream connections (avoid per-request TCP setup)
}
server {
  listen 443 ssl http2;
  ssl_certificate     /etc/ssl/fullchain.pem;
  ssl_certificate_key /etc/ssl/privkey.pem;
  ssl_protocols TLSv1.3 TLSv1.2;
  location /api/ {
    proxy_pass http://app;
    proxy_http_version 1.1;
    proxy_set_header Connection "";            # enable upstream keep-alive
    proxy_set_header X-Request-Id $request_id; # correlation ID (Module 18)
    proxy_read_timeout 10s;                     # never wait forever on a slow backend
  }
}
```

---

## 4. Production Notes

### Performance
- **Keep-alive everywhere:** opening a new TCP+TLS connection per request multiplies latency. Reuse connections client→edge and proxy→upstream.
- Enable HTTP/2 (or HTTP/3 at the edge) for multiplexing; it especially helps chatty mobile clients.

### Reliability
- DNS TTL tuning is a real failover lever: too high and traffic keeps hitting a dead IP during an incident; too low and you flood resolvers.
- Set **timeouts at every hop** (proxy_read_timeout, client timeouts) — a request with no timeout eventually hangs a worker on one slow dependency (Module 15).

### Security
- Default-deny security groups; expose only 443 (and 22 via bastion). Over-permissive "allow all" rules left from dev are a top misconfiguration (Module 11, A05).
- Rotate certificates automatically (ACME/Let's Encrypt or ACM); TLS 1.3 minimum.

### Cost
- Cross-AZ and cross-region data transfer (egress) is a real and often-surprising cloud bill — keep chatty traffic within an AZ, cache at the edge (Module 09/20).

### Monitoring
- Track: DNS resolution time, TLS handshake failures, connection counts, p99 latency per hop, 4xx/5xx at the edge.

---

## 5. Interview Questions

**Junior** — What happens during a TCP handshake? · What is DNS and what is a TTL? · TCP vs UDP — when each?

**Mid-Level** — Explain the difference between HTTP/1.1, HTTP/2, and HTTP/3. · Why does keep-alive matter for latency?

**Senior** — Design the network topology for a multi-AZ web app (LB, public/private subnets, NAT gateway). · Where do you terminate TLS and why?

**Staff** — Debug intermittent latency that looks network-layer across a multi-region deployment. · Roll out HTTP/3 at the edge for a global product — risks and rollback.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| New connection per request (no keep-alive) | Default client settings | TCP+TLS setup latency on every call | Enable keep-alive client and upstream |
| DNS TTL too high | "Set and forget" | Slow failover during an outage | Tune TTL to your failover RTO |
| No timeouts on hops | Works when healthy | One slow backend hangs workers | Explicit read/connect timeouts everywhere |
| Over-permissive security groups | Convenience in dev | Exposed internal services | Default-deny; least exposure |
| Serving static/media from app servers | Simplicity | Wasted compute, high latency | CDN for static/media (Module 09) |
