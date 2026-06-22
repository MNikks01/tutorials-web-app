# Lab 03 (Advanced) — Rolling Updates, Rollback, and Autoscaling

## Objectives

- Perform a rolling update of a Deployment (v1 -> v2) with zero downtime
- Roll back a bad deployment
- Configure a HorizontalPodAutoscaler (HPA) and observe it scale under load

## Prerequisites

- Completed Labs 01 and 02 (kind cluster running)
- `metrics-server` installed in the cluster (required for HPA)

## Steps

### Step 1: Install metrics-server (required for HPA in kind)

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# kind clusters need --kubelet-insecure-tls for metrics-server to work
kubectl patch deployment metrics-server -n kube-system --type='json' \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

kubectl rollout status deployment metrics-server -n kube-system --timeout=120s
```

### Step 2: Build v1 and v2 images

```bash
mkdir lab20-rolling && cd lab20-rolling
cat > server.js << 'EOF'
const http = require('http');
const VERSION = process.env.VERSION || 'v1';
http.createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  // Simulate CPU work for HPA testing
  if (req.url === '/work') {
    let x = 0;
    for (let i = 0; i < 5e7; i++) x += Math.sqrt(i);
    return res.end(`worked, version ${VERSION}\n`);
  }
  res.end(`Hello, version ${VERSION}\n`);
}).listen(3000);
console.log('listening on 3000, version', VERSION);
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
ENV VERSION=v1
EXPOSE 3000
USER node
CMD ["node", "server.js"]
EOF

docker build -t lab20-rolling:v1 --build-arg VERSION=v1 .
kind load docker-image lab20-rolling:v1 --name docker-course
```

### Step 3: Deploy v1 with a rolling update strategy

```bash
cat > deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: lab20-rolling
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: lab20-rolling
  template:
    metadata:
      labels:
        app: lab20-rolling
    spec:
      containers:
        - name: app
          image: lab20-rolling:v1
          imagePullPolicy: Never
          ports:
            - containerPort: 3000
          env:
            - name: VERSION
              value: "v1"
          resources:
            requests:
              cpu: "100m"
              memory: "64Mi"
            limits:
              cpu: "500m"
              memory: "128Mi"
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 1
            periodSeconds: 2
EOF

cat > service.yaml << 'EOF'
apiVersion: v1
kind: Service
metadata:
  name: lab20-rolling
spec:
  selector:
    app: lab20-rolling
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
EOF

kubectl apply -f deployment.yaml -f service.yaml
kubectl rollout status deployment lab20-rolling
```

### Step 4: Build v2 and roll out

```bash
sed -i "s/VERSION=v1/VERSION=v2/; s/VERSION || 'v1'/VERSION || 'v2'/" Dockerfile server.js
docker build -t lab20-rolling:v2 .
kind load docker-image lab20-rolling:v2 --name docker-course

sed -i 's/lab20-rolling:v1/lab20-rolling:v2/; s/value: "v1"/value: "v2"/' deployment.yaml
kubectl apply -f deployment.yaml

# Watch the rolling update happen
kubectl rollout status deployment lab20-rolling
kubectl get pods -l app=lab20-rolling
```

### Step 5: Verify zero downtime during the rollout

```bash
# In one terminal, hammer the service while Step 4 runs (run this BEFORE Step 4 if timing manually)
kubectl port-forward svc/lab20-rolling 8080:80 &
sleep 2
for i in $(seq 1 20); do curl -s http://localhost:8080/ ; sleep 0.5; done
kill %1
```

### Step 6: Simulate a bad deployment and roll back

```bash
# Deploy a "v3" that crashes immediately
cat > server-bad.js << 'EOF'
console.error('Fatal config error');
process.exit(1);
EOF

cat > Dockerfile.bad << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server-bad.js .
USER node
CMD ["node", "server-bad.js"]
EOF

docker build -f Dockerfile.bad -t lab20-rolling:v3-bad .
kind load docker-image lab20-rolling:v3-bad --name docker-course

sed -i 's/lab20-rolling:v2/lab20-rolling:v3-bad/' deployment.yaml
kubectl apply -f deployment.yaml

# Watch it fail
kubectl rollout status deployment lab20-rolling --timeout=30s || echo "Rollout failed as expected"
kubectl get pods -l app=lab20-rolling
```

### Step 7: Roll back to the last working version

```bash
kubectl rollout history deployment lab20-rolling
kubectl rollout undo deployment lab20-rolling
kubectl rollout status deployment lab20-rolling
kubectl get pods -l app=lab20-rolling
```

### Step 8: Configure and trigger a HorizontalPodAutoscaler

```bash
kubectl autoscale deployment lab20-rolling --cpu-percent=50 --min=2 --max=8
kubectl get hpa lab20-rolling -w &
HPA_PID=$!

# Generate load against /work
kubectl port-forward svc/lab20-rolling 8080:80 &
PF_PID=$!
sleep 2
for i in $(seq 1 100); do curl -s http://localhost:8080/work > /dev/null & done
wait

sleep 60
kubectl get hpa lab20-rolling
kubectl get pods -l app=lab20-rolling
kill $HPA_PID $PF_PID 2>/dev/null
```

## Expected Output

- Step 3: Deployment reaches `4/4` ready
- Step 4: rolling update completes; `kubectl get pods` eventually shows all Pods running `lab20-rolling:v2`
- Step 5: all 20 curl requests succeed (HTTP 200 equivalent — no connection errors), demonstrating zero downtime
- Step 6: rollout fails / pods CrashLoopBackOff with `v3-bad`
- Step 7: `rollout undo` restores Pods to `v2`, all healthy
- Step 8: HPA scales `replicas` above 2 (toward 8) while load is applied, then scales back down after load stops (may take several minutes due to default cooldown)

## Verification Checklist

- [ ] Rolling update from v1 to v2 completes with `maxUnavailable: 0` (no dip in available replicas)
- [ ] Continuous curl requests during rollout show no failures
- [ ] Bad v3 deployment is detected (rollout status times out / CrashLoopBackOff)
- [ ] `kubectl rollout undo` successfully restores the previous working version
- [ ] HPA created and shows `TARGETS` CPU percentage; replica count increases under load

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `metrics-server` Pod stuck `CrashLoopBackOff` | TLS verification of kubelet certs fails in kind | Confirm `--kubelet-insecure-tls` patch from Step 1 applied: `kubectl get deployment metrics-server -n kube-system -o yaml \| grep insecure` |
| HPA shows `<unknown>` for TARGETS | metrics-server not ready yet, or no resource `requests` set on container | Wait 1-2 minutes after metrics-server starts; confirm `resources.requests.cpu` is set in the Deployment |
| Rolling update doesn't show zero downtime | `readinessProbe` missing or `maxUnavailable` not 0 | Confirm both are set as in Step 3's manifest |
| `rollout undo` doesn't change anything | Only one revision in history (bad deployment never created a new ReplicaSet because it failed validation, not runtime) | Check `kubectl rollout history deployment lab20-rolling --revision=N` for each revision |

## Cleanup

```bash
kubectl delete hpa lab20-rolling
kubectl delete -f service.yaml -f deployment.yaml
kind delete cluster --name docker-course
cd .. && rm -rf lab20-rolling
```

## Reflection

This final lab tied together the entire course's reliability themes — from Module 09's `restart` policies to Module 18's CI/CD rolling deployments to Module 19's ECS rolling updates — and showed their most mature expression in Kubernetes: declarative rollouts with automatic health-gated progression, one-command rollback, and metrics-driven autoscaling. The underlying unit being scaled, updated, and rolled back is still the same Docker image you learned to build in Module 02. Everything connects.
