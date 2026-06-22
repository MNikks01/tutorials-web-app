# Module 17: Linux for Kubernetes

> **Module focus:** How Kubernetes builds on the Linux primitives from Module 16 (namespaces, cgroups, networking) at cluster scale — nodes, kubelet, pod networking, security contexts, and debugging pods using Linux-level tools.

---

## 1. Introduction

Kubernetes is, at its core, an orchestration layer over the SAME Linux primitives covered in Module 16 — applied across a cluster of nodes instead of a single machine. This module explains how a Kubernetes "node" is just a Linux server running `kubelet` and a container runtime, how Pods relate to Linux namespaces/cgroups, how `kubectl exec`/`logs`/`describe` map to underlying Linux operations, and how security contexts extend Module 13's security concepts.

---

## 2. Why This Topic Matters

- **"Why is `kubectl exec` slow / what does it actually do?"** — understanding it as effectively a `docker exec`/`nsenter` equivalent over the network demystifies debugging.
- **Resource requests/limits** in Kubernetes YAML are DIRECTLY cgroup configurations (Module 16) — a developer setting `resources.limits.memory: "512Mi"` is setting a cgroup memory limit on the underlying container.
- **Pod networking** ("why can pods reach each other by IP across nodes?") builds on Module 07/16's networking and requires understanding CNI (Container Network Interface).
- **`CrashLoopBackOff`, `OOMKilled`, `Pending` pod states** are Kubernetes-level views of Linux-level events (process crashes, OOM killer, scheduling) — debugging requires connecting both layers.
- For a Node.js/Docker developer moving toward Kubernetes, this module is the final conceptual bridge: "I understand containers" → "I understand how Kubernetes runs and manages containers across many Linux machines."

---

## 3. Theory

### 3.1 A Kubernetes Node IS a Linux Server

```mermaid
flowchart TB
    subgraph Node["Kubernetes Node (an EC2 instance / Linux server)"]
        OS["Linux OS<br/>(Ubuntu/Amazon Linux)"]
        Kubelet["kubelet<br/>(systemd service, Module 10)"]
        CRI["Container runtime<br/>(containerd)"]
        KubeProxy["kube-proxy<br/>(manages iptables/ipvs rules,<br/>Module 16's networking)"]
        subgraph Pod1["Pod A (namespaces + cgroups)"]
            C1["Container: app"]
            C2["Container: sidecar<br/>(shares NET namespace with app)"]
        end
        subgraph Pod2["Pod B"]
            C3["Container: app"]
        end
    end
    OS --> Kubelet
    OS --> CRI
    OS --> KubeProxy
    Kubelet -->|"creates/manages"| Pod1
    Kubelet -->|"creates/manages"| Pod2
    CRI -->|"runs containers via"| Pod1
    CRI -->|"runs containers via"| Pod2
```

Everything from Module 16 (namespaces, cgroups, OverlayFS) applies — `kubelet` is just the agent that tells `containerd` (or another CRI-compliant runtime) to create containers with specific namespace/cgroup configurations, based on the Pod spec.

### 3.2 Pod = Shared Network Namespace + Containers

```mermaid
flowchart LR
    subgraph Pod["Pod (one IP address: 10.244.1.5)"]
        Pause["pause container<br/>(holds the network<br/>+ IPC namespace)"]
        App["app container<br/>(joins pause's<br/>network namespace)"]
        Sidecar["sidecar container<br/>(joins pause's<br/>network namespace)"]
    end
    App -.->|"localhost:9090"| Sidecar
    Pod -->|"10.244.1.5:8080"| Outside["Other pods / Services"]
```

This directly extends Module 16's "containers in a pod share namespaces" discussion — the `pause` container is a minimal container whose ONLY job is to hold open the shared namespaces so the actual application containers can join them.

### 3.3 Resource Requests and Limits = cgroups

```mermaid
flowchart TD
    A["Pod spec YAML:<br/>resources:<br/>  requests:<br/>    memory: 256Mi<br/>    cpu: 250m<br/>  limits:<br/>    memory: 512Mi<br/>    cpu: 500m"] --> B["kubelet creates container<br/>via containerd"]
    B --> C["containerd configures cgroup:<br/>memory.max = 512Mi<br/>cpu.max = 0.5 (500m = 0.5 core)"]
    C --> D["Scheduler uses 'requests' to<br/>decide which NODE has capacity<br/>(bin-packing)"]
    C --> E["Kernel enforces 'limits' via<br/>cgroup - exceeding memory<br/>limit = OOMKilled (Module 16)"]
```

`250m` = 250 millicores = 0.25 of one CPU core. This is literally passed to the cgroup `cpu.max` setting.

