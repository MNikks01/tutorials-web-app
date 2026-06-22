# Enterprise Deployment for Automation Systems

Enterprise deployments go beyond "works in production" to address organizational requirements: high availability, SSO, compliance, multi-team workflows, change management, and infrastructure automation. This section assumes you've mastered the Docker-based deployment and are ready to scale to Kubernetes or organizational complexity.

## Enterprise Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                     Enterprise n8n Architecture                      │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    Kubernetes Cluster                        │    │
│  │                                                             │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │    │
│  │  │   Ingress   │  │  n8n Main   │  │    n8n Workers      │ │    │
│  │  │  (nginx)    │  │  (1-3 pods) │  │   (HPA: 2-20 pods)  │ │    │
│  │  │  with WAF   │  │             │  │                     │ │    │
│  │  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │    │
│  │         │                │                     │           │    │
│  │         └────────────────┴──────────────────────┘           │    │
│  │                          │                                  │    │
│  │              ┌───────────┴──────────┐                       │    │
│  │              │                      │                       │    │
│  │     ┌────────▼───────┐   ┌──────────▼──────┐               │    │
│  │     │  PostgreSQL HA │   │   Redis Cluster  │               │    │
│  │     │  (CloudNativePG│   │  (Sentinel/Cluster│              │    │
│  │     │   or RDS)      │   │   or Elasticache) │              │    │
│  │     └────────────────┘   └─────────────────-┘               │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  External:                                                           │
│  ├── Okta/Azure AD (SSO via SAML/OIDC)                              │
│  ├── GitHub/GitLab (GitOps with ArgoCD)                             │
│  ├── Terraform Cloud (Infrastructure as Code)                       │
│  └── Vault/AWS Secrets Manager (Secrets)                            │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Kubernetes Deployment

### Namespace and RBAC Setup

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: automation
  labels:
    app.kubernetes.io/managed-by: helm
    environment: production

---
# k8s/rbac.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: n8n
  namespace: automation

---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: n8n-role
  namespace: automation
rules:
  - apiGroups: [""]
    resources: ["pods", "services"]
    verbs: ["get", "list"]
  - apiGroups: [""]
    resources: ["configmaps"]
    verbs: ["get"]

---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: n8n-rolebinding
  namespace: automation
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: n8n-role
subjects:
  - kind: ServiceAccount
    name: n8n
    namespace: automation
```

### Secrets Management

```yaml
# k8s/secrets.yaml
# In production, use External Secrets Operator to sync from AWS Secrets Manager
# Install ESO: helm install external-secrets external-secrets/external-secrets -n external-secrets-system

apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: n8n-secrets
  namespace: automation
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: aws-secrets-manager
    kind: ClusterSecretStore
  target:
    name: n8n-secrets
    creationPolicy: Owner
  data:
    - secretKey: N8N_ENCRYPTION_KEY
      remoteRef:
        key: n8n/production
        property: encryption_key
    - secretKey: POSTGRES_PASSWORD
      remoteRef:
        key: n8n/production
        property: postgres_password
    - secretKey: REDIS_PASSWORD
      remoteRef:
        key: n8n/production
        property: redis_password
    - secretKey: JWT_SECRET
      remoteRef:
        key: n8n/production
        property: jwt_secret

---
# For development/testing (not production):
apiVersion: v1
kind: Secret
metadata:
  name: n8n-secrets
  namespace: automation
type: Opaque
stringData:
  N8N_ENCRYPTION_KEY: "replace-with-real-key"
  POSTGRES_PASSWORD: "replace-with-real-password"
  REDIS_PASSWORD: "replace-with-real-password"
  JWT_SECRET: "replace-with-real-secret"
```

### n8n Main Deployment

```yaml
# k8s/n8n-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: n8n
  namespace: automation
  labels:
    app: n8n
    component: main
