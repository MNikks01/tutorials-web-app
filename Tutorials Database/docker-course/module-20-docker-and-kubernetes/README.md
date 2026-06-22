# Module 20 — Docker and Kubernetes

## Folder Structure

```
module-20-docker-and-kubernetes/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This final module bridges everything you've learned about Docker (Modules 01-19) to Kubernetes — the orchestration platform that has become the industry standard for running containers at scale. You won't become a Kubernetes expert here, but you'll understand *why* it exists, how your existing Docker/Compose knowledge maps onto its core resources, and you'll be equipped to start a deeper Kubernetes-specific learning path with strong foundations.

---

## 2. Why This Topic Exists

Module 19 showed ECS solving orchestration on AWS specifically. Kubernetes solves the same class of problems (scheduling, scaling, self-healing, service discovery, rolling updates) in a cloud-agnostic way. Most mid-to-large engineering organizations — and the majority of senior DevOps/Platform job postings — expect working Kubernetes knowledge. If Docker is "how do I package and run one container," Kubernetes is "how do I run thousands of containers, across hundreds of machines, reliably, with one declarative API."

---

## 3. Problem It Solves

- "I have `docker-compose.yml` with 5 services. How do I run this across a cluster of machines, not just one laptop?"
- "A node dies at 3am — how does my application stay up without a human intervening?"
- "How do I declare 'I want 10 replicas of this API, always' and have the system enforce it?"
- "How do I roll out a new version without downtime, and roll back automatically if it's broken?"
- "How do I manage configuration, secrets, networking, and storage consistently across dev/staging/prod and across cloud providers?"

---

## 4. Internal Architecture — Kubernetes Cluster

```mermaid
graph TB
    subgraph "Control Plane"
        API[API Server]
        ETCD[(etcd - cluster state)]
        Scheduler[Scheduler]
        CM[Controller Manager]
        API --> ETCD
        Scheduler --> API
        CM --> API
    end

    subgraph "Worker Node 1"
        Kubelet1[kubelet]
        Proxy1[kube-proxy]
        CRI1[Container Runtime - containerd]
        Pod1A[Pod: api]
        Pod1B[Pod: api]
        Kubelet1 --> CRI1
        CRI1 --> Pod1A
        CRI1 --> Pod1B
    end

    subgraph "Worker Node 2"
        Kubelet2[kubelet]
        CRI2[Container Runtime - containerd]
        Pod2A[Pod: client]
        Kubelet2 --> CRI2
        CRI2 --> Pod2A
    end

    API -.manages.-> Kubelet1
    API -.manages.-> Kubelet2
```

- **API Server**: the single entry point — `kubectl` and everything else talks to it
- **etcd**: distributed key-value store holding all cluster state (the "source of truth")
- **Scheduler**: decides which node a new Pod runs on
- **Controller Manager**: runs control loops (e.g., Deployment controller ensures the desired replica count matches reality)
- **kubelet**: the per-node agent that actually starts/stops containers via the container runtime — **this is where Docker/containerd, the thing you've been learning all course, lives**
- **kube-proxy**: implements Service networking rules on each node

**The critical insight:** everything you've learned about *images*, *containers*, *Dockerfiles*, *layers*, *volumes*, *networking*, *resource limits*, *health checks*, and *logging* still applies — Kubernetes orchestrates the same containers, it just adds a declarative control layer on top.

---

## 5. Docker Compose to Kubernetes — Concept Mapping

```mermaid
graph LR
    subgraph "Docker Compose"
        Service[services: api]
        Image[image:]
        Env[environment:]
        Vol[volumes:]
        Net[networks:]
        Replicas["deploy.replicas"]
    end

    subgraph "Kubernetes"
        Deployment[Deployment]
        Pod[Pod template - image]
        ConfigMap[ConfigMap / Secret]
        PV[PersistentVolume / PVC]
        SvcNet[Service + NetworkPolicy]
        ReplicaSet[replicas: N]
    end

    Service --> Deployment
    Image --> Pod
    Env --> ConfigMap
    Vol --> PV
    Net --> SvcNet
    Replicas --> ReplicaSet
