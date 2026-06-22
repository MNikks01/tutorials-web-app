# Module 54: Databases on Kubernetes

## Introduction

Running databases on Kubernetes requires understanding StatefulSets, persistent volumes, and operators. General advice: use managed databases (RDS, Atlas) for production and K8s databases for development/staging. But when you do run databases on K8s, here's how.

## Core Concepts

### StatefulSets vs Deployments

| Feature | Deployment | StatefulSet |
|---------|-----------|-------------|
| **Pod identity** | Random names | Stable, ordered (pod-0, pod-1) |
| **Storage** | Shared or ephemeral | Per-pod PersistentVolumeClaim |
| **Scaling** | Parallel | Sequential (ordered) |
| **DNS** | Service-level | Per-pod DNS (pod-0.service.ns.svc) |
| **Use case** | Stateless apps | Databases, message queues |

### PostgreSQL StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
spec:
  serviceName: postgres
  replicas: 1
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
    spec:
      containers:
        - name: postgres
          image: postgres:16-alpine
          ports:
            - containerPort: 5432
          env:
            - name: POSTGRES_DB
              value: myapp
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: postgres-secret
                  key: password
          volumeMounts:
            - name: postgres-data
              mountPath: /var/lib/postgresql/data
          resources:
            requests:
              memory: "2Gi"
              cpu: "1000m"
            limits:
              memory: "4Gi"
              cpu: "2000m"
          livenessProbe:
            exec:
              command: ["pg_isready", "-U", "postgres"]
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            exec:
              command: ["pg_isready", "-U", "postgres"]
            initialDelaySeconds: 5
            periodSeconds: 5
  volumeClaimTemplates:
    - metadata:
        name: postgres-data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: gp3
        resources:
          requests:
            storage: 100Gi
---
apiVersion: v1
kind: Service
metadata:
  name: postgres
spec:
  clusterIP: None
  selector:
    app: postgres
  ports:
    - port: 5432
```

### Database Operators

Operators automate database lifecycle management on K8s:

| Operator | Database | Features |
|----------|----------|----------|
| **CloudNativePG** | PostgreSQL | HA, backups, PITR |
| **Percona Operator** | MongoDB, PostgreSQL, MySQL | Automated failover, backups |
| **Redis Operator** | Redis | Sentinel, Cluster mode |
| **Strimzi** | Kafka | Topic management, user management |

```yaml
# CloudNativePG — production PostgreSQL cluster
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata:
  name: myapp-db
spec:
  instances: 3
  primaryUpdateStrategy: unsupervised
  storage:
    size: 100Gi
    storageClass: gp3
  resources:
    requests:
      memory: "4Gi"
      cpu: "2"
    limits:
      memory: "8Gi"
      cpu: "4"
  backup:
    barmanObjectStore:
      destinationPath: s3://my-backups/postgres/
      s3Credentials:
        accessKeyId:
          name: aws-creds
          key: ACCESS_KEY_ID
        secretAccessKey:
          name: aws-creds
          key: SECRET_ACCESS_KEY
    retentionPolicy: "30d"
  monitoring:
    enablePodMonitor: true
```

### Application Connection

```javascript
const pool = new Pool({
  host: 'postgres-0.postgres.default.svc.cluster.local',
  port: 5432,
  database: 'myapp',
  user: 'myapp',
  password: process.env.DB_PASSWORD
});
```

### When to Use Managed vs K8s Databases

| Factor | Managed (RDS, Atlas) | Kubernetes |
|--------|---------------------|-----------|
| **Operations** | Provider handles HA, backups, patches | You manage everything |
| **Cost** | Higher $/instance | Lower $/instance, higher eng cost |
| **Control** | Limited configuration | Full control |
| **Best for** | Production workloads | Dev/staging, edge, air-gapped |

## Common Mistakes

1. **Using Deployments instead of StatefulSets** — pods lose identity and storage
2. **No PersistentVolumeClaims** — data lost on pod restart
3. **Not setting resource limits** — database evicted by OOM killer
4. **Skipping operators** — manual management of HA is error-prone
5. **No backup strategy** — PVCs don't survive cluster deletion

## Summary

Use StatefulSets for databases on K8s — they provide stable identities, persistent storage, and ordered operations. Use operators (CloudNativePG, Percona) to automate HA, backups, and failover. For production, prefer managed databases unless you have specific self-hosting requirements.