spec:
  replicas: 2
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0  # Zero downtime updates
  selector:
    matchLabels:
      app: n8n
      component: main
  template:
    metadata:
      labels:
        app: n8n
        component: main
      annotations:
        prometheus.io/scrape: "true"
        prometheus.io/port: "5678"
        prometheus.io/path: "/metrics"
    spec:
      serviceAccountName: n8n
      terminationGracePeriodSeconds: 60

      # Anti-affinity: spread main nodes across different hosts
      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - labelSelector:
                matchExpressions:
                  - key: app
                    operator: In
                    values: [n8n]
                  - key: component
                    operator: In
                    values: [main]
              topologyKey: kubernetes.io/hostname

      containers:
        - name: n8n
          image: docker.n8n.io/n8nio/n8n:1.30.1
          ports:
            - containerPort: 5678
              name: http
          env:
            - name: DB_TYPE
              value: postgresdb
            - name: DB_POSTGRESDB_HOST
              value: postgres-service
            - name: DB_POSTGRESDB_PORT
              value: "5432"
            - name: DB_POSTGRESDB_DATABASE
              value: n8n
            - name: DB_POSTGRESDB_USER
              value: n8n
            - name: DB_POSTGRESDB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: n8n-secrets
                  key: POSTGRES_PASSWORD
            - name: EXECUTIONS_MODE
              value: queue
            - name: QUEUE_BULL_REDIS_HOST
              value: redis-service
            - name: QUEUE_BULL_REDIS_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: n8n-secrets
                  key: REDIS_PASSWORD
            - name: N8N_ENCRYPTION_KEY
              valueFrom:
                secretKeyRef:
                  name: n8n-secrets
                  key: N8N_ENCRYPTION_KEY
            - name: N8N_USER_MANAGEMENT_JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: n8n-secrets
                  key: JWT_SECRET
            - name: N8N_HOST
              valueFrom:
                configMapKeyRef:
                  name: n8n-config
                  key: N8N_HOST
            - name: N8N_METRICS
              value: "true"
            - name: N8N_LOG_LEVEL
              value: info
          resources:
            requests:
              cpu: 250m
              memory: 512Mi
            limits:
              cpu: 2000m
              memory: 2Gi
          readinessProbe:
            httpGet:
              path: /healthz
              port: 5678
            initialDelaySeconds: 30
            periodSeconds: 10
            failureThreshold: 3
          livenessProbe:
            httpGet:
              path: /healthz
              port: 5678
            initialDelaySeconds: 60
            periodSeconds: 30
            failureThreshold: 5
          volumeMounts:
            - name: n8n-data
              mountPath: /home/node/.n8n
      volumes:
        - name: n8n-data
          persistentVolumeClaim:
            claimName: n8n-data-pvc

---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: n8n-data-pvc
  namespace: automation
spec:
  accessModes:
    - ReadWriteMany  # Shared across multiple main pods
  storageClassName: efs-sc  # AWS EFS for multi-pod shared storage
  resources:
    requests:
      storage: 10Gi
```

### Worker Deployment with HPA

```yaml
# k8s/n8n-worker-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: n8n-worker
  namespace: automation
  labels:
    app: n8n
    component: worker
spec:
  replicas: 3
  selector:
    matchLabels:
      app: n8n
      component: worker
  template:
    metadata:
      labels:
        app: n8n
        component: worker
    spec:
      serviceAccountName: n8n
      terminationGracePeriodSeconds: 300  # Allow current jobs to finish
      containers:
        - name: n8n-worker
          image: docker.n8n.io/n8nio/n8n:1.30.1
          command: ["n8n", "worker"]
          env:
            # Same env as main, plus worker-specific settings
            - name: QUEUE_WORKER_CONCURRENCY
              value: "10"
            - name: QUEUE_WORKER_TIMEOUT
              value: "600"
            # ... (same DB, Redis, encryption key env vars as main)
          resources:
            requests:
              cpu: 500m
              memory: 1Gi
            limits:
              cpu: 2000m
              memory: 4Gi
          # Workers don't need readiness/liveness HTTP probes
          # They're healthy as long as they're pulling from queue

---
# Horizontal Pod Autoscaler based on queue depth
# Requires KEDA (Kubernetes Event-Driven Autoscaling)
# helm install keda kedacore/keda --namespace keda --create-namespace

apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: n8n-worker-scaler
  namespace: automation
spec:
  scaleTargetRef:
    name: n8n-worker
  minReplicaCount: 2
  maxReplicaCount: 20
  cooldownPeriod: 120
  triggers:
    - type: redis
      metadata:
        host: redis-service
        port: "6379"
        listName: bull:executions:wait
        listLength: "10"  # Scale up when > 10 items waiting per worker
      authenticationRef:
        name: redis-auth
```

### Service and Ingress

```yaml
# k8s/services.yaml
apiVersion: v1
kind: Service
metadata:
  name: n8n-service
  namespace: automation
  labels:
    app: n8n
