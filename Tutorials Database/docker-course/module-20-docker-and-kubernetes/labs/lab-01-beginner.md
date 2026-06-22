# Lab 01 (Beginner) — Local Cluster, First Deployment and Service

## Objectives

- Stand up a local Kubernetes cluster using `kind` (Kubernetes in Docker)
- Deploy a simple container as a Deployment
- Expose it via a Service and access it

## Prerequisites

- Docker installed and running (kind runs Kubernetes nodes as Docker containers — full-circle from Module 01!)
- `kubectl` and `kind` CLIs installed

```bash
# Install kind (macOS example)
brew install kind kubectl

# Verify
kind version
kubectl version --client
```

## Steps

### Step 1: Create a local cluster

```bash
kind create cluster --name docker-course

kubectl cluster-info --context kind-docker-course
kubectl get nodes
```

### Step 2: Build and load a simple image

```bash
mkdir lab20-hello && cd lab20-hello
cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  res.end('Hello from Kubernetes\n');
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

docker build -t lab20-hello:v1 .

# kind clusters can't pull from your local Docker daemon directly -
# load the image into the kind cluster's nodes
kind load docker-image lab20-hello:v1 --name docker-course
```

### Step 3: Write a Deployment manifest

```bash
cat > deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: lab20-hello
spec:
  replicas: 2
  selector:
    matchLabels:
      app: lab20-hello
  template:
    metadata:
      labels:
        app: lab20-hello
    spec:
      containers:
        - name: hello
          image: lab20-hello:v1
          imagePullPolicy: Never
          ports:
            - containerPort: 3000
EOF

kubectl apply -f deployment.yaml
```

### Step 4: Watch the Deployment create Pods

```bash
kubectl get deployments
kubectl get pods -l app=lab20-hello
kubectl describe deployment lab20-hello
```

### Step 5: Write a Service manifest and expose it

```bash
cat > service.yaml << 'EOF'
apiVersion: v1
kind: Service
metadata:
  name: lab20-hello
spec:
  selector:
    app: lab20-hello
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
EOF

kubectl apply -f service.yaml
kubectl get svc lab20-hello
```

### Step 6: Access the service via port-forward

```bash
kubectl port-forward svc/lab20-hello 8080:80 &
sleep 2
curl http://localhost:8080
curl http://localhost:8080/health

# stop the port-forward
kill %1
```

### Step 7: Demonstrate self-healing — delete a Pod

```bash
POD_NAME=$(kubectl get pods -l app=lab20-hello -o jsonpath='{.items[0].metadata.name}')
kubectl delete pod $POD_NAME

# Watch a new Pod get created automatically
kubectl get pods -l app=lab20-hello -w
# Ctrl+C after you see a new pod appear and become Running
```

## Expected Output

- Step 1: `kubectl get nodes` shows one node (`docker-course-control-plane`) in `Ready` status
- Step 4: 2 Pods in `Running` status
- Step 6: both curl commands return successfully ("Hello from Kubernetes" and "ok")
- Step 7: the deleted Pod is replaced within seconds — total Pod count returns to 2

## Verification Checklist

- [ ] `kind` cluster created and `kubectl get nodes` shows it `Ready`
- [ ] Image loaded into kind cluster (`imagePullPolicy: Never` works without a registry)
- [ ] Deployment shows `2/2` ready replicas
- [ ] Service responds via port-forward
- [ ] Deleting a Pod triggers automatic recreation (self-healing demonstrated)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Pod stuck in `ImagePullBackOff` | Image not loaded into kind, or `imagePullPolicy` not `Never` | Re-run `kind load docker-image`; confirm `imagePullPolicy: Never` in the manifest |
| `kubectl` connects to wrong cluster | Multiple kube contexts configured | `kubectl config use-context kind-docker-course` |
| Port-forward connection refused | Pod not yet `Running`, or wrong `targetPort` | `kubectl get pods` to check status; confirm `targetPort: 3000` matches `containerPort` |
| `kind create cluster` fails | Docker daemon not running | Start Docker Desktop / `dockerd`, then retry |

## Cleanup

```bash
kubectl delete -f service.yaml -f deployment.yaml
kind delete cluster --name docker-course
cd .. && rm -rf lab20-hello
```

## Reflection

This lab closed the loop on the entire course: the `docker build` command from Module 02 produced the exact same image now running inside a Kubernetes Pod. The Deployment's self-healing (Step 7) is the cluster-wide version of `restart: unless-stopped` from Module 09 — the same reliability goal, now enforced across a cluster instead of a single host.
