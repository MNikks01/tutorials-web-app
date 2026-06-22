# Interview Questions: Kubernetes + Linux

---

**1. A Kubernetes node is described as "a Linux server." What Linux-level processes/components are actually running on it to make it function as a node?**

> A Kubernetes WORKER node runs (Module 17): **kubelet** — a Linux process (typically run as a systemd service) that communicates with the API server, manages the lifecycle of Pods scheduled to this node, and translates Pod specs into container runtime calls. **Container runtime** (containerd, or CRI-O) — manages actual container lifecycle (pulling images, creating/starting/stopping containers) using the SAME underlying Linux mechanisms as Docker (namespaces, cgroups, OverlayFS) — `containerd` itself often uses `runc` to create containers per the OCI runtime spec. **kube-proxy** — manages `iptables` (or IPVS) rules on the node implementing Kubernetes Services' virtual IPs and load balancing across Pod endpoints. **CNI plugin** — configures Pod networking (virtual interfaces, routes) when Pods are created. All of these are ordinary Linux processes you can find with `ps aux`, inspect with `systemctl status kubelet`, and whose logs you can view with `journalctl -u kubelet` (Module 10/11) — there's no Kubernetes-specific "magic" at the OS level beyond what Docker already uses.

---

**2. Explain how `resources.requests` and `resources.limits` in a Pod spec map to Linux cgroups.**

> `resources.requests.cpu`/`resources.requests.memory` inform the SCHEDULER's decisions (which node has enough "room") and, for memory, also influence the OOM killer's PRIORITY (`oom_score_adj` — Pods using more memory than their request are killed FIRST under node memory pressure). `resources.limits.memory` is enforced via the cgroup's `memory.limit_in_bytes` (cgroup v1) or `memory.max` (cgroup v2) — if the container's processes try to use more memory than this limit, the kernel's OOM killer terminates a process WITHIN that cgroup (resulting in the Pod's container restarting with exit code 137/OOMKilled, Module 11/16). `resources.limits.cpu` is enforced via the cgroup's CPU quota/period (`cpu.cfs_quota_us`/`cpu.cfs_period_us`) — e.g., a limit of `500m` (0.5 CPU) translates to a quota that allows the container's processes to use 50% of one CPU core's time per period, with the kernel THROTTLING (not killing) the process if it exceeds this — visible as increased latency rather than a crash. You can verify these mappings directly: `cat /sys/fs/cgroup/.../memory.max` from the node, for the cgroup corresponding to a specific Pod's container. (Module 16, Module 17)

---

**3. A Pod is stuck in `CrashLoopBackOff`. Walk through your debugging process.**