spec:
  selector:
    app: n8n
    component: main
  ports:
    - port: 5678
      targetPort: 5678
      name: http
  type: ClusterIP

---
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: n8n-ingress
  namespace: automation
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/proxy-read-timeout: "300"
    nginx.ingress.kubernetes.io/proxy-body-size: "50m"
    # Rate limiting
    nginx.ingress.kubernetes.io/limit-rps: "30"
    nginx.ingress.kubernetes.io/limit-burst-multiplier: "3"
    # HSTS
    nginx.ingress.kubernetes.io/force-ssl-redirect: "true"
spec:
  tls:
    - hosts:
        - automation.yourdomain.com
      secretName: n8n-tls
  rules:
    - host: automation.yourdomain.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: n8n-service
                port:
                  number: 5678
```

---

## Helm Chart Values

```yaml
# helm/values.yaml — for a production n8n Helm deployment
# Using the community Helm chart: helm install n8n open-8gears/n8n --values values.yaml

n8n:
  image:
    repository: docker.n8n.io/n8nio/n8n
    tag: "1.30.1"
    pullPolicy: IfNotPresent

  replicaCount: 2

  config:
    # Queue mode
    executions:
      mode: queue

    # Metrics
    metrics:
      enabled: true
      prefix: n8n_
      includeWorkflowIdLabel: true

    # Log level
    log:
      level: info
      output: console

    # Execution data pruning
    executionDataPrune:
      enabled: true
      maxAge: 720  # hours
      maxCount: 50000

    # Timezone
    genericTimezone: America/New_York

  # External secrets (from ESO-synced secret)
  existingSecret: n8n-secrets
  existingSecretKeys:
    encryptionKey: N8N_ENCRYPTION_KEY
    jwtSecret: JWT_SECRET

  persistence:
    enabled: true
    storageClass: efs-sc
    accessMode: ReadWriteMany
    size: 10Gi

  resources:
    requests:
      cpu: 250m
      memory: 512Mi
    limits:
      cpu: 2000m
      memory: 2Gi

  # Pod disruption budget — always keep at least 1 main pod running
  podDisruptionBudget:
    enabled: true
    minAvailable: 1

worker:
  replicaCount: 3
  concurrency: 10
  timeout: 600

  autoscaling:
    enabled: true
    minReplicas: 2
    maxReplicas: 20
    # Requires KEDA
    kedaEnabled: true

  resources:
    requests:
      cpu: 500m
      memory: 1Gi
    limits:
      cpu: 2000m
      memory: 4Gi

postgresql:
  enabled: false  # Use external managed PostgreSQL (RDS, CloudSQL)
  external:
    host: n8n-postgres.cluster-xyz.us-east-1.rds.amazonaws.com
    port: 5432
    database: n8n
    user: n8n
    existingSecret: n8n-secrets
    existingSecretKey: POSTGRES_PASSWORD

redis:
  enabled: false  # Use external managed Redis (Elasticache)
  external:
    host: n8n-redis.xyz.cache.amazonaws.com
    port: 6379
    existingSecret: n8n-secrets
    existingSecretKey: REDIS_PASSWORD

ingress:
  enabled: true
  className: nginx
  host: automation.yourdomain.com
  tls:
    enabled: true
    issuer: letsencrypt-prod

serviceAccount:
  create: true
  name: n8n
```

---

## SSO Integration

### SAML with Okta

```bash
# n8n SAML configuration (Enterprise feature)
# Set these environment variables:

N8N_SAML_ENABLED=true

# Get these values from your Okta application setup:
N8N_SAML_IDP_ENTITY_ID=http://www.okta.com/exk1234567890abcdef
N8N_SAML_IDP_SSO_URL=https://yourcompany.okta.com/app/n8n/exk1234567890/sso/saml
N8N_SAML_IDP_CERT=-----BEGIN CERTIFICATE-----\nMIID...your okta cert here...\n-----END CERTIFICATE-----

# n8n Service Provider settings to configure in Okta:
# SP Entity ID: https://automation.yourdomain.com/rest/sso/saml/metadata
# ACS URL: https://automation.yourdomain.com/rest/sso/saml/callback
# Attribute mapping in Okta:
#   email → user.email
#   firstName → user.firstName
#   lastName → user.lastName
```

### OIDC with Azure AD

```bash
# Azure AD OIDC configuration
# Create App Registration in Azure AD first

