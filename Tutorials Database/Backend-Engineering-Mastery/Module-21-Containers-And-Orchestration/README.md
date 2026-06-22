# Module 21 — Containers & Orchestration

> Docker + Kubernetes is the standard deployment unit at any company beyond early-stage. This module takes "basic Docker" to production K8s literacy: how containers actually work, production image hygiene, the core Kubernetes objects, health probes, autoscaling, and the failure modes (OOMKilled, CrashLoopBackOff). Builds on Module 20; feeds Module 22 (CI/CD).

---

## 1. Theory

### 1.1 What a Container Actually Is

A container is **not** a VM. It's a normal Linux process isolated by kernel features: **namespaces** (its own view of processes, network, mounts) and **cgroups** (CPU/memory limits). It shares the host kernel, which is why containers are lightweight (MBs, sub-second start) versus VMs (GBs, seconds-to-minutes). An **image** is an immutable, layered filesystem snapshot; a **container** is a running instance of one.

### 1.2 Production Image Hygiene

- **Multi-stage builds:** compile in a fat builder stage, copy only artifacts into a slim runtime stage — smaller, fewer CVEs.
- **Small base + non-root:** `alpine`/`distroless`; run as a non-root user (Module 11).
- **Pin versions** (`node:22-alpine`, not `node:latest`) for reproducibility.
- **Layer caching:** copy `package.json` and install *before* copying source, so dependency layers cache across builds.
- **No secrets in images** — they're inspectable; inject at runtime (Module 20).

### 1.3 Why Orchestration

One container is easy; running hundreds across machines with self-healing, rolling updates, service discovery, scaling, and secret/config distribution is not. **Kubernetes** is the de-facto standard. Its core idea: **declarative desired state** — you declare "5 replicas of this image," and controllers continuously reconcile reality toward that.

### 1.4 Core Kubernetes Objects

- **Pod:** smallest deployable unit — one or more containers sharing network/storage. Ephemeral.
- **Deployment:** manages a ReplicaSet of Pods; handles rolling updates and rollback.
- **Service:** stable virtual IP/DNS load-balancing across a Pod set (Pods come and go; the Service endpoint is stable).
- **Ingress:** L7 HTTP routing into the cluster (host/path → Service), TLS termination.
- **ConfigMap / Secret:** config and secrets injected as env vars or files.
- **HPA (HorizontalPodAutoscaler):** scales replica count on metrics (CPU/custom).

### 1.5 Probes (the contract that makes self-healing work)

- **Liveness:** is the process healthy? Fail → kill + restart (fixes hung processes).
- **Readiness:** can it serve traffic *right now*? Fail → remove from Service endpoints (no restart). Gates traffic during warmup and dependency blips.
- **Startup:** for slow-booting apps, delays liveness checks until startup completes.

Getting these wrong is a top incident cause: a liveness probe that calls the DB will restart-loop your whole fleet during a DB blip (it should be readiness, not liveness).

---

## 2. Visual Explanations

### 2.1 Deployment → ReplicaSet → Pods → Service

```
   Deployment (desired: 3 replicas, image v2)
        │ manages
   ReplicaSet ──▶ [Pod] [Pod] [Pod]   ← self-healed: a dead pod is recreated
                    ▲     ▲     ▲
   Service (stable ClusterIP/DNS) load-balances across healthy, READY pods
        ▲
   Ingress (host/path routing + TLS) ──▶ Service
```

### 2.2 Rolling Update (zero-downtime)

```
v1 v1 v1            maxSurge=1, maxUnavailable=0:
v1 v1 v1 [v2]       add one v2 (wait until READY)
v1 v1 [v2]          then remove one v1
... → v2 v2 v2      old pods drained only after new ones pass readiness
Rollback = re-apply previous ReplicaSet (kubectl rollout undo).
```

---

## 3. Code Examples

### 3.1 Beginner — Production Multi-Stage Dockerfile

