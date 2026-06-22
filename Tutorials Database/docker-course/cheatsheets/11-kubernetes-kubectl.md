# Kubernetes / kubectl Cheatsheet

## Cluster basics (kind)

```bash
kind create cluster --name dev
kind load docker-image myapp:1.0.0 --name dev   # get a local image into the cluster
kind delete cluster --name dev
kubectl cluster-info
kubectl get nodes
```

## Common kubectl commands

```bash
kubectl get pods
kubectl get pods -o wide
kubectl get all
kubectl get deployments
kubectl get services
kubectl get configmaps
kubectl get secrets

kubectl describe pod <pod-name>
kubectl logs <pod-name>
kubectl logs -f <pod-name> -c <container-name>     # multi-container pod
kubectl exec -it <pod-name> -- sh

kubectl apply -f deployment.yaml
kubectl delete -f deployment.yaml
kubectl delete pod <pod-name>                       # triggers recreation if managed by Deployment

kubectl port-forward svc/myapp 8080:80
kubectl scale deployment myapp --replicas=5
kubectl rollout status deployment/myapp
kubectl rollout history deployment/myapp
kubectl rollout undo deployment/myapp
kubectl rollout undo deployment/myapp --to-revision=2

kubectl autoscale deployment myapp --cpu-percent=50 --min=2 --max=8
kubectl get hpa
kubectl top pods                                     # requires metrics-server
```

## Deployment manifest skeleton

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: myapp
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: myapp
  template:
    metadata:
      labels:
        app: myapp
    spec:
      containers:
        - name: myapp
          image: myapp:1.0.0
          imagePullPolicy: Never   # for kind-loaded local images
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef:
                name: myapp-config
            - secretRef:
                name: myapp-secrets
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /ready
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 5
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "500m"
              memory: "256Mi"
```

## Service manifest skeleton

```yaml
apiVersion: v1
kind: Service
metadata:
  name: myapp
spec:
  type: ClusterIP
  selector:
    app: myapp
  ports:
    - port: 80
      targetPort: 3000
```

## ConfigMap and Secret

```bash
kubectl create configmap myapp-config --from-literal=APP_MESSAGE="hello"
kubectl create secret generic myapp-secrets --from-literal=API_KEY="supersecret"
```

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: myapp-config
data:
  APP_MESSAGE: "hello"
---
apiVersion: v1
kind: Secret
metadata:
  name: myapp-secrets
type: Opaque
stringData:
  API_KEY: "supersecret"
```

## Compose -> Kubernetes mapping

| Compose | Kubernetes |
|---|---|
| `services.<name>` | Deployment |
| `image` | `spec.template.spec.containers[].image` |
| `ports` (internal) | Service (ClusterIP) |
| `ports` (external) | Service (LoadBalancer) or Ingress |
| `environment` | ConfigMap (non-sensitive) |
| `secrets` / sensitive env | Secret |
| `volumes` | PersistentVolumeClaim + PersistentVolume |
| `networks` | NetworkPolicy |
| `healthcheck` | livenessProbe / readinessProbe |
| `depends_on` | No direct equivalent — use readiness probes / init containers |
| `restart: unless-stopped` | Default Pod restart policy + Deployment controller |
| `deploy.replicas` | `spec.replicas` |

## Probe types

| Probe | Failure action | Use for |
|---|---|---|
| `livenessProbe` | Restart the container | "Is this process stuck/dead?" |
| `readinessProbe` | Remove from Service endpoints (no restart) | "Can this Pod handle traffic right now?" |

## Debugging

```bash
kubectl describe pod <pod-name>          # events, probe failures, image pull errors
kubectl logs <pod-name> --previous       # logs from a crashed/restarted container
kubectl get events --sort-by='.lastTimestamp'
kubectl exec -it <pod-name> -- sh
kubectl get pods -o yaml <pod-name>      # full spec/status
```

## Common mistakes

- Forgetting `kind load docker-image` — Pod stuck in `ImagePullBackOff` for a locally-built image.
- `imagePullPolicy` defaulting to `Always` for local images with `:latest` tag.
- No readiness probe — traffic routed to Pods that aren't ready yet.
- Conflating liveness and readiness — restart loops for transient slowness.
- `maxUnavailable: 1` with only 1 replica — causes downtime during rolling updates.