N8N_OIDC_ENABLED=true
N8N_OIDC_CLIENT_ID=your-azure-app-client-id
N8N_OIDC_CLIENT_SECRET=your-azure-app-client-secret
N8N_OIDC_ISSUER=https://login.microsoftonline.com/YOUR_TENANT_ID/v2.0
N8N_OIDC_REDIRECT_URI=https://automation.yourdomain.com/rest/sso/oidc/callback

# Azure AD App Registration settings:
# Redirect URI: https://automation.yourdomain.com/rest/sso/oidc/callback
# Required scopes: openid, profile, email
# Token type: ID tokens

# Group-based access control (map Azure AD groups to n8n roles)
N8N_OIDC_ROLE_CLAIM=groups
# Then map group IDs to roles in n8n settings
```

### OIDC Group to Role Mapping

```bash
# After enabling OIDC, configure role mapping via n8n API:
curl -X POST \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "samlAttributeMapping": {
      "email": "user.email",
      "firstName": "user.firstName",
      "lastName": "user.lastName"
    }
  }' \
  https://automation.yourdomain.com/api/v1/sso/saml/config
```

---

## GitOps with ArgoCD

```yaml
# argocd/n8n-application.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: n8n-production
  namespace: argocd
spec:
  project: default
  source:
    repoURL: git@github.com:yourorg/n8n-k8s-config.git
    targetRevision: main
    path: helm/n8n
    helm:
      valueFiles:
        - values.yaml
        - values.production.yaml
  destination:
    server: https://kubernetes.default.svc
    namespace: automation
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
      - PrunePropagationPolicy=foreground
    retry:
      limit: 5
      backoff:
        duration: 5s
        factor: 2
        maxDuration: 3m
  # Require approval for production (via ArgoCD UI or API)
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas  # HPA manages this
```

```bash
# Deployment workflow with ArgoCD

# 1. Developer pushes workflow configuration change to Git
# 2. CI validates and merges to main
# 3. ArgoCD detects drift and syncs (or waits for approval in prod)

# Manual sync
argocd app sync n8n-production

# Check sync status
argocd app get n8n-production

# Roll back to previous version
argocd app rollback n8n-production

# View diff before applying
argocd app diff n8n-production
```

---

## Terraform Infrastructure as Code

```hcl
# terraform/main.tf — AWS infrastructure for enterprise n8n

terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 2.0" }
    helm = { source = "hashicorp/helm", version = "~> 2.0" }
  }
  backend "s3" {
    bucket = "your-terraform-state"
    key    = "n8n/production/terraform.tfstate"
    region = "us-east-1"
    encrypt = true
    dynamodb_table = "terraform-locks"
  }
}

# ─── EKS Cluster ─────────────────────────────────────────────────────
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 19.0"

  cluster_name    = "n8n-production"
  cluster_version = "1.28"
  vpc_id          = module.vpc.vpc_id
  subnet_ids      = module.vpc.private_subnets

  node_groups = {
    workers = {
      instance_types = ["m5.xlarge"]
      min_size       = 3
      max_size       = 20
      desired_size   = 5

      labels = {
        workload = "n8n"
      }
    }
  }
}

# ─── RDS PostgreSQL ───────────────────────────────────────────────────
resource "aws_db_instance" "n8n_postgres" {
  identifier        = "n8n-production"
  engine            = "postgres"
  engine_version    = "16.1"
  instance_class    = "db.r6g.large"
  allocated_storage = 100
  storage_type      = "gp3"
  storage_encrypted = true
  kms_key_id        = aws_kms_key.n8n.arn

  db_name  = "n8n"
  username = "n8n"
  password = data.aws_secretsmanager_secret_version.postgres_password.secret_string

  # High availability
  multi_az               = true
  backup_retention_period = 30
  backup_window          = "03:00-04:00"
  maintenance_window     = "sun:04:00-sun:05:00"

  # Performance insights
  performance_insights_enabled = true

  # Deletion protection
  deletion_protection = true
  skip_final_snapshot = false
  final_snapshot_identifier = "n8n-final-snapshot"

  vpc_security_group_ids = [aws_security_group.postgres.id]
  db_subnet_group_name   = aws_db_subnet_group.n8n.name

  tags = local.common_tags
}