```dockerfile
# Build stage: full toolchain.
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci                 # cached unless package files change (layer caching)
COPY . .
RUN npm run build

# Runtime stage: slim, non-root, artifacts only.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./
USER node                  # never run as root (Module 11)
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### 3.2 Intermediate — Deployment + Service With Probes and Limits

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: orders-api }
spec:
  replicas: 3
  selector: { matchLabels: { app: orders-api } }
  template:
    metadata: { labels: { app: orders-api } }
    spec:
      containers:
        - name: orders-api
          image: registry.example.com/orders-api:1.4.2  # pinned, never :latest
          ports: [{ containerPort: 3000 }]
          resources:
            requests: { cpu: "250m", memory: "256Mi" }   # scheduler guarantees this
            limits:   { cpu: "1",    memory: "512Mi" }   # OOMKilled if exceeded
          livenessProbe:                                  # restart if process is hung
            httpGet: { path: /livez, port: 3000 }
            initialDelaySeconds: 10
            periodSeconds: 10
          readinessProbe:                                 # gate traffic on dependency health
            httpGet: { path: /readyz, port: 3000 }
            periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata: { name: orders-api }
spec:
  selector: { app: orders-api }
  ports: [{ port: 80, targetPort: 3000 }]                # stable endpoint over ephemeral pods
```

### 3.3 Advanced — HPA + Config/Secret Injection

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: orders-api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: orders-api }
  minReplicas: 3
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 70 } }
---
apiVersion: v1
kind: ConfigMap
metadata: { name: orders-config }
data: { LOG_LEVEL: "info", OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel-collector:4318" }
---
# Secrets are base64 in etcd by default — enable encryption-at-rest + external secret
# operators (External Secrets/Vault) for real protection (Module 11).
apiVersion: v1
kind: Secret
metadata: { name: orders-secrets }
type: Opaque
stringData: { DATABASE_URL: "postgres://..." }   # injected as env var, not baked into the image
```

### 3.4 Production — PodDisruptionBudget + Rolling-Update Strategy

```yaml
# Ensure availability during voluntary disruptions (node drains, cluster upgrades).
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: orders-api }
spec:
  minAvailable: 2                       # never let fewer than 2 pods run during disruptions
  selector: { matchLabels: { app: orders-api } }
---
# Zero-downtime rolling update tied to readiness.
apiVersion: apps/v1
kind: Deployment
metadata: { name: orders-api }
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }  # add new before removing old
  minReadySeconds: 10                                   # consider ready only after stable 10s
```

---

## 4. Production Notes

### Performance
- Set `resources.requests` accurately so the scheduler bin-packs well; set `limits` to prevent noisy neighbors. Right-size from real usage (Module 18), not guesses.

### Reliability
- **Liveness must not depend on external services** — or a downstream blip restart-loops your fleet. Put dependency checks in **readiness**.
- Graceful shutdown (Module 01): handle SIGTERM, finish in-flight requests within `terminationGracePeriodSeconds`. Pair with a `preStop` sleep so the Service stops routing before the process exits.
- PodDisruptionBudgets keep capacity during node drains/upgrades.

### Security
- Non-root, read-only root filesystem, drop Linux capabilities, scan images for CVEs in CI (Module 22), enforce policies (OPA/Gatekeeper, NetworkPolicies). Encrypt etcd secrets at rest.

### Cost
- Cluster autoscaler + right-sized requests avoid paying for idle nodes; use spot node pools for tolerant workloads (Module 20 FinOps).

### Monitoring
- Watch CrashLoopBackOff, OOMKilled counts, pending pods (capacity), HPA behavior, and per-pod resource usage.

---

## 5. Interview Questions

**Junior** — How does a container differ from a VM? · What is a Pod? · Why multi-stage Docker builds?

**Mid-Level** — Liveness vs readiness probes — what breaks if you confuse them? · What does a Deployment give you over bare Pods?

**Senior** — Design a zero-downtime rolling deploy with health gating and graceful shutdown. · A service is in CrashLoopBackOff after a deploy — debug it.

**Staff** — Define multi-tenant cluster standards (resource quotas, NetworkPolicies, PDBs, image policy) for 30 teams. · When is Kubernetes the wrong choice, and what would you use instead?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Liveness probe hits the DB | Seems thorough | DB blip → whole fleet restart-loops | DB checks go in readiness, not liveness |
| No resource requests/limits | Skipped | Noisy neighbors, OOMKills, bad scheduling | Set requests + limits from real usage |
| `image: latest` | Convenience | Non-reproducible deploys, surprise changes | Pin immutable tags/digests |
| Running as root | Default | Container escape blast radius | `USER node`, drop capabilities, read-only FS |
| No graceful shutdown / preStop | Not considered | Dropped requests on every rollout | SIGTERM handling + preStop drain |
| Secrets baked into images | Easy | Inspectable credential leak | Secret objects / external secret operators |
| No PodDisruptionBudget | Unaware | Node drain takes the service down | PDB with minAvailable |