```

| Compose Concept | Kubernetes Equivalent | Notes |
|---|---|---|
| `services.<name>` | `Deployment` (+ `Pod` template) | A Deployment manages a ReplicaSet of Pods |
| `image:` | `spec.containers[].image` | Same image you built and pushed in Module 10 |
| `environment:` | `ConfigMap` (non-secret) | Mounted as env vars or files |
| `secrets:` (Module 09/13/15) | `Secret` | Base64-encoded (NOT encrypted by default — needs additional tooling) |
| `ports:` | `Service` (ClusterIP/NodePort/LoadBalancer) | Services provide stable networking + load balancing across Pods |
| `volumes:` | `PersistentVolume` + `PersistentVolumeClaim` | Decouples storage requests from underlying storage implementation |
| `networks:` | `NetworkPolicy` | Default is "all pods can talk to all pods" — NetworkPolicy restricts this |
| `depends_on:` | No direct equivalent | Use init containers, readiness probes, or application-level retry logic |
| `deploy.replicas` | `spec.replicas` in Deployment | Same "I want N copies" idea |
| `healthcheck:` | `livenessProbe` / `readinessProbe` | Two distinct probes: liveness = restart if failing, readiness = remove from Service if failing |
| `restart: unless-stopped` | Default Pod behavior via Deployment controller | Kubernetes always tries to maintain desired state |
| `docker-compose up` | `kubectl apply -f` | Both are declarative "make reality match this file" |

---

## 6. Detailed Explanations — Core Kubernetes Objects

**Pod**: the smallest deployable unit — one or more containers that share network namespace and storage. Usually one container per Pod (sidecar patterns are the exception, similar to the `nicolaka/netshoot` debugging sidecar from Module 17).

**Deployment**: declares "I want N replicas of this Pod template, and manage rolling updates for me." The Deployment controller continuously reconciles actual state to desired state — if a Pod dies, a new one is created automatically (this is the Kubernetes equivalent of `restart: unless-stopped`, but cluster-wide).

**Service**: a stable network endpoint (virtual IP + DNS name) that load-balances traffic across a set of Pods matched by label selector. Pods are ephemeral (their IPs change); Services provide stability — directly analogous to how Compose's internal DNS (Module 08) lets `api` resolve regardless of which container instance handles it.

**ConfigMap / Secret**: externalize configuration from images, exactly like `environment:` and `.env` files (Module 09) — but cluster-managed and mountable as files or env vars.

**Namespace**: a virtual cluster within a cluster — used to separate environments (dev/staging/prod) or teams within one physical cluster.

**Ingress**: HTTP(S) routing rules that map external hostnames/paths to internal Services — the Kubernetes equivalent of an ALB + target groups (Module 19) or an Nginx reverse proxy.

---

## 7. Step-by-Step Example — From Compose to Kubernetes Manifests

Given this simplified Compose snippet (from Module 13's MERN API):

```yaml
services:
  api:
    image: myorg/mern-api:abc1234
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
    env_file:
      - .env.production
    deploy:
      replicas: 3
```

The Kubernetes equivalent — a Deployment plus a Service:

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mern-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: mern-api
  template:
    metadata:
      labels:
        app: mern-api
    spec:
      containers:
        - name: api
          image: myorg/mern-api:abc1234
          ports:
            - containerPort: 3000
          env:
            - name: NODE_ENV
              value: "production"
          envFrom:
            - secretRef:
                name: mern-api-secrets
          resources:
            requests:
              cpu: "250m"
              memory: "256Mi"
            limits:
              cpu: "500m"
              memory: "512Mi"
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 15
            periodSeconds: 20
---
# service.yaml
apiVersion: v1
kind: Service
metadata:
  name: mern-api
spec:
  selector:
    app: mern-api
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
```

Apply both with one command — same declarative philosophy as `docker compose up`:

```bash
kubectl apply -f deployment.yaml -f service.yaml
kubectl get pods -l app=mern-api
kubectl get deployments
```

Notice: `resources.requests`/`resources.limits` is the Kubernetes equivalent of Compose's `mem_limit`/`cpus` (Module 16); `readinessProbe`/`livenessProbe` is the equivalent of `healthcheck:` but split into two semantically distinct checks.

---

## 8. Real-World Use Cases