# ─── Elasticache Redis ────────────────────────────────────────────────
resource "aws_elasticache_replication_group" "n8n_redis" {
  replication_group_id = "n8n-production"
  description          = "n8n queue and cache"

  node_type            = "cache.r6g.large"
  port                 = 6379
  num_cache_clusters   = 2  # Primary + replica

  automatic_failover_enabled = true
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                 = data.aws_secretsmanager_secret_version.redis_password.secret_string

  subnet_group_name  = aws_elasticache_subnet_group.n8n.name
  security_group_ids = [aws_security_group.redis.id]

  maintenance_window       = "sun:05:00-sun:06:00"
  snapshot_retention_limit = 7
  snapshot_window          = "04:00-05:00"

  tags = local.common_tags
}

# ─── EFS for n8n shared data ─────────────────────────────────────────
resource "aws_efs_file_system" "n8n_data" {
  creation_token = "n8n-data"
  encrypted      = true
  kms_key_id     = aws_kms_key.n8n.arn

  lifecycle_policy {
    transition_to_ia = "AFTER_7_DAYS"
  }

  tags = merge(local.common_tags, { Name = "n8n-data" })
}

# ─── Secrets Manager ─────────────────────────────────────────────────
resource "aws_secretsmanager_secret" "n8n_production" {
  name = "n8n/production"
  recovery_window_in_days = 7
  tags = local.common_tags
}

resource "aws_secretsmanager_secret_version" "n8n_production" {
  secret_id = aws_secretsmanager_secret.n8n_production.id
  secret_string = jsonencode({
    encryption_key   = random_password.encryption_key.result
    postgres_password = random_password.postgres.result
    redis_password   = random_password.redis.result
    jwt_secret       = random_password.jwt.result
  })
}

resource "random_password" "encryption_key" {
  length  = 32
  special = false
  upper   = true
  lower   = true
  numeric = true
}
```

---

## Change Management Process

### Workflow Versioning

```bash
# Export all workflows to Git for version control

#!/bin/bash
# scripts/export-workflows-to-git.sh
# Run before any significant change

EXPORT_DIR="/opt/n8n/workflows"
mkdir -p "$EXPORT_DIR"

# Export all workflows as individual JSON files
curl -sf -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://automation.yourdomain.com/api/v1/workflows?limit=250" \
  | jq -c '.data[]' \
  | while read -r workflow; do
      name=$(echo "$workflow" | jq -r '.name' | tr ' ' '_' | tr -cd '[:alnum:]_-')
      id=$(echo "$workflow" | jq -r '.id')
      echo "$workflow" | jq '.' > "${EXPORT_DIR}/${id}-${name}.json"
  done

# Commit to Git
cd /opt/n8n
git add workflows/
git commit -m "Workflow export: $(date -u +%Y-%m-%dT%H:%M:%SZ)" || echo "No changes"
git push origin main
```

### Deployment Pipeline

```yaml
# .github/workflows/n8n-deploy.yml
name: Deploy n8n

on:
  push:
    branches: [main]
    paths:
      - 'helm/**'
      - 'k8s/**'
  pull_request:
    branches: [main]

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Validate Helm chart
        run: |
          helm lint helm/n8n/
          helm template helm/n8n/ --values helm/n8n/values.yaml > /dev/null

      - name: Validate Kubernetes manifests
        run: |
          kubectl apply --dry-run=client -f k8s/

      - name: Security scan
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'config'
          scan-ref: 'helm/'
          severity: 'HIGH,CRITICAL'

  deploy-staging:
    needs: validate
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v4

      - name: Deploy to staging
        run: |
          argocd app sync n8n-staging --auth-token ${{ secrets.ARGOCD_TOKEN }}
          argocd app wait n8n-staging --health --timeout 300

      - name: Smoke test staging
        run: |
          curl -sf https://staging-automation.yourdomain.com/healthz

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production  # Requires manual approval in GitHub
    steps:
      - uses: actions/checkout@v4

      - name: Deploy to production
        run: |
          argocd app sync n8n-production --auth-token ${{ secrets.ARGOCD_TOKEN }}
          argocd app wait n8n-production --health --timeout 600

      - name: Verify production health
        run: |
          sleep 30
          curl -sf https://automation.yourdomain.com/healthz
          # Check metrics
          FAILURE_RATE=$(curl -s "https://prometheus.internal/api/v1/query?query=sum(rate(n8n_workflow_executions_total{status='error'}[5m]))/sum(rate(n8n_workflow_executions_total[5m]))" | jq '.data.result[0].value[1]')
          echo "Post-deploy failure rate: $FAILURE_RATE"