---

## 4. Internal Working

### 4.1 Pod Lifecycle and Linux-Level Events

```mermaid
sequenceDiagram
    participant API as kube-apiserver
    participant Scheduler
    participant Kubelet
    participant CRI as containerd
    participant Kernel as Linux Kernel

    API->>Scheduler: New Pod (Pending)
    Scheduler->>Scheduler: Find node with sufficient<br/>resources (based on 'requests')
    Scheduler->>API: Bind Pod to Node X
    API->>Kubelet: Pod assigned to this node
    Kubelet->>CRI: Create pause container<br/>(new namespaces)
    Kubelet->>CRI: Create app container<br/>(joins pause's namespaces,<br/>cgroup limits applied)
    CRI->>Kernel: clone() with namespace flags,<br/>cgroup configuration (Module 16)
    Kernel-->>CRI: Process created
    CRI-->>Kubelet: Container running
    Kubelet->>API: Pod status: Running

    Note over Kernel: If container exceeds memory limit:<br/>Kernel OOM killer -> SIGKILL<br/>Kubelet detects exit -> Pod shows OOMKilled
    Note over Kernel: If container's process repeatedly exits:<br/>Kubelet applies backoff -> CrashLoopBackOff
```

### 4.2 `kubectl exec` and `kubectl logs` — What Actually Happens

```mermaid
flowchart LR
    A["kubectl exec -it pod -- /bin/sh"] --> B["kube-apiserver"]
    B --> C["kubelet on the node<br/>running the pod"]
    C --> D["containerd: equivalent of<br/>'docker exec' -<br/>nsenter into container's<br/>namespaces, run /bin/sh"]
    D --> E["Your terminal is now<br/>connected to a shell process<br/>INSIDE the container's<br/>PID/MNT/NET namespaces"]

    F["kubectl logs pod"] --> G["kubelet reads container's<br/>stdout/stderr logs<br/>(written to files on the node,<br/>e.g., /var/log/pods/...)"]
```