> ```bash
> kubectl get pod <pod-name>          # confirm status and restart count
> kubectl describe pod <pod-name>     # check Events section for scheduling/pulling issues
> kubectl logs <pod-name>             # logs from the CURRENT (crashed) attempt
> kubectl logs <pod-name> --previous  # logs from the PREVIOUS attempt - often more useful,
>                                       # since the current attempt may have just started
> ```
> `CrashLoopBackOff` means the container starts, EXITS (crashes), and Kubernetes is waiting an exponentially increasing backoff period before retrying. Common causes (Module 17): **application error on startup** — visible in `--previous` logs (e.g., can't connect to a database, missing required environment variable causing the app to `process.exit(1)`); **OOMKilled** — check `kubectl describe pod` for `Last State: Terminated, Reason: OOMKilled` — the app needs more memory or has a startup memory spike exceeding `resources.limits.memory`; **failing readiness/liveness probe causing restarts** — check the probe configuration against what the app ACTUALLY exposes (wrong path/port is a common misconfiguration); **missing ConfigMap/Secret** — `kubectl describe pod` shows an Events error like "configmap not found" if the Pod references a ConfigMap/Secret that doesn't exist in that namespace.

---

**4. Two Pods in the same namespace can't communicate — Pod A can't reach Pod B's service. Describe your troubleshooting steps from the network layer down.**

> Working from the application layer DOWN to the network layer (Module 17): (1) Verify the Service exists and has endpoints: `kubectl get svc pod-b-service` and `kubectl get endpoints pod-b-service` — if endpoints is EMPTY, the Service's label SELECTOR doesn't match Pod B's labels (`kubectl get pod pod-b --show-labels` vs `kubectl describe svc pod-b-service` selector). (2) Test DNS resolution from Pod A: `kubectl exec pod-a -- nslookup pod-b-service` — if DNS fails, CoreDNS may be down (`kubectl get pods -n kube-system -l k8s-app=kube-dns`) or there's a DNS policy issue in Pod A's spec. (3) Test direct connectivity to Pod B's IP (bypassing the Service) to isolate Service vs Pod-level issues: `kubectl exec pod-a -- curl http://<pod-b-ip>:<port>` — if THIS works but the Service doesn't, the issue is in kube-proxy's iptables rules or the Service definition (wrong `targetPort`?). (4) Check for NetworkPolicies that might be blocking traffic: `kubectl get networkpolicy -n <namespace>` — a NetworkPolicy selecting Pod B might only allow ingress from specific labeled Pods, and Pod A might not match. (5) If using a CNI with its own networking (Calico, Cilium), check the CNI's own diagnostic tools for dropped packets. (6) As a last resort, `kubectl exec` into a debug pod with networking tools (`nicolaka/netshoot` image) for `tcpdump`/`traceroute`-level debugging.

---

**5. Explain how `securityContext` settings in a Pod spec map to underlying Linux security mechanisms.**

> (Module 13, Module 17) — `runAsNonRoot: true` / `runAsUser: 1000` correspond to running the container's process as a specific UID rather than UID 0 (root) — enforced the same way `USER` in a Dockerfile or `--user` in `docker run` works (Module 16), via the container runtime setting the process's UID before exec'ing the container's command. `readOnlyRootFilesystem: true` mounts the container's root filesystem (the OverlayFS merged view) as READ-ONLY — any `write()` syscall to paths outside explicitly-mounted writable volumes fails with `EROFS`, limiting an attacker's ability to modify the container's filesystem even if they gain code execution. `capabilities.drop: ["ALL"]` / `capabilities.add: [...]` directly map to Linux CAPABILITIES (Module 13) — dropping all and adding back only what's needed (e.g., `NET_BIND_SERVICE`) follows least-privilege. `seccompProfile: {type: RuntimeDefault}` applies a SECCOMP filter restricting which SYSCALLS the container's processes can make — blocking dangerous/unnecessary syscalls (e.g., `ptrace`, kernel module loading) even if the process has the capability that would otherwise allow them. `allowPrivilegeEscalation: false` prevents a process from gaining MORE privileges than its parent (blocks setuid binaries from elevating privileges within the container) — corresponds to the `no_new_privs` process attribute set via `prctl()`.

---

**6. What's the difference between a Liveness Probe and a Readiness Probe, and what happens (at the Linux/process level) when each fails?**

> A LIVENESS probe answers "is this container ALIVE/healthy, or should it be RESTARTED?" — if it fails repeatedly (per `failureThreshold`), kubelet sends `SIGTERM` to the container's PID 1 (then `SIGKILL` after `terminationGracePeriodSeconds` if it hasn't exited), and the container is RESTARTED (Module 06/15's signal handling is directly relevant — the application should handle `SIGTERM` gracefully). A READINESS probe answers "is this container READY TO RECEIVE TRAFFIC?" — if it fails, the Pod is REMOVED from the Service's endpoints (kube-proxy updates iptables rules to stop routing traffic to this Pod) but the CONTAINER ITSELF IS NOT RESTARTED — useful for situations where a Pod is temporarily unable to serve traffic (e.g., warming a cache, temporarily overloaded, or during a graceful shutdown sequence where you want to stop receiving NEW traffic while finishing EXISTING requests) but doesn't need a full restart. Misconfiguring a LIVENESS probe with too-aggressive thresholds against a slow-starting application is a common cause of CrashLoopBackOff — the app gets killed and restarted repeatedly before it finishes initializing.

---

**7. How would you debug high CPU usage for a specific Pod, drilling down to which Linux process/thread is responsible?**

> ```bash
> kubectl top pod <pod-name> --containers   # identify which container in a multi-container pod
>
> # Get the node the pod is running on
> kubectl get pod <pod-name> -o wide
>
> # SSH to that node (or use kubectl debug node)
> ssh <node>
>
> # Find the container's processes - crictl is the CRI equivalent of docker CLI (Module 17)
> sudo crictl ps | grep <pod-name>
> sudo crictl inspect <container-id> | grep -i pid
>
> # Now use standard Linux tools (Module 04/06) on that PID
> top -p <pid> -H    # -H shows individual THREADS
> # or
> kubectl exec <pod-name> -c <container> -- top
> ```
> Once you've identified the high-CPU thread/process, the investigation continues with standard Linux profiling — for Node.js, this might mean using `node --prof` or attaching a profiler, or for a compiled binary, tools like `perf`. The Kubernetes layer just helps you LOCATE which node and container — the actual debugging uses the SAME Linux tools as any other process investigation. (Module 04, Module 17)

---

**8. Explain what happens, step by step at both the Kubernetes and Linux level, when you run `kubectl apply -f deployment.yaml` for a new Deployment.**

> (Module 17 synthesis) (1) `kubectl` sends the Deployment manifest to the API server, which validates and STORES it in etcd. (2) The Deployment CONTROLLER notices the new Deployment and creates a ReplicaSet, which in turn creates Pod objects (still just API objects in etcd at this point — nothing running yet). (3) The SCHEDULER watches for unscheduled Pods, evaluates each against node resources (`resources.requests` vs available node capacity) and constraints (node selectors, taints/tolerations), and assigns (`binds`) each Pod to a specific node. (4) The KUBELET on that node notices a new Pod assigned to it, and begins the actual Linux-level work: it instructs the CONTAINER RUNTIME (containerd) to pull the specified image (if not cached) — this is a `docker pull`-equivalent operation, downloading and extracting OverlayFS layers (Module 16). (5) containerd creates the "pause" container first (establishing the Pod's shared network namespace), then creates the application container(s) via `runc`, setting up namespaces (PID, NET, MNT, etc.), cgroups (per `resources.limits`), and the OverlayFS root filesystem, then `exec`s the container's entrypoint process. (6) The CNI plugin configures the Pod's network interface and IP address. (7) kubelet begins running configured probes (readiness/liveness) against the new container. (8) Once the readiness probe passes, kube-proxy updates `iptables`/IPVS rules so the Service's virtual IP routes traffic to this new Pod's IP. At every step from (4) onward, this is fundamentally the SAME Linux process creation, namespace/cgroup setup, and OverlayFS extraction that `docker run` performs — Kubernetes orchestrates WHEN and WHERE, but the underlying mechanism is standard Linux container technology.