```

---

## Multi-Tenant Configuration

For organizations with multiple teams using the same n8n instance:

```
Project-based isolation (n8n 1.x):
  Team A → Project "Marketing Automation"
    └── Workflows, credentials scoped to project
    
  Team B → Project "Data Engineering"  
    └── Workflows, credentials scoped to project
    
  Platform Team → Global admin
    └── Shared credentials (approved third-party APIs)
    └── Monitor all projects

Separate instance isolation (higher isolation):
  namespace: automation-marketing  → n8n instance for marketing
  namespace: automation-data       → n8n instance for data engineering
  
  Pros: Complete isolation, separate encryption keys, independent scaling
  Cons: More infrastructure, separate monitoring, duplicate configuration
```

---

## High Availability Checklist

Before declaring your deployment production-ready:

```bash
#!/bin/bash
# scripts/ha-checklist.sh

echo "=== High Availability Checklist ==="
PASS=0; FAIL=0

check() {
    local description=$1
    local command=$2
    if eval "$command" > /dev/null 2>&1; then
        echo "  ✓ $description"; PASS=$((PASS+1))
    else
        echo "  ✗ $description"; FAIL=$((FAIL+1))
    fi
}

echo ""
echo "[ Infrastructure ]"
check "Multiple n8n main pods running" \
    "kubectl get pods -n automation -l app=n8n,component=main --field-selector=status.phase=Running | grep -c Running | grep -v ^1$"
check "Multiple worker pods running" \
    "kubectl get pods -n automation -l component=worker --field-selector=status.phase=Running | grep -c Running"
check "PostgreSQL is multi-AZ or HA" \
    "aws rds describe-db-instances --db-instance-identifier n8n-production --query 'DBInstances[0].MultiAZ' --output text | grep true"
check "Redis has replication" \
    "aws elasticache describe-replication-groups --replication-group-id n8n-production --query 'ReplicationGroups[0].MemberClusters | length(@)' --output text | grep -v ^1$"

echo ""
echo "[ Backups ]"
check "Backup ran in last 25 hours" \
    "aws s3 ls s3://${S3_BUCKET}/n8n-backups/ | awk '\$1 >= \"'$(date -d '25 hours ago' -u +%Y-%m-%d)'\"' | grep -q postgres"
check "Encryption key in Secrets Manager" \
    "aws secretsmanager describe-secret --secret-id n8n/encryption-key"

echo ""
echo "[ Monitoring ]"
check "Prometheus scraping n8n" \
    "curl -sf http://prometheus:9090/api/v1/query?query=up{job='n8n'} | jq '.data.result[0].value[1]' | grep 1"
check "Alertmanager configured" \
    "curl -sf http://alertmanager:9093/api/v2/status | jq '.cluster.status' | grep ready"

echo ""
echo "Results: ${PASS} passed, ${FAIL} failed"
[ $FAIL -eq 0 ] && exit 0 || exit 1
```

---

## Common Mistakes

**1. Running main n8n and workers as root in Kubernetes**
Add `securityContext: runAsNonRoot: true` to prevent container privilege escalation.

**2. Shared PVC with ReadWriteOnce instead of ReadWriteMany**
Multiple main pods can't mount ReadWriteOnce volumes simultaneously. Use EFS (AWS), Filestore (GCP), or Azure Files with ReadWriteMany.

**3. SSO but no fallback admin access**
If your IdP goes down, you're locked out of n8n. Keep one local admin account with a strong password stored in a password manager.

**4. No pod disruption budget**
Without PDBs, `kubectl drain` during node maintenance can take down all main pods simultaneously.

**5. Horizontal scaling without KEDA or HPA**
Static replica counts mean you're either over-provisioned (wasting money) or under-provisioned (queues backing up). Use KEDA for queue-based autoscaling.

---

## Further Reading

- [n8n Kubernetes deployment guide](https://docs.n8n.io/hosting/installation/kubernetes/)
- [KEDA documentation](https://keda.sh/docs/)
- [ArgoCD getting started](https://argo-cd.readthedocs.io/en/stable/)
- [Terraform AWS modules](https://registry.terraform.io/modules/terraform-aws-modules)
- [External Secrets Operator](https://external-secrets.io/latest/)
- [n8n SAML SSO documentation](https://docs.n8n.io/user-management/saml/)
- [CloudNativePG — PostgreSQL operator for Kubernetes](https://cloudnative-pg.io/)
