# Lab 02 (Intermediate) — ConfigMap, Secret, Probes, and Scaling

## Objectives

- Deploy the Module 13 API with externalized configuration via ConfigMap and Secret
- Add `readinessProbe` and `livenessProbe`
- Scale replicas and observe load distribution across Pods

## Prerequisites

- Completed Lab 01 (kind cluster running, or recreate it)
- Module 13's API image (or the simple app below)

## Steps

### Step 1: Build an app with health and config endpoints

```bash
mkdir lab20-api && cd lab20-api
cat > server.js << 'EOF'
const http = require('http');
const os = require('os');

const APP_MESSAGE = process.env.APP_MESSAGE || 'default message';
const API_KEY = process.env.API_KEY || 'unset';

let ready = false;
setTimeout(() => { ready = true; console.log('App is now ready'); }, 5000);

http.createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  if (req.url === '/ready') {
    res.writeHead(ready ? 200 : 503);
    return res.end(ready ? 'ready\n' : 'not ready\n');
  }
  if (req.url === '/info') {
    return res.end(JSON.stringify({
      message: APP_MESSAGE,
      apiKeyPresent: API_KEY !== 'unset',
      hostname: os.hostname()
    }) + '\n');
  }
  res.end('Hello\n');
}).listen(3000);
console.log('listening on 3000');
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
EXPOSE 3000
USER node
CMD ["node", "server.js"]
EOF

docker build -t lab20-api:v1 .
kind load docker-image lab20-api:v1 --name docker-course
```

### Step 2: Create a ConfigMap and Secret

```bash
kubectl create configmap lab20-api-config \
  --from-literal=APP_MESSAGE="Hello from ConfigMap"

kubectl create secret generic lab20-api-secret \
  --from-literal=API_KEY="sk_live_abc123secret"

kubectl get configmap lab20-api-config -o yaml
kubectl get secret lab20-api-secret -o yaml
```

> Note the Secret's value is base64-encoded, not encrypted — `echo c2tfbGl2ZV9hYmMxMjNzZWNyZXQ= | base64 -d` would reveal it. This is "encoding for transport," not "encryption at rest" — production clusters need additional tooling (e.g., Sealed Secrets, external-secrets operator, or a cloud KMS-backed provider) for real protection.

### Step 3: Deployment referencing ConfigMap/Secret with probes

```bash
cat > deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: lab20-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: lab20-api
  template:
    metadata:
      labels:
        app: lab20-api
    spec:
      containers:
        - name: api
          image: lab20-api:v1
          imagePullPolicy: Never
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef:
                name: lab20-api-config
            - secretRef:
                name: lab20-api-secret
          resources:
            requests:
              cpu: "100m"
              memory: "64Mi"
            limits:
              cpu: "250m"
              memory: "128Mi"
          readinessProbe:
            httpGet:
              path: /ready
              port: 3000
            initialDelaySeconds: 2
            periodSeconds: 3
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 10
EOF

kubectl apply -f deployment.yaml
```

### Step 4: Watch readiness transition

```bash
kubectl get pods -l app=lab20-api -w
# Watch READY column go from 0/1 to 1/1 after ~5 seconds per pod (matches the setTimeout)
# Ctrl+C once all 3 pods show 1/1
```

### Step 5: Create the Service and verify config injection

```bash
cat > service.yaml << 'EOF'
apiVersion: v1
kind: Service
metadata:
  name: lab20-api
spec:
  selector:
    app: lab20-api
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
EOF

kubectl apply -f service.yaml

kubectl port-forward svc/lab20-api 8080:80 &
sleep 2
for i in 1 2 3 4 5; do curl -s http://localhost:8080/info; done
kill %1
```

### Step 6: Scale up and observe load distribution

```bash
kubectl scale deployment lab20-api --replicas=5
kubectl get pods -l app=lab20-api

kubectl port-forward svc/lab20-api 8080:80 &
sleep 2
for i in $(seq 1 10); do curl -s http://localhost:8080/info | grep -o '"hostname":"[^"]*"'; done
kill %1
```

### Step 7: Demonstrate readiness probe removing a Pod from the Service

```bash
# Exec into a pod and make it report not-ready by killing the process
# (simulating a hang - the readiness probe will start failing)
POD_NAME=$(kubectl get pods -l app=lab20-api -o jsonpath='{.items[0].metadata.name}')
kubectl exec $POD_NAME -- sh -c "kill 1" || true

# Watch the pod's READY column flip to 0/1 - it stays Running but drops from the Service
kubectl get pods -l app=lab20-api -w
# Ctrl+C after observing the state change
```

## Expected Output

- Step 4: each Pod takes ~5 seconds to become `1/1 Ready` (matches the app's startup delay)
- Step 5: `/info` returns `{"message":"Hello from ConfigMap","apiKeyPresent":true,"hostname":"<pod-name>"}`
- Step 6: 5 Pods running; the 10 curl requests show varying `hostname` values (load-balanced across Pods)
- Step 7: the killed Pod's container restarts (due to `livenessProbe`/default restart policy) or shows `0/1` readiness briefly

## Verification Checklist

- [ ] ConfigMap and Secret created and referenced via `envFrom`
- [ ] `/info` confirms `APP_MESSAGE` came from ConfigMap and `API_KEY` is present (from Secret)
- [ ] Pods show `0/1` then `1/1` readiness, matching the app's 5-second startup delay
- [ ] Scaling to 5 replicas works; requests are distributed across different Pod hostnames
- [ ] Killing a Pod's process triggers a restart (liveness) and/or readiness removal from the Service

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `envFrom` values not appearing | ConfigMap/Secret name mismatch, or created in wrong namespace | `kubectl get configmap,secret` to confirm names and namespace match the Deployment |
| All curl requests hit the same Pod | `kubectl port-forward` to a Service forwards to one Pod's port at a time in some versions | Use `kubectl get endpoints lab20-api` to confirm multiple Pod IPs are registered; this is a port-forward limitation, not a Service issue |
| Pods never become ready | `readinessProbe` path/port wrong | `kubectl describe pod <name>` to see probe failure events; verify `/ready` endpoint and `containerPort` |
| `kubectl scale` has no effect | Typo in deployment name or label selector mismatch | `kubectl get deployments` to confirm exact name |

## Cleanup

```bash
kubectl delete -f service.yaml -f deployment.yaml
kubectl delete configmap lab20-api-config
kubectl delete secret lab20-api-secret
cd .. && rm -rf lab20-api
```

## Reflection

This lab mirrored Module 13's environment-variable and secrets patterns, but cluster-native: ConfigMaps/Secrets replace `.env`/`env_file`, and probes replace Compose `healthcheck:` with the added nuance of separating "restart me" (liveness) from "stop sending me traffic" (readiness). Scaling from 3 to 5 replicas with one command (`kubectl scale`) demonstrates the declarative model's power — Lab 03 builds on this with rolling updates and autoscaling.