`kubectl exec` is conceptually `nsenter` (enter another process's namespaces) executed remotely via the Kubernetes API — connecting directly to Module 16's namespace concepts.

### 4.3 Pod Networking and CNI (extends Module 07/16)

```mermaid
flowchart TB
    subgraph Node1["Node 1"]
        Pod1["Pod A: 10.244.1.5"]
        CNI1["CNI plugin<br/>(creates veth pairs,<br/>routes - Module 16)"]
    end
    subgraph Node2["Node 2"]
        Pod2["Pod B: 10.244.2.8"]
        CNI2["CNI plugin"]
    end
    Pod1 <-->|"Direct pod-to-pod<br/>via overlay network<br/>or routed network<br/>(CNI-dependent)"| Pod2
    CNI1 -.-> Pod1
    CNI2 -.-> Pod2

    CoreDNS["CoreDNS<br/>(cluster DNS,<br/>Module 07)"]
    Pod1 -->|"my-service.namespace.svc.cluster.local"| CoreDNS
    CoreDNS -->|"resolves to Service ClusterIP"| Pod1
```

Each pod gets its OWN IP (unlike Docker's default bridge where containers share the host's network via NAT) — the CNI plugin (Calico, Flannel, AWS VPC CNI, etc.) sets up the routing/overlay network so pod IPs are routable across nodes.

---

## 5. Visual Diagrams

### 5.1 Pod Status Decision Tree

```mermaid
flowchart TD
    A["kubectl get pods shows..."] --> B{"Status?"}
    B -->|"Pending"| C["Scheduler can't place pod -<br/>insufficient node resources<br/>(check 'requests' vs node capacity)<br/>kubectl describe pod for events"]
    B -->|"ContainerCreating"| D["Image pull in progress,<br/>or volume mount issue -<br/>kubectl describe pod"]
    B -->|"CrashLoopBackOff"| E["Container starts then exits -<br/>kubectl logs --previous<br/>(Module 06 exit code analysis)"]
    B -->|"OOMKilled (in describe)"| F["cgroup memory limit exceeded -<br/>(Module 16) - increase limits.memory<br/>or fix app memory usage"]
    B -->|"Running but not Ready"| G["Readiness probe failing -<br/>check probe endpoint/config"]
```

### 5.2 securityContext Mapping to Module 13/16 Concepts

```mermaid
flowchart LR
    subgraph YAML["Pod securityContext (YAML)"]
        A["runAsNonRoot: true<br/>runAsUser: 1000"]
        B["readOnlyRootFilesystem: true"]
        C["capabilities:<br/>  drop: [ALL]<br/>  add: [NET_BIND_SERVICE]"]
        D["allowPrivilegeEscalation: false"]
        E["seccompProfile:<br/>  type: RuntimeDefault"]
    end
    subgraph Linux["Underlying Linux Mechanism"]
        A2["Process UID/GID<br/>(Module 04/05)"]
        B2["Mount namespace,<br/>read-only bind mount<br/>(Module 14/16)"]
        C2["Linux capabilities<br/>(Module 13/16)"]
        D2["no_new_privs flag<br/>(prevents setuid escalation)"]
        E2["seccomp syscall filter<br/>(Module 13)"]
    end
    A --> A2
    B --> B2
    C --> C2
    D --> D2
    E --> E2
```

---

## 6. Detailed Explanations

### 6.1 Pod Spec with Resource Limits and Security Context

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nodeapi
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    fsGroup: 1000
  containers:
  - name: api
    image: myregistry/nodeapi:1.4.0
    ports:
    - containerPort: 3000
    resources:
      requests:
        memory: "256Mi"
        cpu: "250m"
      limits:
        memory: "512Mi"
        cpu: "500m"
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop: ["ALL"]
    volumeMounts:
    - name: tmp
      mountPath: /tmp
    livenessProbe:
      httpGet:
        path: /health
        port: 3000
      initialDelaySeconds: 10
      periodSeconds: 10
    readinessProbe:
      httpGet:
        path: /ready
        port: 3000
      initialDelaySeconds: 5
      periodSeconds: 5
  volumes:
  - name: tmp
    emptyDir: {}
```

### 6.2 Debugging Pods with Linux-Level Tools

```bash
# Standard Kubernetes debugging
kubectl get pods
kubectl describe pod nodeapi
kubectl logs nodeapi
kubectl logs nodeapi --previous   # logs from PREVIOUS crashed instance

# Exec into the pod (Module 16's nsenter equivalent)
kubectl exec -it nodeapi -- /bin/sh

# Inside the pod, Linux fundamentals still apply:
ps aux           # Module 06
free -h          # Module 11
df -h            # Module 14
ss -tlnp         # Module 07

# From the NODE itself (if you have node access via SSH - Module 12):
# Find which container corresponds to the pod
crictl ps | grep nodeapi
crictl inspect <container-id> | grep -i pid

# View the container's cgroup limits directly
cat /sys/fs/cgroup/memory/.../memory.max   # path varies by cgroup driver

# View the pod's network namespace
crictl inspect <container-id> | grep -i netns
sudo nsenter --net=<netns-path> ip addr
```

### 6.3 Resource Requests/Limits and the Scheduler

```bash
# View node capacity and allocation
kubectl describe node <node-name> | grep -A5 "Allocated resources"

# View resource usage (requires metrics-server)
kubectl top nodes
kubectl top pods

# Pod stuck in Pending - check events
kubectl describe pod <pod-name> | grep -A10 Events
# "0/3 nodes are available: 3 Insufficient memory" -> requests too high
# for available node capacity
```

---

## 7. Command Syntax

```bash
kubectl get pods [-o wide]
kubectl describe pod POD
kubectl logs POD [--previous] [-c CONTAINER]
kubectl exec [-it] POD [-c CONTAINER] -- COMMAND
kubectl top nodes/pods
crictl ps / crictl inspect CONTAINER
```

---

## 8. Command Breakdown

### `kubectl describe pod`

| What it does | Shows detailed pod configuration, status, and recent EVENTS |
|---|---|
| **Syntax** | `kubectl describe pod POD_NAME [-n NAMESPACE]` |
| **Examples** | `kubectl describe pod nodeapi-7d8f9c-xk2p9` |
| **Production use case** | The FIRST command for any pod issue — the "Events" section at the bottom shows scheduling failures, image pull errors, probe failures, OOM kills, in chronological order |
| **Troubleshooting** | `Pending` pods → check Events for "Insufficient cpu/memory" (resource requests too high for available nodes) or "node(s) had taint... that the pod didn't tolerate" |

### `kubectl logs`

| What it does | Retrieves stdout/stderr logs from a container in a pod |
|---|---|
| **Syntax** | `kubectl logs POD [-c CONTAINER] [--previous] [-f] [--since=1h]` |
| **Options** | `--previous` (logs from the PREVIOUS instance of a crashed/restarted container — essential for `CrashLoopBackOff`); `-f` (follow/stream); `-c` (specify container in multi-container pod) |
| **Examples** | `kubectl logs nodeapi --previous` (see why it crashed last time); `kubectl logs nodeapi -f --since=5m` |
| **Production use case** | Debugging `CrashLoopBackOff` — current logs may be empty/minimal if the container just restarted; `--previous` shows the crash that triggered the restart |

### `kubectl exec`

| What it does | Runs a command inside a running container (equivalent to `docker exec`/`nsenter`) |
|---|---|
| **Syntax** | `kubectl exec [-it] POD [-c CONTAINER] -- COMMAND` |
| **Examples** | `kubectl exec -it nodeapi -- /bin/sh`; `kubectl exec nodeapi -- ps aux`; `kubectl exec nodeapi -- env` |
| **Production use case** | Live debugging — checking environment variables, network connectivity (`curl`, `nslookup` from Module 07), process state (Module 06) from inside the container's namespaces |
| **Troubleshooting** | "OCI runtime exec failed: no such file or directory" — the container image doesn't have `/bin/sh` (e.g., minimal `distroless` images) — use `kubectl debug` with an ephemeral container instead |

### `kubectl top`

| What it does | Shows current CPU/memory usage for nodes or pods (requires `metrics-server`) |
|---|---|
| **Syntax** | `kubectl top nodes`; `kubectl top pods [-n NAMESPACE]` |
| **Examples** | `kubectl top pods --sort-by=memory` |
| **Production use case** | Comparing actual usage against configured `requests`/`limits` to right-size resource configurations — directly analogous to Module 11's `free`/`vmstat` but per-pod |

### `crictl`

| What it does | CLI for interacting with CRI-compatible container runtimes (containerd) directly on a node — like `docker` but for Kubernetes nodes |
|---|---|
| **Syntax** | `crictl ps`, `crictl inspect CONTAINER`, `crictl logs CONTAINER` |
| **Production use case** | When `kubectl` access to the API server isn't available but you have SSH access to a node (Module 12) — direct node-level container debugging |

---

## 9. Real-World Examples

```bash
# Investigating a CrashLoopBackOff
kubectl get pods
# nodeapi-7d8f9c-xk2p9   0/1   CrashLoopBackOff   5   3m

kubectl describe pod nodeapi-7d8f9c-xk2p9
# Events show: "Back-off restarting failed container"
# Look at "Last State: Terminated, Reason: Error, Exit Code: 1"

kubectl logs nodeapi-7d8f9c-xk2p9 --previous
# Shows the application's error output from the crash -
# e.g., "Error: Cannot connect to MongoDB at mongo:27017"

# This is a Module 07 DNS/connectivity issue at the K8s level:
kubectl run debug --rm -it --image=busybox -- sh
# Inside: nslookup mongo.default.svc.cluster.local
#         nc -zv mongo 27017

# Investigating a Pending pod
kubectl describe pod bigapp-xyz
# Events: "0/3 nodes are available: 3 Insufficient memory"

kubectl describe nodes | grep -A5 "Allocated resources"
# Shows each node's memory is already heavily allocated by 'requests'

# Fix: reduce the pod's memory request, or scale the cluster (add nodes)
```

---

## 10. Production Use Cases

1. **Right-sizing resource requests/limits**: using `kubectl top pods` over time (or Prometheus historical data) to set accurate `requests`/`limits` — under-provisioning causes `Pending`/scheduling issues, over-provisioning wastes cluster capacity.
2. **Debugging crash loops**: `kubectl logs --previous` + understanding exit codes (Module 06) to diagnose application crashes vs OOM kills vs liveness probe failures.
3. **Pod Security Standards**: cluster-wide enforcement of `securityContext` requirements (non-root, read-only filesystem, dropped capabilities) — extending Module 13's host security to every workload.
4. **Sidecar patterns**: logging agents, service mesh proxies (Envoy/Istio) sharing a pod's network namespace — built on the namespace-sharing concept from Module 16.
5. **Node troubleshooting via SSH**: when `kubectl` can't reach a node (NotReady status), SSH into the node (Module 12) and use `systemctl status kubelet`, `journalctl -u kubelet` (Module 10/11), and `crictl` for direct investigation.

---

## 11. Common Mistakes

1. **Not setting resource requests/limits at all** — pods can consume unlimited resources, causing node-level resource exhaustion affecting ALL pods on that node (the "noisy neighbor" problem).
2. **Setting `limits` without `requests`** (or vice versa) — Kubernetes treats missing `requests` as equal to `limits` for scheduling purposes, which can lead to unexpected scheduling behavior.
3. **Confusing `OOMKilled` (cgroup memory limit, Module 16) with application crashes** — `kubectl describe pod` distinguishes these in the "Last State" section; treating an OOM kill as an application bug (vs a resource sizing issue) wastes debugging time.
4. **Forgetting `--previous` when debugging `CrashLoopBackOff`** — current logs may be from a fresh (not-yet-crashed) instance.
5. **Using `latest` image tags** — Kubernetes may not pull a new "latest" image if it already has a cached layer with that tag, leading to "I deployed but nothing changed" confusion.
6. **Not understanding that `kubectl exec` debugging tools (`curl`, `ps`, `nslookup`) require those binaries to EXIST in the container image** — minimal/distroless images lack them, requiring ephemeral debug containers (`kubectl debug`).

---

## 12. Best Practices

- Always set both `requests` and `limits` for CPU and memory, based on observed usage.
- Implement liveness AND readiness probes with appropriate `initialDelaySeconds` (avoid premature restarts during slow startup).
- Use `kubectl describe pod` Events section as the first debugging step — it surfaces scheduling, image pull, and probe issues before you even look at logs.
- Apply `securityContext` settings (non-root, read-only filesystem, dropped capabilities) as defaults across all workloads (extends Module 13/16).
- Use `kubectl logs --previous` for crash debugging.
- For nodes, maintain SSH access (Module 12) as a fallback debugging path when the API server/kubelet itself is the issue.
- Label and organize resources clearly; use namespaces to separate environments (dev/staging/production).

---

## 13. Security Considerations

- **Pod Security Standards (Restricted profile)**: enforces `runAsNonRoot`, dropped capabilities, no privilege escalation, seccomp — cluster-wide policy extending Module 13.
- **Network Policies**: Kubernetes-native firewall rules between pods (which pods can talk to which) — the cluster-level analog of `iptables`/`ufw` (Module 13) applied per-pod via the CNI plugin.
- **RBAC**: controls which users/service accounts can perform which `kubectl` operations — analogous to sudo scoping (Module 05) but for the Kubernetes API.
- **Secrets**: base64-encoded (NOT encrypted by default at rest unless configured) — should be combined with encryption at rest and/or external secret managers (AWS Secrets Manager, Module 18).
- **Image provenance**: only run images from trusted registries; scan for vulnerabilities (Module 16/19).
- **Node-level access**: SSH access to nodes (Module 12) should be tightly restricted — a compromised node can potentially access secrets/service account tokens for pods scheduled on it.

---

## 14. Hands-on Labs

> **Note**: These labs assume access to a Kubernetes cluster (minikube, kind, or a cloud-managed cluster). If unavailable, read through and understand the commands/expected behavior conceptually.

### Lab 1 (Beginner): Pod Resource Limits and `kubectl describe`

**Objective:** Deploy a pod with resource limits and inspect them via `kubectl` and from inside the container.

**Steps:**
```bash
cat > pod.yaml << 'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: resource-test
spec:
  containers:
  - name: app
    image: node:18-alpine
    command: ["node", "-e", "setInterval(()=>console.log('alive'), 5000)"]
    resources:
      requests:
        memory: "64Mi"
        cpu: "100m"
      limits:
        memory: "128Mi"
        cpu: "200m"
EOF

kubectl apply -f pod.yaml
kubectl get pods
kubectl describe pod resource-test | grep -A6 Limits

# Verify cgroup limits from inside the container
kubectl exec resource-test -- cat /sys/fs/cgroup/memory.max 2>/dev/null || \
kubectl exec resource-test -- cat /sys/fs/cgroup/memory/memory.limit_in_bytes
# Should show 134217728 (128Mi in bytes)

kubectl delete -f pod.yaml
```

**Expected Output:** `kubectl describe pod` shows the configured Limits/Requests; the cgroup file inside the container shows the byte-equivalent of `128Mi` (134217728), confirming the YAML directly configures a Linux cgroup (Module 16).

---

### Lab 2 (Intermediate): Debugging `CrashLoopBackOff`

**Objective:** Deploy a deliberately crashing pod and debug it using `kubectl describe` and `--previous` logs.

**Steps:**
```bash
cat > crash-pod.yaml << 'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: crash-test
spec:
  containers:
  - name: app
    image: node:18-alpine
    command: ["node", "-e", "console.error('Fatal: cannot connect to database'); process.exit(1)"]
EOF

kubectl apply -f crash-pod.yaml

# Wait and observe
sleep 30
kubectl get pods
# crash-test   0/1   CrashLoopBackOff   3   30s

kubectl describe pod crash-test | grep -A15 Events
# Shows repeated "Back-off restarting failed container"

kubectl logs crash-test --previous
# "Fatal: cannot connect to database"

kubectl logs crash-test
# May error: "previous terminated container ... not found" if too much
# time has passed, or show the same error from the latest attempt

kubectl delete -f crash-pod.yaml
```

**Expected Output:** `kubectl describe` shows increasing restart count and `CrashLoopBackOff` status with exponential backoff timing in Events. `kubectl logs --previous` reveals the application-level error message that caused the crash.

---

### Lab 3 (Advanced): Pod-to-Pod Networking and DNS (extends Module 07)

**Objective:** Deploy two pods and a Service, verify pod-to-pod communication via cluster DNS.

**Steps:**
```bash
# Deploy a simple "backend" pod and service
kubectl run backend --image=node:18-alpine --port=3000 \
  --command -- node -e "
    require('http').createServer((req,res)=>res.end('Hello from backend')).listen(3000)
  "
kubectl expose pod backend --port=3000 --target-port=3000

# Deploy a "frontend" pod to test connectivity
kubectl run frontend --image=node:18-alpine --command -- sleep 3600

# From frontend, resolve and connect to backend via cluster DNS
kubectl exec frontend -- node -e "
  require('dns').resolve4('backend.default.svc.cluster.local', (err, addrs) => console.log(err || addrs))
"

kubectl exec frontend -- wget -qO- backend:3000
# Should print: Hello from backend

# Inspect the Service's ClusterIP and compare to DNS resolution
kubectl get svc backend -o wide

# Cleanup
kubectl delete pod backend frontend
kubectl delete svc backend
```

**Expected Output:** DNS resolution returns the Service's ClusterIP; `wget` to `backend:3000` (short DNS name, resolved via the pod's `/etc/resolv.conf` search domains — Module 07) succeeds, returning "Hello from backend" — demonstrating CoreDNS-based service discovery.

**Troubleshooting:** If DNS resolution fails, check `kubectl exec frontend -- cat /etc/resolv.conf` (should point to `kube-dns`/CoreDNS service IP) and `kubectl get pods -n kube-system | grep coredns` (ensure CoreDNS pods are running).

---

## 15. Mini Assignments

1. Explain how a Kubernetes `resources.limits.memory: "256Mi"` setting translates to a Linux-level mechanism, referencing Module 16.
2. A pod shows `Status: Pending` with event "0/5 nodes are available: 5 Insufficient cpu". Explain what this means and two possible remediations.
3. Write a pod spec snippet implementing the security best practices from Module 13/16 (non-root, read-only root filesystem, dropped capabilities) for a Node.js app.
4. Research: what is an "ephemeral container" (`kubectl debug`) and why is it needed for debugging distroless container images?

---

## 16. Quiz Questions

1. **How does a Kubernetes `resources.limits.memory` setting relate to what you learned about cgroups in Module 16?**
   <details><summary>Answer</summary>`resources.limits.memory` is translated by the kubelet/container runtime directly into a cgroup memory limit (`memory.max` in cgroup v2) for the container's process. If the container exceeds this limit, the kernel's OOM killer terminates it — exactly the same mechanism as `docker run --memory`, just configured via Kubernetes YAML instead of a docker CLI flag.</details>

2. **What does it mean for containers within the same Pod to "share the network namespace," and what Linux concept from Module 16 does this directly use?**
   <details><summary>Answer</summary>It means all containers in the pod have the SAME network namespace — same IP address, same network interfaces, and can communicate with each other via `localhost` on different ports. This directly uses Linux network namespaces (Module 16): instead of each container getting its own isolated network namespace, Kubernetes has them all join a SHARED network namespace (held open by a minimal "pause" container), the same way Module 16 described namespace sharing as an advanced/optional configuration.</details>

3. **When debugging a `CrashLoopBackOff` pod, why might `kubectl logs` show nothing useful while `kubectl logs --previous` shows the actual error?**
   <details><summary>Answer</summary>`CrashLoopBackOff` means the container repeatedly crashes and is restarted by Kubernetes. `kubectl logs` (without `--previous`) shows logs from the CURRENT (most recently started) container instance, which may have JUST started and not yet hit the error, or may have produced minimal output before crashing again. `kubectl logs --previous` shows logs from the PREVIOUS instance — the one that actually crashed — which typically contains the error message/stack trace that caused the crash.</details>

4. **A pod's `Status` shows `Pending` with the event "Insufficient memory." What does this mean, and is it a problem with the POD's actual memory usage?**
   <details><summary>Answer</summary>It means the SCHEDULER could not find a node with enough UNALLOCATED memory (based on the sum of `requests.memory` from all pods already scheduled on each node) to satisfy this pod's `requests.memory`. It is NOT about the pod's actual/current memory USAGE (the pod hasn't even started running yet) — it's purely a scheduling/capacity problem. Remediation: reduce the pod's memory request (if it was set too high), or add more node capacity to the cluster.</details>

5. **Why do "distroless" or minimal container images sometimes make `kubectl exec -it pod -- /bin/sh` fail, and what's the alternative for debugging them?**
   <details><summary>Answer</summary>Distroless/minimal images intentionally exclude shells, package managers, and debugging utilities to reduce attack surface and image size (Module 16's image minimization principles, Module 13's security principles) — there's no `/bin/sh` binary to execute. The alternative is `kubectl debug` with an EPHEMERAL CONTAINER — Kubernetes attaches a separate, full-featured debug container (e.g., based on `busybox` or `ubuntu`) to the running pod, sharing its namespaces (process namespace if `shareProcessNamespace` is enabled), allowing you to inspect the target container's processes/filesystem/network without needing a shell IN the target container itself.</details>

---

## 17. Interview Questions

1. **Q: Explain, end-to-end, what happens when you run `kubectl apply -f pod.yaml` for a pod with resource requests/limits and a securityContext, in terms of the underlying Linux mechanisms.**
   **A:** `kubectl apply` sends the pod spec to the `kube-apiserver`, which persists it (etcd) with status `Pending`. The `scheduler` watches for unscheduled pods, evaluates the `resources.requests` against each node's available (allocatable minus already-requested) capacity, and picks a node — this is purely an accounting decision, no Linux-level action yet. The `kubelet` on that node sees the pod assignment and instructs the container runtime (`containerd`, via the CRI) to create the pod's containers. `containerd`/`runc` then performs the ACTUAL Linux operations (Module 16): creates new namespaces (PID, NET via a shared pause container, MNT, IPC, UTS) using `clone()`/`unshare()` syscalls, sets up a cgroup with `memory.max`/`cpu.max` derived from `resources.limits`, configures the container's root filesystem via OverlayFS from the image layers, applies the `securityContext` (sets the process UID/GID for `runAsUser`, drops capabilities via `prctl`/capability sets, applies a seccomp filter, mounts the root filesystem read-only if specified), and finally executes the container's entrypoint process. The kubelet reports status back to the API server, which `kubectl get pods` then reflects as `Running`.

2. **Q: A pod is stuck in `CrashLoopBackOff` with exit code 137 and `OOMKilled: true` in `kubectl describe`. How is this different from exit code 1, and how would you remediate?**
   **A:** Exit code 137 (128+9, SIGKILL) with `OOMKilled: true` means the kernel's OOM killer terminated the container's process because it exceeded the cgroup memory limit (`resources.limits.memory`) — this is a RESOURCE/INFRASTRUCTURE-level termination, not the application choosing to exit. Exit code 1 typically means the APPLICATION itself called `process.exit(1)` or threw an uncaught exception — an APPLICATION-level failure. Remediation for OOMKilled differs: either (a) the limit is too low for legitimate memory needs — increase `resources.limits.memory` based on observed `kubectl top pod` usage trends, or (b) the application has a memory leak (Module 11/15) — the limit is "correct" but the app's memory grows unboundedly until killed, requiring an application-code fix (and the OOM kill is just a SYMPTOM, recurring at increasing intervals as the leak progresses). Checking `kubectl top pod` over time and `kubectl logs --previous` for any application warnings before the kill helps distinguish these.

3. **Q: How would you debug "Pod A can't connect to Pod B" in a Kubernetes cluster, connecting this to your Module 07 networking knowledge?**
   **A:** Apply the same layered diagnostic approach from Module 07 (DNS → connectivity → port → application), adapted for Kubernetes: (1) DNS — from Pod A, `nslookup`/`getent hosts` the Service name for Pod B (e.g., `backend.default.svc.cluster.local`) — does it resolve to a ClusterIP? If not, check CoreDNS pods (`kubectl get pods -n kube-system -l k8s-app=kube-dns`) and Pod A's `/etc/resolv.conf`. (2) Connectivity/Port — from Pod A, `nc -zv <service-or-pod-ip> <port>` or `wget`/`curl` — does the connection succeed? If DNS resolves but connection fails, check: is Pod B actually `Running` and `Ready` (readiness probe passing — an unready pod is removed from the Service's endpoints)? `kubectl get endpoints backend` shows which pod IPs are currently backing the service. (3) Network Policies — if endpoints look correct but connections are refused/timeout, check for `NetworkPolicy` resources that might be blocking traffic between these pods/namespaces (the Kubernetes-native firewall, Module 13's iptables concepts applied per-pod). (4) Application — finally, check Pod B's logs for application-level errors (is it actually listening on the expected port — `kubectl exec podB -- ss -tlnp`, Module 07).

4. **Q: Your team wants to enforce that no pod in the cluster runs as root or with unrestricted Linux capabilities. How would you implement this, and what's the underlying mechanism?**
   **A:** Implement Pod Security Standards (or the older PodSecurityPolicy, or an admission controller like OPA/Gatekeeper or Kyverno) at the namespace or cluster level, enforcing the "Restricted" profile — which requires `securityContext.runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and a seccomp profile, rejecting any pod spec that doesn't meet these. Underlying mechanism (Module 13/16): when the kubelet creates the container via `containerd`/`runc`, these `securityContext` fields translate directly to: `runAsUser`/`runAsNonRoot` set the process's UID/GID at container start (rejecting if the image's default user is UID 0 and `runAsNonRoot: true`); `capabilities.drop: ["ALL"]` removes all Linux capabilities from the container process's capability set via `prctl`/`capset` syscalls (so even though the process might have UID 0 in some edge cases, it has none of root's special privileges); `allowPrivilegeEscalation: false` sets the `no_new_privs` flag, preventing the process (or its children) from gaining additional privileges via setuid binaries. The admission controller acts as a GATEKEEPER — pod specs that don't declare these settings are rejected BEFORE they're ever scheduled, ensuring the Linux-level enforcement is consistently applied.

5. **Q: Explain the relationship between a Kubernetes Service, kube-proxy, and the underlying iptables/IPVS rules — connecting to Module 07/16's networking content.**
   **A:** A Kubernetes Service provides a stable virtual IP (ClusterIP) and DNS name for a set of pods (selected via labels), even as the actual pod IPs change (pods are recreated, rescheduled). `kube-proxy`, running on EVERY node (as a DaemonSet), watches the API server for Service and Endpoint changes and programs the node's `iptables` (or IPVS, for better performance at scale) rules accordingly — similar to how `docker run -p` creates iptables DNAT rules (Module 16), but at cluster scale and dynamically updated. When a pod sends a packet to a Service's ClusterIP, the node's iptables rules (programmed by kube-proxy) perform DNAT, rewriting the destination to one of the actual pod IPs backing that service (selected via the rule's probabilistic load-balancing across multiple DNAT targets, one per healthy endpoint). This is why `kubectl get endpoints <service>` is a key debugging step — if it's empty, kube-proxy has no targets to load-balance to, and connections to the Service IP will fail/timeout, even if DNS resolution and the Service object itself look correct.

---

## 18. Advanced Topics

- **CNI plugins in depth**: Calico (BGP-based routing), AWS VPC CNI (pods get real VPC IPs), Cilium (eBPF-based networking and policy).
- **eBPF**: modern kernel technology used by Cilium for high-performance networking/observability, bypassing traditional iptables.
- **Pod Security Admission and OPA/Gatekeeper/Kyverno**: policy enforcement for security standards.
- **StatefulSets and persistent storage**: how stateful workloads (databases) use PVCs with stable network identities (extends Module 14).
- **Vertical/Horizontal Pod Autoscaling**: how `kubectl top`/metrics-server data drives automatic scaling decisions.
- **`containerd`/CRI internals**: how kubelet communicates with the container runtime via the Container Runtime Interface (gRPC).

---

## 19. Summary

- A Kubernetes node is a Linux server running `kubelet`, a container runtime (`containerd`), and `kube-proxy` — all the Module 16 concepts (namespaces, cgroups, OverlayFS) apply at the container level.
- Pods share a network namespace across their containers (via a "pause" container) — direct extension of Module 16's namespace-sharing.
- `resources.requests`/`limits` ARE cgroup configurations; `securityContext` settings ARE Linux capabilities/seccomp/UID configurations (Module 13/16).
- Debugging Kubernetes issues (`CrashLoopBackOff`, `OOMKilled`, `Pending`, networking) requires connecting Kubernetes-level symptoms to Linux-level causes (exit codes, OOM killer, iptables/DNS, Module 06/07/11).
- `kubectl exec`/`logs`/`describe`/`top` are the Kubernetes-native equivalents of `nsenter`/`docker exec`, `docker logs`, `docker inspect`, and `free`/`ps` — applied across a cluster.

**Connects To:**
- **AWS** → EKS nodes are EC2 instances; AWS VPC CNI gives pods real VPC IPs (Module 18).
- **CI/CD** → `kubectl apply`/`kubectl rollout` as deployment steps, image building/pushing to registries consumed by clusters (Module 19).
- **Production Ops** → cluster capacity planning, autoscaling, incident response for `CrashLoopBackOff`/`OOMKilled`/`Pending` pods (Module 20).

**Previous module:** [Module 16 — Linux for Docker](../module-16-linux-for-docker/README.md) | **Next module:** [Module 18 — Linux for AWS](../module-18-linux-for-aws/README.md)