- A platform team runs 50+ microservices as Deployments in a shared EKS/GKE/AKS cluster, each with its own namespace, resource requests/limits, and HorizontalPodAutoscaler
- Ingress controllers (nginx-ingress, AWS Load Balancer Controller) route `api.example.com` and `app.example.com` to different Services within the same cluster — consolidating what might otherwise be many separate ALBs (Module 19)
- ConfigMaps/Secrets are managed via GitOps (ArgoCD/Flux) — config changes go through the same PR review process as code (extending Module 18's CI/CD principles)

---

## 9. Production Use Cases

- **Horizontal Pod Autoscaler (HPA)**: automatically scales `replicas` based on CPU/memory/custom metrics — the Kubernetes equivalent of ECS Service Auto Scaling (Module 19)
- **Rolling updates with `RollingUpdateStrategy`**: `maxSurge`/`maxUnavailable` control how aggressively old Pods are replaced — same zero-downtime goal as ECS's `force-new-deployment`
- **Helm**: a package manager for Kubernetes manifests — templated YAML with values files per environment, similar in spirit to parameterizing Compose files for dev/staging/prod
- **Service Mesh (Istio/Linkerd)**: adds mTLS, traffic shifting, and observability between services — the Kubernetes-native evolution of ECS Service Connect/App Mesh (Module 19)

---

## 10. Common Mistakes

1. Treating Pods as durable — Pods are ephemeral by design; never store state in a Pod's filesystem (use PersistentVolumeClaims, exactly like Module 06's volume lessons)
2. Not setting `resources.requests`/`limits` — leads to noisy-neighbor problems and unpredictable scheduling (directly extends Module 16's memory limit lessons)
3. Confusing `livenessProbe` (restart the container) with `readinessProbe` (remove from Service traffic) — a failing liveness probe causes restart loops if the real issue is "still starting up"
4. Using `latest` tag in production manifests — same anti-pattern flagged in Module 10/18; always pin to a digest or immutable tag
5. Storing secrets as plain `ConfigMap` instead of `Secret` (and not realizing base64 `Secret` is encoding, not encryption — needs additional tooling like Sealed Secrets or external secret stores for real protection)

---

## 11. Best Practices

- Carry forward every Docker image best practice from Modules 10/12/15/16: small base images, non-root `USER`, multi-stage builds, pinned dependencies — Kubernetes runs the exact same images
- Define `readinessProbe` and `livenessProbe` for every container, mirroring the `HEALTHCHECK` instructions you've written throughout this course
- Use namespaces to separate environments/teams within a cluster
- Always set resource `requests` and `limits`
- Use a GitOps workflow (manifests in version control, applied via CI/CD — extending Module 18) rather than manual `kubectl apply` in production

---

## 12. Security Considerations

- Pod Security Standards (replacing the deprecated PodSecurityPolicy) enforce non-root containers, read-only root filesystems, and dropped capabilities — direct continuation of Module 15's `USER`/`cap_drop`/`read_only` patterns, now enforced cluster-wide
- `NetworkPolicy` resources restrict pod-to-pod traffic — the Kubernetes equivalent of Module 08/13/15's `internal: true` networks and security group rules
- RBAC (Role-Based Access Control) governs who/what can call the API server — analogous to IAM roles in Module 19, but for the Kubernetes API itself
- Image scanning (Module 10/15/18's Trivy) should run in admission controllers too — blocking deployment of vulnerable images at the cluster level, not just in CI

---

## 13. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Install a local cluster (kind/minikube), deploy a single container, expose it via a Service
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Deploy the Module 13 API with ConfigMap, Secret, readiness/liveness probes, and scale replicas
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Rolling update, rollback, and HorizontalPodAutoscaler

---

## Assignments

1. Take your Module 13 MERN stack `docker-compose.yml` and write equivalent Kubernetes manifests (Deployment + Service + ConfigMap + Secret) for each service.
2. Diagram (Mermaid) how a request flows from the internet through an Ingress, to a Service, to a Pod, in a cluster running your MERN stack.
3. Compare and contrast: ECS Service (Module 19) vs Kubernetes Deployment — what concepts are identical, and what's genuinely different?
4. Research Helm: rewrite one of your manifests as a Helm chart with a `values.yaml` for dev/staging/prod differences.

---

## Interview Questions

**Q1: How does Kubernetes relate to Docker — is it a replacement?**
> No. Kubernetes is an orchestration layer that schedules and manages containers across a cluster of machines; it relies on a container runtime (historically Docker via dockershim, now typically containerd or CRI-O directly) to actually create and run containers on each node. Everything you build with Docker — images, Dockerfiles, multi-stage builds — is exactly what Kubernetes runs. Kubernetes doesn't replace Docker's build/image tooling; it replaces `docker run`/`docker-compose up` as the *runtime orchestration* layer.

**Q2: What's the difference between a Pod, a Deployment, and a Service?**
> A Pod is the smallest deployable unit — one or more tightly-coupled containers sharing network/storage, analogous to "a running container" but with a thin wrapper. A Deployment is a controller that manages a ReplicaSet of identical Pods, ensuring the desired count is always running and handling rolling updates — analogous to an ECS Service or `deploy.replicas` in Compose. A Service is a stable network identity (virtual IP + DNS) that load-balances across the Pods matching a label selector, solving the problem that Pod IPs change whenever Pods are recreated.

**Q3: How do `livenessProbe` and `readinessProbe` differ, and why does the distinction matter?**
> `livenessProbe` answers "is this container healthy, or should Kubernetes restart it?" — a failure triggers a container restart. `readinessProbe` answers "is this container ready to receive traffic right now?" — a failure removes the Pod from the Service's load-balancing pool without restarting it. The distinction matters because a Pod can be alive-but-not-ready (e.g., still loading a cache on startup) — restarting it (liveness failure) would be wrong, but it should temporarily stop receiving traffic (readiness failure) until it's ready.

**Q4: How would you migrate a Docker Compose application to Kubernetes?**
> Each Compose `service` becomes a Deployment with a Pod template referencing the same image. `environment`/`env_file` become ConfigMaps (non-secret) and Secrets (sensitive values). `ports` exposed for inter-service communication become Services with ClusterIP type; anything exposed externally becomes a Service of type LoadBalancer or is routed via an Ingress. `volumes` become PersistentVolumeClaims bound to PersistentVolumes. `depends_on` has no direct equivalent — replace with readiness probes and retry logic in the application, since Kubernetes doesn't guarantee startup ordering.

**Q5: Why is it discouraged to store state inside a Pod, and how does Kubernetes handle persistent storage?**
> Pods are ephemeral by design — the Deployment controller may terminate and recreate Pods at any time (node failure, rolling update, rescheduling), and a new Pod gets a fresh filesystem. Kubernetes decouples storage via PersistentVolumes (the actual storage resource, e.g., an EBS volume) and PersistentVolumeClaims (a Pod's request for storage matching certain criteria) — so storage outlives any individual Pod, the same principle as Docker named volumes (Module 06) outliving individual containers, just extended to a multi-node cluster.

---

## Advanced Concepts

- **CRDs and Operators**: extend the Kubernetes API with custom resources and controllers (e.g., a "MongoDB" CRD that an operator reconciles into StatefulSets, Services, and backups)
- **StatefulSets**: for stateful workloads (databases) needing stable network identities and ordered, persistent storage per replica — unlike Deployments' interchangeable Pods
- **Service Mesh**: Istio/Linkerd add mTLS, retries, circuit breaking, and fine-grained traffic splitting (canary deployments) at the network layer
- **GitOps (ArgoCD/Flux)**: the cluster's desired state lives in Git; an operator continuously reconciles the cluster to match — extending Module 18's "pipeline as the source of truth" to infrastructure

---

## Summary

- Kubernetes orchestrates the same containers and images you've built throughout this course — it adds a declarative, cluster-wide control layer on top of Docker/containerd
- Every Compose concept (services, environment, volumes, networks, healthchecks, replicas) has a direct Kubernetes analog (Deployments, ConfigMaps/Secrets, PV/PVC, NetworkPolicy/Service, probes, replicas)
- Pods are ephemeral; Services provide stable networking; Deployments maintain desired state and handle rolling updates
- Production Kubernetes builds on every prior module: image hygiene (10/12), security hardening (15), resource limits (16), debugging techniques (17), and CI/CD (18) all transfer directly
- This module is a foundation, not mastery — the natural next step is a dedicated Kubernetes course or the official Kubernetes documentation, applying the mental models built across this entire Docker course

**You've completed the Docker course.** Return to the [roadmap](../roadmap/README.md) to review your learning path, or proceed to the [projects](../projects/) for hands-on portfolio work.
