# Cheatsheet: Kubernetes on Linux

## Cluster & Context (Module 17)

```bash
kubectl cluster-info              # cluster endpoint info
kubectl config get-contexts         # list available contexts
kubectl config use-context NAME       # switch context
kubectl config current-context          # show current context
kubectl get nodes                         # list nodes
kubectl describe node NODE                  # node details (capacity, allocations, conditions)
```

## Pods & Workloads (Module 17)

```bash
kubectl get pods                       # list pods in current namespace
kubectl get pods -A                      # list pods in all namespaces
kubectl get pods -o wide                   # include node, IP
kubectl get pods -w                          # watch for changes

kubectl describe pod POD               # full details (events, container statuses)
kubectl logs POD                         # logs from a pod
kubectl logs POD -c CONTAINER              # logs from a specific container (multi-container pod)
kubectl logs POD --previous                  # logs from the PREVIOUS crashed instance
kubectl logs -f POD                            # follow logs live

kubectl exec -it POD -- bash           # shell into a pod
kubectl exec POD -- env                  # run a command without shell

kubectl get deployments              # list deployments
kubectl get replicasets                # list replicasets
kubectl get services                     # list services
kubectl get endpoints                      # list service endpoints (pod IPs behind a service)
```

## Applying & Managing Resources (Module 17)

```bash
kubectl apply -f manifest.yaml         # create/update resources from a file
kubectl apply -f dir/                    # apply all manifests in a directory
kubectl delete -f manifest.yaml            # delete resources defined in a file
kubectl delete pod POD                       # delete a specific pod (will be recreated by deployment)

kubectl scale deployment myapp --replicas=3   # scale a deployment
kubectl rollout status deployment myapp         # watch rollout progress
kubectl rollout history deployment myapp          # view rollout history
kubectl rollout undo deployment myapp               # rollback to previous version
kubectl set image deployment myapp app=myapp:v2      # update image (triggers rolling update)
```

## Debugging (Module 17)

```bash
kubectl get events --sort-by='.lastTimestamp'   # recent cluster events

kubectl describe pod POD | grep -A 10 Events     # just the events section

# Common pod statuses and what to check
# CrashLoopBackOff -> kubectl logs POD --previous
# ImagePullBackOff -> check image name/tag, registry credentials
# Pending          -> kubectl describe pod (resource constraints, scheduling)
# OOMKilled        -> kubectl describe pod (look at "Last State: Terminated, Reason: OOMKilled")

kubectl top pod                  # CPU/memory usage per pod (requires metrics-server)
kubectl top node                   # CPU/memory usage per node
```

## Resources & Limits (Module 17)

```yaml
# In a pod/container spec
resources:
  requests:
    memory: "128Mi"
    cpu: "100m"
  limits:
    memory: "256Mi"
    cpu: "500m"
```

```bash
# requests -> used for scheduling decisions
# limits.memory -> becomes cgroup memory.max (OOMKilled if exceeded)
# limits.cpu -> becomes cgroup cpu.cfs_quota_us (throttled if exceeded)
```

## Probes (Module 17)

```yaml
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
  periodSeconds: 5
```

```bash
# Liveness probe fails -> kubelet restarts the container
# Readiness probe fails -> kube-proxy removes pod from Service endpoints (no restart)
```

## Security Context (Module 13, 17)

```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 1000
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop: ["ALL"]
    add: ["NET_BIND_SERVICE"]
  seccompProfile:
    type: RuntimeDefault
```

## ConfigMaps & Secrets (Module 17)

```bash
kubectl create configmap myconfig --from-literal=KEY=value   # create from literal
kubectl create configmap myconfig --from-file=config.txt       # create from file
kubectl create secret generic mysecret --from-literal=PASSWORD=secret  # create secret

kubectl get configmap myconfig -o yaml    # view
kubectl get secret mysecret -o yaml         # view (values are base64-encoded)
echo "BASE64STRING" | base64 -d               # decode a secret value
```

## Namespaces & Context-Scoping (Module 17)

```bash
kubectl get pods -n my-namespace        # specify namespace
kubectl config set-context --current --namespace=my-namespace  # set default namespace
kubectl create namespace my-namespace     # create a namespace
```
