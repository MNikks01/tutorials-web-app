# Module 15 -- Deployment

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-14 (AI Foundations through Production Systems)
> **Duration:** ~65 hours of study + projects
> **Goal:** Take your production-grade AI agent from localhost to the cloud. Learn Docker, Kubernetes, AWS/GCP/Azure deployment, CI/CD pipelines with eval gates, infrastructure as code, and zero-downtime deployment strategies. This is the module where your agent gets a real address on the internet, auto-scales under load, recovers from failures without human intervention, and deploys new versions while users are actively chatting with it.

---

## Why This Module Changes Everything

You have spent fourteen modules building a production-grade AI agent. It has RAG pipelines,
tool calling, multi-agent orchestration, observability, security, retries, circuit breakers,
caching, and queue-based architecture. It runs beautifully on your laptop.

**Now deploy it.**

Here is what happens:

You SSH into a VPS. You `git clone` your repo. You run `npm install`. It fails because the
server has Node 16 and you developed on Node 20. You fix that. You run `npm start`. It works.
You close your laptop. The SSH session dies. Your agent dies with it. You Google "how to keep
node running after SSH disconnect." You discover `pm2`. You install it. Your agent runs in the
background. You celebrate.

Three days later, your VPS runs out of memory. Your agent was loading a 2GB vector store into
memory, and the $5/month VPS has 1GB of RAM. You upgrade to 4GB. It works again.

A week later, you push a code update. You SSH in, `git pull`, `npm restart`. For 8 seconds,
your agent is completely down. Your three users notice. One of them was mid-conversation and
lost their entire context. You Google "zero-downtime deployment." You find 47 blog posts, each
recommending a different approach.

Two weeks later, your agent starts returning garbled responses. You check your code -- no changes.
You check your LLM provider -- working fine. You spend four hours debugging. It turns out someone
(you) accidentally set the `OPENAI_API_KEY` environment variable to your test key, which has a
$5 spending limit. The key ran out. Your fallback model kicked in. The fallback model was
configured with a system prompt from three versions ago. Everything is wrong but nothing threw
an error.

This is not deployment. This is babysitting.

Real deployment means:

- Your agent runs in a container that packages its exact environment, dependencies, and
  configuration. The same container runs on your laptop and in production. No "works on my
  machine" surprises.
- Your infrastructure is defined in code. You do not SSH into servers. You do not click buttons
  in the AWS console. You run `terraform apply` and your entire infrastructure materializes.
- Your CI/CD pipeline tests your code, runs your evals, builds your container, pushes it to a
  registry, deploys it to staging, runs integration tests, and promotes to production -- all
  triggered by a `git push`.
- Your deployment strategy ensures zero downtime. Users mid-conversation are not interrupted.
  New versions roll out gradually. If something breaks, it rolls back automatically.
- Your agent auto-scales. When 10 users are chatting, one container handles it. When 10,000
  users are chatting, Kubernetes spins up more containers. When traffic drops, it scales back
  down. You do not pay for idle servers.

**The MERN analogy:** You have deployed Express apps before. You have used Heroku, or Vercel,
or maybe even set up a VPS with Nginx. AI agent deployment is fundamentally harder because:

1. **Long-running requests.** Express handles a request in 50ms. An agent conversation turn
   might take 30 seconds with multiple LLM calls, tool executions, and retrieval steps. Your
   load balancer thinks the request timed out. Your health check thinks the server is dead.
   Your auto-scaler thinks it needs more instances.

2. **Stateful connections.** Express is stateless -- any instance can handle any request. An
   agent mid-conversation has state: conversation history, retrieved context, tool execution
   results. If the load balancer routes the next message to a different instance, that state
   is gone.

3. **High memory usage.** Express uses maybe 100MB. An agent with a loaded vector store, cached
   embeddings, and conversation buffers might use 2GB. Your Kubernetes pod memory limits, your
   container resource requests, your node instance types -- all need to account for this.

4. **External API dependencies.** Express talks to your database. An agent talks to OpenAI,
   Anthropic, Pinecone, a dozen tool APIs, and maybe your database too. Each external dependency
   is a deployment configuration item: API keys, endpoints, rate limits, timeouts. Managing these
   across dev/staging/production is a configuration nightmare without proper secrets management.

5. **Cost sensitivity.** A misconfigured Express app wastes a few dollars of server time. A
   misconfigured agent with no rate limiting and a retry loop can burn through $1,000 of API
   credits in an hour. Your deployment must include cost guardrails as a first-class concern.

This module teaches you how to handle all of it. By the end, you will have a fully automated
deployment pipeline that takes your agent from git commit to production in minutes, with eval
gates, auto-scaling, monitoring, and zero-downtime updates.

---

## Table of Contents

1. [Deployment Strategy for AI Agents](#1-deployment-strategy-for-ai-agents)
2. [Docker for AI Agents](#2-docker-for-ai-agents)
3. [Kubernetes Basics for AI](#3-kubernetes-basics-for-ai)
4. [AWS Deployment](#4-aws-deployment)
5. [GCP Deployment](#5-gcp-deployment)
6. [Azure Deployment](#6-azure-deployment)
7. [Serverless vs Containers](#7-serverless-vs-containers)
8. [CI/CD for AI Agents](#8-cicd-for-ai-agents)
9. [Infrastructure as Code](#9-infrastructure-as-code)
10. [Zero-Downtime Deployment](#10-zero-downtime-deployment)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Deployment Strategy for AI Agents

### How Agent Deployment Differs From Web App Deployment

You have deployed Express apps. The mental model is straightforward: stateless HTTP server,
database connection, maybe Redis for sessions. Horizontal scaling is trivial -- spin up more
instances behind a load balancer.

AI agents break this model in five fundamental ways:

```
WEB APP DEPLOYMENT vs AI AGENT DEPLOYMENT

Web App (Express/React):                AI Agent:
-----------------------------------     -----------------------------------
Request/response in ~50ms               Conversation turn takes 5-60 seconds
Stateless -- any instance works         Stateful -- conversation context matters
~100MB memory per instance              ~500MB-4GB memory per instance
1 external dependency (database)        5-15 external dependencies (LLMs, tools, vector DBs)
Predictable cost per request            10,000x cost variance per request ($0.001-$10)
Failure = 500 error, user retries       Failure = lost context, corrupted state, wasted $$$
Deploy = restart server                 Deploy = drain conversations, migrate state, restart
Health check = ping /health             Health check = verify LLM access, vector DB, tools
Secrets = DB password, JWT secret       Secrets = 10+ API keys, each with different rotation
Scaling trigger = CPU/memory            Scaling trigger = concurrent conversations + queue depth
Cold start = 2 seconds                  Cold start = 30 seconds (load models, warm caches)
```

### The Deployment Checklist

Before deploying any AI agent, you need answers to these questions:

```
AI AGENT DEPLOYMENT CHECKLIST

+------------------------------------------------------------------+
|  1. RUNTIME REQUIREMENTS                                         |
|     [ ] Node.js version pinned (not "latest")                    |
|     [ ] Memory requirements measured under load                  |
|     [ ] CPU requirements measured (embedding generation is heavy) |
|     [ ] Disk requirements for vector store / model files         |
|     [ ] GPU requirements (if running local models)               |
|                                                                  |
|  2. EXTERNAL DEPENDENCIES                                        |
|     [ ] All API keys identified and documented                   |
|     [ ] Rate limits per provider documented                      |
|     [ ] Fallback providers configured                            |
|     [ ] Timeout values set for each external call                |
|     [ ] Health check endpoints for each dependency               |
|                                                                  |
|  3. STATE MANAGEMENT                                             |
|     [ ] Conversation state storage (Redis/database)              |
|     [ ] Session affinity OR external state store                 |
|     [ ] Graceful connection draining on shutdown                 |
|     [ ] State migration strategy for deploys                     |
|                                                                  |
|  4. CONFIGURATION                                                |
|     [ ] Environment-specific configs (dev/staging/prod)          |
|     [ ] Secrets management solution chosen                       |
|     [ ] Feature flags for gradual rollout                        |
|     [ ] Model version pinning (not "latest")                     |
|                                                                  |
|  5. OBSERVABILITY                                                |
|     [ ] Logging configured for container environment             |
|     [ ] Metrics exposed (Prometheus format)                      |
|     [ ] Tracing configured (OpenTelemetry)                       |
|     [ ] Alerting rules defined                                   |
|     [ ] Cost tracking per request                                |
|                                                                  |
|  6. SCALING                                                      |
|     [ ] Auto-scaling metrics defined                             |
|     [ ] Minimum / maximum instance counts                        |
|     [ ] Connection draining timeout                              |
|     [ ] Queue-based backpressure configured                      |
+------------------------------------------------------------------+
```

### The Three Deployment Models

There are three fundamental ways to deploy an AI agent. Each has tradeoffs:

```
DEPLOYMENT MODELS FOR AI AGENTS

1. MONOLITHIC CONTAINER
   +--------------------------------------------------+
   |  Single Container                                 |
   |                                                   |
   |  +----------+  +----------+  +-----------+       |
   |  | Agent API |  | Worker   |  | Scheduler |       |
   |  +----------+  +----------+  +-----------+       |
   |        |             |              |              |
   |  +-----+-------------+--------------+------+      |
   |  |           Shared Memory / IPC            |      |
   |  +-----------------------------------------+      |
   +--------------------------------------------------+
   
   Pros: Simple to deploy, no network latency between components
   Cons: Cannot scale components independently, single point of failure
   Best for: MVPs, low-traffic agents, single-developer teams

2. MICROSERVICES
   +-------------+    +---------------+    +-----------+
   |  Agent API  |    |  LLM Gateway  |    |  Tool     |
   |  Container  |--->|  Container    |--->|  Server   |
   +-------------+    +---------------+    +-----------+
         |                   |                   |
   +-----+-------------------+-------------------+----+
   |                    Message Queue                   |
   +---------------------------------------------------+
         |                   |                   |
   +-------------+    +---------------+    +-----------+
   |  Eval       |    |  Vector DB    |    |  Cache    |
   |  Service    |    |  Service      |    |  Service  |
   +-------------+    +---------------+    +-----------+
   
   Pros: Independent scaling, isolated failures, team autonomy
   Cons: Complex, network latency, distributed debugging nightmare
   Best for: Large teams, high-traffic, complex agent architectures

3. HYBRID (Recommended for most teams)
   +--------------------------------------------------+
   |  Agent Container (API + Core Logic)               |
   |  +----------+  +----------+                       |
   |  | Agent API |  | Worker   |                      |
   |  +----------+  +----------+                       |
   +--------+---------+-------------------------------+
            |         |
   +--------+-+  +----+------+  +--------------------+
   |  Redis   |  |  Vector   |  |  External APIs     |
   |  (state) |  |  DB       |  |  (LLM, tools)      |
   | (managed)|  | (managed) |  |  (SaaS)            |
   +----------+  +-----------+  +--------------------+
   
   Pros: Simple core + managed infrastructure, good balance
   Cons: Vendor lock-in for managed services
   Best for: Small-to-medium teams, most production agents
```

---

## 2. Docker for AI Agents

### Why Docker Matters for Agents

You know Docker conceptually. You have maybe used it for local development with a database.
For AI agents, Docker is not optional -- it is the foundation of everything else in this module.

Here is why: An AI agent has more dependencies than any Express app you have built. Node.js
runtime, native modules for vector operations, Python bindings for some ML libraries,
configuration files, model files, environment variables, system libraries for PDF parsing or
image processing. Replicating this environment manually on a server is fragile. Docker makes
it reproducible.

### Dockerfile Best Practices for AI Agents

Let us build a Dockerfile step by step, starting with a naive version and improving it:

```dockerfile
# BAD: Naive Dockerfile -- DO NOT USE
FROM node:20
WORKDIR /app
COPY . .
RUN npm install
CMD ["node", "src/index.js"]
```

Problems with this:
- Uses `node:20` (full image = 1GB+). Massive attack surface, slow pulls.
- Copies everything including `node_modules`, `.git`, test files.
- Installs dev dependencies in production.
- No multi-stage build -- build tools stay in the final image.
- No health check -- orchestrator cannot tell if the agent is actually working.
- No non-root user -- runs as root (security risk).
- No resource awareness -- will try to use all available memory.

Here is the production version:

```dockerfile
# GOOD: Production Dockerfile for AI Agent
# ============================================

# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files first (Docker layer caching)
COPY package.json package-lock.json ./

# Install ALL dependencies (need dev deps for build)
RUN npm ci --ignore-scripts

# Copy source code
COPY src/ ./src/
COPY tsconfig.json ./

# Build TypeScript (if applicable)
RUN npm run build

# Prune dev dependencies
RUN npm prune --production

# Stage 2: Production
FROM node:20-alpine AS production

# Security: add non-root user
RUN addgroup -g 1001 -S agentuser && \
    adduser -S agentuser -u 1001

WORKDIR /app

# Install only production system dependencies
# (some vector DB clients need native libs)
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    && rm -rf /var/cache/apk/*

# Copy built application from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Copy configuration files
COPY config/ ./config/

# Set environment defaults
ENV NODE_ENV=production
ENV PORT=3000
ENV LOG_LEVEL=info
ENV LOG_FORMAT=json

# Memory configuration for Node.js
# Set to 75% of container memory limit
ENV NODE_OPTIONS="--max-old-space-size=1536"

# Health check -- verifies the agent can actually process requests
# Not just "is the server running" but "can it reach its dependencies"
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health/ready || exit 1

# Switch to non-root user
USER agentuser

# Expose the application port
EXPOSE 3000

# Use exec form to handle signals properly (graceful shutdown)
CMD ["node", "dist/index.js"]
```

### Understanding Each Decision

**Multi-stage build:** The builder stage has TypeScript compiler, dev dependencies, and build
tools. None of that goes into the production image. The final image is 200MB instead of 1.2GB.

**Alpine base:** `node:20-alpine` is ~180MB vs `node:20` at ~1GB. Less attack surface, faster
deploys.

**Layer caching:** `COPY package.json` before `COPY src/` means Docker caches the `npm ci`
layer. When you change source code but not dependencies, the build skips the slow npm install.

**HEALTHCHECK:** This is critical for AI agents. The health check does not just ping the server.
It calls `/health/ready`, which should verify:
- Server is accepting requests
- LLM provider is reachable
- Vector database is connected
- Redis (state store) is connected
- API keys are valid

```
DOCKER HEALTH CHECK FLOW

Container starts
      |
      v
+------------------+
| start-period:60s |  <-- Agent gets 60s to initialize
| (no checks run)  |      (load vector store, warm caches)
+------------------+
      |
      v
+------------------+
| interval: 30s    |  <-- Check every 30 seconds
+------------------+
      |
      v
+------------------+     +--------+     +-----------+
| GET /health/ready| --> | Pass?  | --> | Healthy   |
+------------------+     +--------+     +-----------+
                             |
                             No (3 times)
                             |
                             v
                        +-----------+
                        | Unhealthy |  <-- Orchestrator restarts container
                        +-----------+
```

### The Health Check Endpoint

```javascript
// src/health.js -- Production health check for AI agents

class HealthChecker {
  constructor(dependencies) {
    this.dependencies = dependencies;
    this.startTime = Date.now();
    this.checks = new Map();
  }

  async checkLLMProvider() {
    try {
      const start = Date.now();
      // Minimal API call to verify credentials and connectivity
      await this.dependencies.llm.chat.completions.create({
        model: 'gpt-4o-mini',  // cheapest model for health check
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
      });
      return {
        status: 'healthy',
        latency: Date.now() - start,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        code: error.status || 'UNKNOWN',
      };
    }
  }

  async checkVectorDB() {
    try {
      const start = Date.now();
      // Simple connectivity check
      await this.dependencies.vectorDB.listCollections();
      return {
        status: 'healthy',
        latency: Date.now() - start,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
      };
    }
  }

  async checkRedis() {
    try {
      const start = Date.now();
      await this.dependencies.redis.ping();
      return {
        status: 'healthy',
        latency: Date.now() - start,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
      };
    }
  }

  // Liveness: "Is the process running and not deadlocked?"
  // Should NEVER call external services.
  async liveness() {
    return {
      status: 'ok',
      uptime: Math.floor((Date.now() - this.startTime) / 1000),
      memory: process.memoryUsage(),
      pid: process.pid,
    };
  }

  // Readiness: "Can this instance handle requests right now?"
  // Checks all dependencies. Used by load balancer to route traffic.
  async readiness() {
    const results = {
      llm: await this.checkLLMProvider(),
      vectorDB: await this.checkVectorDB(),
      redis: await this.checkRedis(),
    };

    const allHealthy = Object.values(results).every(
      (r) => r.status === 'healthy'
    );

    return {
      status: allHealthy ? 'ready' : 'not_ready',
      checks: results,
      timestamp: new Date().toISOString(),
    };
  }
}

// Express routes
function registerHealthRoutes(app, dependencies) {
  const checker = new HealthChecker(dependencies);

  // Liveness probe -- Kubernetes uses this to know if the pod is alive
  app.get('/health/live', async (req, res) => {
    const result = await checker.liveness();
    res.status(200).json(result);
  });

  // Readiness probe -- Kubernetes uses this to know if the pod can take traffic
  app.get('/health/ready', async (req, res) => {
    const result = await checker.readiness();
    const statusCode = result.status === 'ready' ? 200 : 503;
    res.status(statusCode).json(result);
  });
}

module.exports = { HealthChecker, registerHealthRoutes };
```

### Docker Compose for Local Development

Your agent does not run alone. It needs Redis for state, a vector database for RAG, and
possibly a message queue. Docker Compose orchestrates all of them locally:

```yaml
# docker-compose.yml -- Local development environment for AI agent

version: '3.8'

services:
  # ===========================================
  # The AI Agent
  # ===========================================
  agent:
    build:
      context: .
      dockerfile: Dockerfile
      target: production
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - PORT=3000
      - LOG_LEVEL=debug
      - LOG_FORMAT=pretty

      # LLM Configuration
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
      - LLM_PRIMARY_PROVIDER=openai
      - LLM_FALLBACK_PROVIDER=anthropic
      - LLM_PRIMARY_MODEL=gpt-4o
      - LLM_FALLBACK_MODEL=claude-sonnet-4-20250514

      # Vector DB
      - VECTOR_DB_URL=http://qdrant:6333
      - VECTOR_DB_COLLECTION=agent-knowledge

      # Redis
      - REDIS_URL=redis://redis:6379

      # Queue
      - QUEUE_URL=redis://redis:6379
      - QUEUE_PREFIX=agent-jobs

    depends_on:
      redis:
        condition: service_healthy
      qdrant:
        condition: service_healthy
    volumes:
      - ./src:/app/src:ro          # Mount source for hot reload in dev
      - ./config:/app/config:ro
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/health/live"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 30s
    deploy:
      resources:
        limits:
          memory: 2G
          cpus: '1.0'
        reservations:
          memory: 512M
          cpus: '0.25'
    restart: unless-stopped

  # ===========================================
  # Redis -- State Store + Message Queue
  # ===========================================
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: >
      redis-server
      --maxmemory 256mb
      --maxmemory-policy allkeys-lru
      --appendonly yes
      --appendfsync everysec
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 512M

  # ===========================================
  # Qdrant -- Vector Database
  # ===========================================
  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"   # REST API
      - "6334:6334"   # gRPC
    volumes:
      - qdrant-data:/qdrant/storage
    environment:
      - QDRANT__SERVICE__GRPC_PORT=6334
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:6333/healthz"]
      interval: 10s
      timeout: 5s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 1G

volumes:
  redis-data:
    driver: local
  qdrant-data:
    driver: local
```

### The .dockerignore File

Just as important as the Dockerfile:

```
# .dockerignore -- Keep your image lean
node_modules
npm-debug.log*
.git
.gitignore
.env
.env.*
docker-compose*.yml
Dockerfile*
README.md
docs/
tests/
coverage/
.nyc_output
.vscode
.idea
*.md
LICENSE
.github/
scripts/
data/
*.log
```

### Environment Variables and Secrets

**Never bake secrets into your Docker image.** This is a cardinal rule:

```
SECRET MANAGEMENT IN DOCKER

BAD (secrets baked into image):
+--------------------------------------------------+
| Docker Image                                      |
|                                                   |
| ENV OPENAI_API_KEY=sk-abc123...     <-- LEAKED!   |
| ENV DB_PASSWORD=hunter2             <-- LEAKED!   |
|                                                   |
| Anyone who pulls this image gets your secrets.    |
| Your secrets are in every Docker layer cache.     |
| Your secrets are in your CI/CD logs.              |
+--------------------------------------------------+

GOOD (secrets injected at runtime):
+--------------------------------------------------+
| Docker Image                                      |
|                                                   |
| ENV OPENAI_API_KEY=""    <-- placeholder only     |
| ENV DB_PASSWORD=""       <-- placeholder only     |
|                                                   |
+--------------------------------------------------+
          |
          | docker run --env-file .env
          | OR
          | Kubernetes Secret mount
          | OR
          | AWS Secrets Manager injection
          v
+--------------------------------------------------+
| Running Container                                 |
|                                                   |
| OPENAI_API_KEY=sk-abc123...   <-- injected at     |
| DB_PASSWORD=hunter2           <-- runtime only    |
|                                                   |
| Secrets exist only in memory.                     |
| Never persisted to disk or image layers.          |
+--------------------------------------------------+
```

### Docker Build Pipeline

```
DOCKER BUILD AND DEPLOY PIPELINE

Developer pushes code
        |
        v
+-------------------+
| Git Repository    |
| (GitHub/GitLab)   |
+-------------------+
        |
        | Webhook triggers CI
        v
+-------------------+
| CI Runner         |
| (GitHub Actions)  |
+-------------------+
        |
        | Step 1: Lint + Unit Tests
        v
+-------------------+
| npm run lint      |
| npm run test      |
+-------------------+
        |
        | Step 2: Build Docker Image
        v
+-------------------+
| docker build      |
| --tag agent:v1.2  |
| --tag agent:latest|
+-------------------+
        |
        | Step 3: Run eval suite inside container
        v
+-------------------+
| docker run        |
| agent:v1.2        |
| npm run eval      |
| (eval score must  |
|  be >= threshold) |
+-------------------+
        |
        | Step 4: Push to container registry
        v
+-------------------+
| docker push       |
| ECR / GCR / ACR   |
| / Docker Hub      |
+-------------------+
        |
        | Step 5: Deploy to staging
        v
+-------------------+
| kubectl apply     |
| OR                |
| aws ecs update    |
| OR                |
| gcloud run deploy |
+-------------------+
        |
        | Step 6: Integration tests on staging
        v
+-------------------+
| Smoke tests pass? |
+-------------------+
        |
        | Step 7: Promote to production
        v
+-------------------+
| Production deploy |
| (canary/blue-green|
|  /rolling update) |
+-------------------+
```

---

## 3. Kubernetes Basics for AI

### Why Kubernetes for AI Agents

You might wonder: "Do I really need Kubernetes? I just have one agent." Fair question. Here
is the decision framework:

```
DO YOU NEED KUBERNETES?

                        +------------------+
                        | How many agents  |
                        | / microservices? |
                        +------------------+
                               |
                    +----------+---------+
                    |                    |
                  1-2                  3+
                    |                    |
              +-----+-----+        +----+----+
              | Traffic?   |        | Use K8s |
              +-----+------+        +---------+
                    |
             +------+------+
             |             |
          < 1000       > 1000
          req/min      req/min
             |             |
        +----+----+   +----+----+
        | Single  |   | Use K8s |
        | server  |   | or ECS  |
        | or      |   +---------+
        | Cloud   |
        | Run     |
        +---------+
```

For learning purposes, we cover Kubernetes because:
1. It is the industry standard for container orchestration.
2. Every major cloud offers managed Kubernetes (EKS, GKE, AKS).
3. Once you know K8s, you understand the concepts behind every other orchestrator.
4. AI agents benefit significantly from K8s features: auto-scaling, rolling updates,
   health checks, resource management, and secrets handling.

### Core Concepts Mapped to Your Experience

```
KUBERNETES CONCEPTS -- MERN DEVELOPER TRANSLATION

K8s Concept       | What You Already Know           | AI Agent Context
------------------|---------------------------------|---------------------------
Pod               | One running container           | One instance of your agent
                  | (like one pm2 process)          |
                  |                                 |
Deployment        | pm2 ecosystem config that       | "Run 3 copies of my agent,
                  | says "run 3 instances"          |  keep them running"
                  |                                 |
Service           | Nginx reverse proxy that        | Internal load balancer
                  | routes to your app instances    | for your agent pods
                  |                                 |
Ingress           | Nginx server block with         | External entry point with
                  | SSL and domain routing          | TLS termination
                  |                                 |
ConfigMap         | .env file mounted into          | Non-secret configuration
                  | the container                   | (model names, feature flags)
                  |                                 |
Secret            | .env file but encrypted         | API keys, DB passwords
                  |                                 |
HPA               | pm2's cluster mode that         | Auto-scale pods based on
                  | auto-forks based on CPU         | CPU, memory, or custom metrics
                  |                                 |
PersistentVolume  | Mounted disk for MongoDB        | Storage for vector DB data,
                  | data directory                  | model files, caches
                  |                                 |
Namespace         | Separate MongoDB databases      | Isolation between
                  | for different environments      | staging / production
```

### Kubernetes Architecture for AI Agents

```
KUBERNETES CLUSTER -- AI AGENT DEPLOYMENT

+================================================================+
|  KUBERNETES CLUSTER                                             |
|                                                                 |
|  +-----------------------------------------------------------+ |
|  |  NAMESPACE: ai-agent-prod                                  | |
|  |                                                            | |
|  |  +--------+  +--------+  +--------+                       | |
|  |  | Agent  |  | Agent  |  | Agent  |   <-- Deployment      | |
|  |  | Pod 1  |  | Pod 2  |  | Pod 3  |       (3 replicas)    | |
|  |  | 2GB RAM|  | 2GB RAM|  | 2GB RAM|                       | |
|  |  +---+----+  +---+----+  +---+----+                       | |
|  |      |            |            |                           | |
|  |  +---+------------+------------+---+                       | |
|  |  |     Agent Service (ClusterIP)   |                       | |
|  |  |     Load balances across pods   |                       | |
|  |  +----------------+----------------+                       | |
|  |                   |                                        | |
|  |  +----------------+----------------+                       | |
|  |  |        Ingress Controller       |                       | |
|  |  |   agent.yourdomain.com -> :443  |                       | |
|  |  +---------------------------------+                       | |
|  |                                                            | |
|  |  +------------------+  +------------------+                | |
|  |  | Redis StatefulSet|  | Qdrant           |                | |
|  |  | (State Store)    |  | StatefulSet      |                | |
|  |  | PV: 10GB SSD     |  | PV: 50GB SSD     |                | |
|  |  +------------------+  +------------------+                | |
|  |                                                            | |
|  |  +------------------+  +------------------+                | |
|  |  | ConfigMap        |  | Secrets          |                | |
|  |  | - model config   |  | - OPENAI_KEY     |                | |
|  |  | - feature flags  |  | - ANTHROPIC_KEY  |                | |
|  |  | - prompt versions|  | - REDIS_PASSWORD |                | |
|  |  +------------------+  +------------------+                | |
|  |                                                            | |
|  |  +--------------------------------------------------+     | |
|  |  | HPA (Horizontal Pod Autoscaler)                   |     | |
|  |  | Scale agent pods: min=2, max=10                   |     | |
|  |  | Trigger: CPU > 70% OR memory > 80%                |     | |
|  |  |          OR custom: queue_depth > 50              |     | |
|  |  +--------------------------------------------------+     | |
|  +------------------------------------------------------------+ |
+==================================================================+
```

### Handling Long-Running Requests in Kubernetes

AI agents have requests that take 10-60 seconds. Kubernetes defaults assume requests complete
in milliseconds. You must configure timeouts at every layer:

```
TIMEOUT CONFIGURATION FOR LONG-RUNNING AGENT REQUESTS

Client (browser)
    | timeout: 120s
    v
Ingress Controller (Nginx)
    | proxy-read-timeout: 120s
    | proxy-send-timeout: 120s
    v
Service (ClusterIP)
    | sessionAffinity: ClientIP     <-- Sticky sessions for stateful agents
    | sessionAffinityConfig:
    |   timeoutSeconds: 3600        <-- 1 hour session affinity
    v
Pod (Agent Container)
    | server.timeout: 120000ms      <-- Express/Fastify server timeout
    | keepAliveTimeout: 65000ms     <-- Must be > load balancer idle timeout
    v
External API Call (OpenAI/Anthropic)
    | per-call timeout: 60s
    | total operation timeout: 90s
```

### Pod Disruption Budgets

When Kubernetes needs to restart pods (node maintenance, scaling down, updates), it should
not kill all your agent pods at once. A Pod Disruption Budget (PDB) prevents this:

```
POD DISRUPTION BUDGET

Without PDB:
  Pod 1: [TERMINATED]    Users mid-conversation: DROPPED
  Pod 2: [TERMINATED]    Users mid-conversation: DROPPED
  Pod 3: [TERMINATED]    Agent: COMPLETELY DOWN
  New Pod 1: [Starting...]
  New Pod 2: [Starting...]
  New Pod 3: [Starting...]

With PDB (maxUnavailable: 1):
  Pod 1: [TERMINATED]    Users on Pod 1: reconnect to Pod 2 or 3
  Pod 2: [RUNNING]       Users on Pod 2: unaffected
  Pod 3: [RUNNING]       Users on Pod 3: unaffected
  New Pod 1: [Ready]     Now Pod 2 can be terminated
  Pod 2: [TERMINATED]
  ...and so on
```

---

## 4. AWS Deployment

### ECS/Fargate -- The Container Service for Teams Who Do Not Want Kubernetes

If Kubernetes feels like overkill, AWS ECS with Fargate is the sweet spot. You define tasks
(containers), services (how many to run), and Fargate handles the underlying servers.

```
AWS ECS/FARGATE ARCHITECTURE FOR AI AGENT

+================================================================+
|  AWS ACCOUNT                                                    |
|                                                                 |
|  +----------------------------------------------------------+  |
|  |  VPC (10.0.0.0/16)                                       |  |
|  |                                                           |  |
|  |  +-------------------------+  +------------------------+  |  |
|  |  | Public Subnet           |  | Public Subnet          |  |  |
|  |  | (10.0.1.0/24)          |  | (10.0.2.0/24)         |  |  |
|  |  |                        |  |                        |  |  |
|  |  | +--------------------+ |  | +--------------------+ |  |  |
|  |  | | ALB               | |  | | NAT Gateway        | |  |  |
|  |  | | (Application Load | |  | |                    | |  |  |
|  |  | |  Balancer)        | |  | +--------------------+ |  |  |
|  |  | +--------------------+ |  |                        |  |  |
|  |  +----------+-------------+  +------------------------+  |  |
|  |             |                                             |  |
|  |  +----------+-------------------------------------------+|  |
|  |  | Private Subnets                                      ||  |
|  |  |                                                      ||  |
|  |  |  +------------------+  +------------------+          ||  |
|  |  |  | ECS Fargate Task |  | ECS Fargate Task |          ||  |
|  |  |  | (Agent)          |  | (Agent)          |          ||  |
|  |  |  | 2 vCPU, 4GB RAM  |  | 2 vCPU, 4GB RAM  |          ||  |
|  |  |  +------------------+  +------------------+          ||  |
|  |  |                                                      ||  |
|  |  |  +------------------+  +------------------+          ||  |
|  |  |  | ElastiCache      |  | OpenSearch       |          ||  |
|  |  |  | (Redis)          |  | (Vector Search)  |          ||  |
|  |  |  +------------------+  +------------------+          ||  |
|  |  +------------------------------------------------------+|  |
|  |                                                           |  |
|  |  +------------------------+  +-------------------------+  |  |
|  |  | SQS Queue              |  | Secrets Manager         |  |  |
|  |  | (Async Agent Tasks)    |  | (API Keys)              |  |  |
|  |  +------------------------+  +-------------------------+  |  |
|  |                                                           |  |
|  |  +------------------------+  +-------------------------+  |  |
|  |  | CloudWatch             |  | S3                       |  |  |
|  |  | (Logs + Metrics)       |  | (Document Storage)       |  |  |
|  |  +------------------------+  +-------------------------+  |  |
|  +-----------------------------------------------------------+  |
+==================================================================+
```

### Lambda Limitations for AI Agents

AWS Lambda seems attractive -- no servers, pay per invocation. But it has critical limitations
for agents:

```
AWS LAMBDA vs AI AGENTS -- WHY IT MOSTLY DOES NOT WORK

Lambda Constraint        | AI Agent Reality            | Impact
-------------------------|-----------------------------|---------------------------
15-minute max timeout    | Agent tasks can take 20+min | HARD LIMIT -- cannot extend
10GB max memory          | Usually fine                | OK for most agents
6MB response payload     | Streaming responses can     | PROBLEMATIC -- need API
                         | exceed this                 | Gateway WebSocket
Cold start: 1-3 seconds  | Unacceptable for chat UX    | Users see delay on first msg
No persistent connections| Need WebSocket for streaming| REQUIRES API Gateway + Lambda
No local state           | Every invocation is fresh   | Must externalize ALL state
Ephemeral /tmp (10GB)    | Cannot persist vector DB    | Must use external vector DB
Concurrent exec limits   | Default: 1000 per region   | Can hit limits under load

VERDICT:
- Lambda works for: Simple, short agent tasks (< 15 min), async processing via SQS
- Lambda fails for: Conversational agents, streaming, long reasoning chains
- Workaround: Use Lambda for the API layer + SQS + ECS for the agent worker
```

### The SQS + ECS Pattern for Async Agents

```
ASYNC AGENT PROCESSING WITH SQS

User Request Flow:
                                                  
  Client --> API Gateway --> Lambda --> SQS Queue --> ECS Worker (Agent)
    ^                                    |               |
    |                                    |               v
    +---- WebSocket/SSE <--- DynamoDB <--+--- Results + Status Updates

Step-by-step:
1. Client sends request via API Gateway
2. Lambda validates request, creates job in DynamoDB, pushes to SQS
3. Lambda returns job ID immediately (< 100ms response)
4. ECS worker polls SQS, picks up the job
5. Worker runs agent (may take 30 seconds to 5 minutes)
6. Worker streams status updates to DynamoDB
7. Client polls or receives WebSocket updates
8. Worker writes final result to DynamoDB
9. Client retrieves result

Why this works for agents:
- No timeout issues -- ECS worker can run for hours
- Backpressure -- SQS queue buffers load spikes
- Retry -- SQS dead letter queue catches failures
- Cost -- ECS worker only runs when there are jobs (with auto-scaling)
- Monitoring -- Every job is tracked in DynamoDB
```

### AWS Cost Estimates

```
AWS MONTHLY COST ESTIMATE -- AI AGENT (1000 daily active users)

Service                 | Configuration              | Monthly Cost
------------------------|----------------------------|-------------
ECS Fargate             | 2 tasks, 2 vCPU, 4GB each | ~$140
                        | (running 24/7)             |
ALB                     | Application Load Balancer  | ~$25
ElastiCache (Redis)     | cache.t3.micro             | ~$15
SQS                     | ~100K messages/day         | ~$5
Secrets Manager         | 10 secrets                 | ~$4
CloudWatch              | Logs + Metrics + Alarms    | ~$30
ECR                     | Container registry (5GB)   | ~$1
S3                      | Document storage (50GB)    | ~$2
NAT Gateway             | Data transfer              | ~$35
Route53                 | DNS                        | ~$1
ACM                     | SSL certificate            | Free
                        |                            |
TOTAL INFRASTRUCTURE    |                            | ~$260/month
                        |                            |
LLM API COSTS           | ~10K conversations/month   | ~$500-2000
(OpenAI/Anthropic)      | (varies by complexity)     |
                        |                            |
TOTAL                   |                            | ~$760-2260/month

NOTE: LLM API costs typically dominate. Infrastructure is the smaller part.
The Fargate cost drops significantly with Spot instances (~60% savings)
and auto-scaling to zero during low-traffic hours.
```

---

## 5. GCP Deployment

### Cloud Run -- The Best Fit for Most AI Agents

Google Cloud Run is arguably the best serverless container platform for AI agents:

```
WHY CLOUD RUN WORKS WELL FOR AI AGENTS

Feature                  | Cloud Run                  | vs Lambda        | vs ECS
-------------------------|----------------------------|------------------|--------
Max request timeout      | 60 minutes                 | 15 minutes       | No limit
Max memory               | 32 GB                      | 10 GB            | No limit
Min instances            | Configurable (avoid cold)  | No control       | Always on
Concurrency per instance | Up to 1000                 | 1 (or up to 10)  | N/A
Container support        | Any Docker container       | Runtime-specific | Any
WebSocket support        | Yes (with streaming)       | Via API GW only  | Yes
Scale to zero            | Yes                        | Yes              | No (min 1)
Cold start               | 2-10 seconds               | 1-3 seconds      | N/A
Pricing                  | Per request + CPU time     | Per invocation   | Per hour

Cloud Run is the sweet spot:
- Long enough timeout for complex agent tasks (60 min vs Lambda's 15 min)
- Scale to zero when no traffic (unlike ECS which has minimum tasks)
- Real container support (not a custom runtime like Lambda)
- WebSocket support for streaming responses
- Generous free tier for development
```

### Cloud Run Deployment

```
GCP CLOUD RUN ARCHITECTURE

                    +------------------+
                    | Cloud Load       |
                    | Balancer + CDN   |
                    +--------+---------+
                             |
                    +--------+---------+
                    | Cloud Run        |
                    | Service          |
                    |                  |
                    | Min instances: 1 |
                    | Max instances: 10|
                    | Memory: 4GB      |
                    | CPU: 2           |
                    | Timeout: 300s    |
                    | Concurrency: 80  |
                    +--------+---------+
                             |
              +--------------+--------------+
              |              |              |
     +--------+---+  +------+-----+  +-----+------+
     | Cloud       |  | Memorystore |  | Cloud      |
     | Storage     |  | (Redis)     |  | Firestore  |
     | (Documents) |  | (State)     |  | (History)  |
     +-------------+  +-------------+  +------------+
              |
     +--------+---+
     | Vertex AI   |
     | (Embeddings |
     |  + optional |
     |  LLM)       |
     +-------------+
```

### GKE for Larger Deployments

When your agent system grows beyond what Cloud Run handles (multiple interdependent services,
custom networking, GPU workloads), Google Kubernetes Engine (GKE) is the natural next step.
The Kubernetes concepts from Section 3 apply directly. GKE Autopilot mode eliminates node
management -- you just deploy pods and Google handles the rest.

### Pub/Sub for Async Agent Processing

```
GCP PUB/SUB ASYNC PATTERN

Producer (API)              Pub/Sub Topic              Subscriber (Worker)
+-----------+              +-----------+              +-------------+
|           |   publish    |           |   push/pull  |             |
| Cloud Run |  -------->   |  agent-   |  --------->  | Cloud Run   |
| (API)     |              |  tasks    |              | (Worker)    |
|           |              |           |              |             |
+-----------+              +-----------+              +------+------+
                                |                            |
                                |                     +------+------+
                           +----+-----+               | Process     |
                           | Dead     |               | agent task  |
                           | Letter   |               | (5s - 60min)|
                           | Topic    |               +------+------+
                           +----------+                      |
                                                      +------+------+
                                                      | Write result|
                                                      | to Firestore|
                                                      +-------------+
```

---

## 6. Azure Deployment

### Azure Container Apps

Azure Container Apps is Microsoft's answer to Cloud Run -- serverless containers with
Kubernetes under the hood but none of the complexity:

```
AZURE CONTAINER APPS ARCHITECTURE

+================================================================+
|  AZURE SUBSCRIPTION                                             |
|                                                                 |
|  +----------------------------------------------------------+  |
|  |  Container Apps Environment                               |  |
|  |  (Managed Kubernetes -- you never see it)                 |  |
|  |                                                           |  |
|  |  +------------------+  +------------------+               |  |
|  |  | Container App:   |  | Container App:   |               |  |
|  |  | agent-api        |  | agent-worker     |               |  |
|  |  |                  |  |                  |               |  |
|  |  | Scale: 1-10      |  | Scale: 0-5       |               |  |
|  |  | (HTTP trigger)   |  | (Queue trigger)  |               |  |
|  |  +--------+---------+  +--------+---------+               |  |
|  |           |                      |                        |  |
|  +-----------|----------------------|------------------------+  |
|              |                      |                           |
|  +-----------+--+  +---------------++  +---------------------+  |
|  | Azure Cache  |  | Azure Service  |  | Azure OpenAI       |  |
|  | for Redis    |  | Bus (Queue)    |  | (GPT-4, embeddings) |  |
|  +--------------+  +----------------+  +---------------------+  |
|                                                                 |
|  +--------------+  +----------------+  +---------------------+  |
|  | Azure AI     |  | Azure Key      |  | Azure Cosmos DB    |  |
|  | Search       |  | Vault          |  | (State + History)  |  |
|  | (Vector)     |  | (Secrets)      |  |                    |  |
|  +--------------+  +----------------+  +---------------------+  |
+==================================================================+
```

### Azure OpenAI Integration

Azure OpenAI offers the same models as OpenAI but hosted in your Azure subscription. This
matters for enterprise deployments where data cannot leave certain regions:

```
AZURE OPENAI vs OPENAI API

Feature              | OpenAI API              | Azure OpenAI
---------------------|-------------------------|---------------------------
Data residency       | US (mostly)             | Your chosen Azure region
SLA                  | Best effort             | 99.9% uptime SLA
Network              | Public internet         | Private endpoint (VNet)
Compliance           | SOC2, GDPR              | SOC2, GDPR, HIPAA, FedRAMP
Rate limits          | Per API key             | Per deployment, adjustable
Content filtering    | Basic                   | Configurable, enterprise
Model availability   | Day 1                   | Weeks/months after OpenAI
Pricing              | Pay-as-you-go           | Same + commitment discounts
API compatibility    | Native                  | 99% compatible (different base URL)
```

The API is nearly identical. Switching requires changing the base URL and authentication:

```javascript
// OpenAI direct
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Azure OpenAI -- same SDK, different config
const openai = new OpenAI({
  apiKey: process.env.AZURE_OPENAI_API_KEY,
  baseURL: `https://${process.env.AZURE_OPENAI_ENDPOINT}.openai.azure.com/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT}`,
  defaultQuery: { 'api-version': '2024-02-01' },
  defaultHeaders: { 'api-key': process.env.AZURE_OPENAI_API_KEY },
});
```

### Azure Service Bus for Async

Azure Service Bus is the equivalent of SQS/Pub/Sub. It supports topics with subscriptions
(like Pub/Sub) and queues (like SQS), plus sessions for ordered processing -- useful when
agent conversation messages must be processed in order.

---

## 7. Serverless vs Containers

### The Decision Framework

This is one of the most common architecture decisions you will make. Here is a structured
way to think about it:

```
SERVERLESS vs CONTAINERS -- DECISION FRAMEWORK FOR AI AGENTS

                        +---------------------+
                        | What type of agent?  |
                        +---------------------+
                                |
                 +--------------+--------------+
                 |                             |
          Conversational                  Task-based
          (chat, streaming)               (batch, async)
                 |                             |
          +------+------+              +------+------+
          | Containers  |              | How long    |
          | (Cloud Run, |              | per task?   |
          |  ECS, K8s)  |              +------+------+
          +-------------+                     |
                                   +----------+----------+
                                   |                     |
                              < 15 minutes          > 15 minutes
                                   |                     |
                            +------+------+       +------+------+
                            | Serverless  |       | Containers  |
                            | OK (Lambda, |       | Required    |
                            | Cloud Func) |       | (ECS, K8s,  |
                            +-------------+       | Cloud Run)  |
                                                  +-------------+
```

### Detailed Comparison

```
SERVERLESS vs CONTAINERS -- FULL COMPARISON

Dimension          | Serverless (Lambda/Cloud Func) | Containers (ECS/K8s/Cloud Run)
-------------------|-------------------------------|--------------------------------
Startup time       | Cold: 1-10s, Warm: <100ms     | Always running: <1ms
                   | Kills chat UX on first msg    | Consistent response times
                   |                               |
Max execution      | Lambda: 15min                 | Unlimited
                   | Cloud Functions: 60min        | (Cloud Run: 60min per request)
                   |                               |
Memory             | Lambda: 10GB                  | As much as the host has
                   | Cloud Functions: 32GB         | Typically 2-16GB per container
                   |                               |
Streaming          | Requires API Gateway WebSocket| Native HTTP streaming
                   | Complex setup                 | Works out of the box
                   |                               |
State              | Must externalize everything   | Can keep warm state in memory
                   | Every invocation is fresh     | (with sticky sessions)
                   |                               |
Cost at low        | Near zero (pay per invoke)    | Minimum: ~$30-50/month
traffic            | Great for side projects       | (1 always-on container)
                   |                               |
Cost at high       | Can get expensive             | More predictable
traffic            | ($0.20 per 1M invocations     | (fixed container cost +
                   |  + compute time)              |  auto-scaling)
                   |                               |
Scaling            | Instant (new instances per    | Slower (30s-2min to spin up
                   | request)                      | new containers)
                   |                               |
Debugging          | Hard (distributed, ephemeral) | Easier (can SSH into container,
                   | CloudWatch Logs only          | persistent logs, remote debug)
                   |                               |
Dependencies       | Layer-based, size limits      | Full Docker image, no limits
                   | Lambda: 250MB unzipped        | Pack whatever you need
                   |                               |
GPU                | Not available                 | Available on K8s/ECS
                   |                               | (for local model inference)

RECOMMENDATION FOR AI AGENTS:
- Side project / learning: Cloud Run (scale to zero, generous free tier)
- Startup / small team: ECS Fargate or Cloud Run (managed, simple)
- Enterprise / complex: Kubernetes (EKS/GKE/AKS)
- Async task processing: Lambda/Cloud Functions + Queue (SQS/Pub/Sub)
```

---

## 8. CI/CD for AI Agents

### Why Agent CI/CD Is Different

Standard CI/CD pipeline: lint, test, build, deploy. Agent CI/CD adds a critical step that
does not exist in traditional software: **evaluation gates.**

An agent can pass all unit tests and integration tests and still be broken. Why? Because
the LLM provider updated their model, or your prompt regressed, or your RAG retrieval is
returning slightly different results. Traditional tests do not catch these. Evals do.

```
TRADITIONAL CI/CD vs AI AGENT CI/CD

Traditional:
  Code --> Lint --> Unit Test --> Build --> Deploy
  
  If tests pass, code is correct. Done.

AI Agent:
  Code --> Lint --> Unit Test --> Build --> EVAL --> Deploy
                                            |
                                            v
                                     +------+------+
                                     | Run agent   |
                                     | against 50  |
                                     | test cases  |
                                     |             |
                                     | Score: 87%  |
                                     | Threshold:  |
                                     | 85%         |
                                     +------+------+
                                            |
                                     +------+------+
                                     | Pass? --+   |
                                     |    Yes  |No |
                                     |    |    |   |
                                     |    v    v   |
                                     | Deploy FAIL |
                                     +-------------+

Why evals matter:
- Unit tests verify YOUR code works.
- Evals verify THE AGENT works (code + model + prompts + retrieval).
- A code change that passes unit tests can degrade agent quality.
- A model update (by the provider) can degrade agent quality with NO code change.
```

### CI/CD Pipeline With Eval Gates

```
FULL CI/CD PIPELINE FOR AI AGENT

+--------+     +---------+     +---------+     +---------+
| Push   | --> | Lint +  | --> | Build   | --> | Push to |
| to Git |     | Unit    |     | Docker  |     | Registry|
|        |     | Tests   |     | Image   |     | (ECR)   |
+--------+     +---------+     +---------+     +---------+
                                                    |
                                                    v
+------------+     +----------+     +----------+    |
| Production | <-- | Staging  | <-- | Deploy   | <--+
| (canary    |     | Smoke    |     | to       |
|  deploy)   |     | Tests    |     | Staging  |
+-----+------+     +-----+----+     +----------+
      |                  |
      v                  v
+-----+------+     +-----+----+
| Monitor    |     | EVAL     |
| canary     |     | GATE     |
| (15 min)   |     |          |
+-----+------+     | Score    |
      |            | >= 85%?  |
      v            +-----+----+
+-----+------+          |
| Full       |     Yes --+-- No
| rollout    |     |         |
| OR rollback|     v         v
+------------+   Deploy    Block
                 to prod   + Alert
```

### GitHub Actions Pipeline

```yaml
# .github/workflows/deploy-agent.yml
# Complete CI/CD pipeline for AI agent deployment

name: Deploy AI Agent

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  AWS_REGION: us-east-1
  ECR_REPOSITORY: ai-agent
  ECS_CLUSTER: ai-agent-cluster
  ECS_SERVICE: ai-agent-service
  EVAL_THRESHOLD: 85

jobs:
  # ============================================
  # Job 1: Lint and Unit Tests
  # ============================================
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - run: npm ci

      - name: Lint
        run: npm run lint

      - name: Unit Tests
        run: npm run test -- --coverage
        env:
          NODE_ENV: test

      - name: Upload Coverage
        uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/

  # ============================================
  # Job 2: Build Docker Image
  # ============================================
  build:
    needs: test
    runs-on: ubuntu-latest
    outputs:
      image-tag: ${{ steps.meta.outputs.tags }}
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Docker Meta
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ steps.login-ecr.outputs.registry }}/${{ env.ECR_REPOSITORY }}
          tags: |
            type=sha,prefix=
            type=ref,event=branch
            type=raw,value=latest,enable={{is_default_branch}}

      - name: Build and Push
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  # ============================================
  # Job 3: Eval Gate (AI Agent-specific)
  # ============================================
  eval:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Login to ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Run Agent Evals
        id: eval
        run: |
          # Pull the image we just built
          docker pull ${{ needs.build.outputs.image-tag }}
          
          # Start the agent with test configuration
          docker compose -f docker-compose.eval.yml up -d
          
          # Wait for agent to be ready
          echo "Waiting for agent to be ready..."
          for i in {1..30}; do
            if curl -s http://localhost:3000/health/ready | grep -q '"ready"'; then
              echo "Agent is ready"
              break
            fi
            sleep 2
          done
          
          # Run eval suite
          echo "Running eval suite..."
          npm run eval -- --output eval-results.json
          
          # Parse results
          SCORE=$(jq '.overall_score' eval-results.json)
          echo "Eval score: $SCORE%"
          echo "score=$SCORE" >> $GITHUB_OUTPUT
          
          # Cleanup
          docker compose -f docker-compose.eval.yml down
        env:
          OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY_EVAL }}
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY_EVAL }}

      - name: Check Eval Threshold
        run: |
          SCORE=${{ steps.eval.outputs.score }}
          echo "Score: $SCORE%, Threshold: ${{ env.EVAL_THRESHOLD }}%"
          if (( $(echo "$SCORE < ${{ env.EVAL_THRESHOLD }}" | bc -l) )); then
            echo "EVAL GATE FAILED: Score $SCORE% is below threshold ${{ env.EVAL_THRESHOLD }}%"
            exit 1
          fi
          echo "EVAL GATE PASSED"

      - name: Upload Eval Results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: eval-results
          path: eval-results.json

  # ============================================
  # Job 4: Deploy to Staging
  # ============================================
  deploy-staging:
    needs: [build, eval]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Deploy to ECS Staging
        run: |
          aws ecs update-service \
            --cluster ${{ env.ECS_CLUSTER }}-staging \
            --service ${{ env.ECS_SERVICE }} \
            --force-new-deployment \
            --desired-count 1

      - name: Wait for Deployment
        run: |
          aws ecs wait services-stable \
            --cluster ${{ env.ECS_CLUSTER }}-staging \
            --services ${{ env.ECS_SERVICE }}

      - name: Smoke Tests on Staging
        run: |
          # Basic health check
          curl -f https://staging-agent.yourdomain.com/health/ready
          
          # Basic agent interaction test
          RESPONSE=$(curl -s -X POST https://staging-agent.yourdomain.com/chat \
            -H "Content-Type: application/json" \
            -d '{"message": "Hello, this is a smoke test. Respond with OK."}')
          
          echo "Smoke test response: $RESPONSE"
          echo "$RESPONSE" | grep -q "OK" || exit 1

  # ============================================
  # Job 5: Deploy to Production (Canary)
  # ============================================
  deploy-production:
    needs: deploy-staging
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Canary Deploy (10% traffic)
        run: |
          # Update task definition with new image
          # Deploy as canary -- 10% of traffic to new version
          aws ecs update-service \
            --cluster ${{ env.ECS_CLUSTER }} \
            --service ${{ env.ECS_SERVICE }} \
            --force-new-deployment

      - name: Monitor Canary (15 minutes)
        run: |
          echo "Monitoring canary deployment for 15 minutes..."
          for i in {1..15}; do
            # Check error rate
            ERROR_RATE=$(aws cloudwatch get-metric-statistics \
              --namespace "AIAgent" \
              --metric-name "ErrorRate" \
              --period 60 \
              --start-time $(date -u -d '1 minute ago' +%Y-%m-%dT%H:%M:%S) \
              --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
              --statistics Average \
              --query 'Datapoints[0].Average' \
              --output text)
            
            echo "Minute $i: Error rate = ${ERROR_RATE}%"
            
            if (( $(echo "$ERROR_RATE > 5" | bc -l) )); then
              echo "ERROR RATE TOO HIGH -- ROLLING BACK"
              aws ecs update-service \
                --cluster ${{ env.ECS_CLUSTER }} \
                --service ${{ env.ECS_SERVICE }} \
                --task-definition $PREVIOUS_TASK_DEF
              exit 1
            fi
            
            sleep 60
          done
          echo "Canary healthy -- proceeding with full rollout"

      - name: Full Rollout
        run: |
          echo "Canary passed. Full rollout complete."
          # ECS rolling update handles the rest
```

### Rollback Strategies

```
ROLLBACK STRATEGIES FOR AI AGENTS

1. CONTAINER ROLLBACK (fastest)
   Problem:  New code introduced a bug
   Solution: Redeploy the previous Docker image
   Time:     1-3 minutes
   Command:  aws ecs update-service --task-definition agent:previous-version

2. PROMPT ROLLBACK (no deploy needed)
   Problem:  Prompt change degraded quality
   Solution: Update prompt version in config store (not in code)
   Time:     Seconds (if prompts are externalized)
   Why:      Prompts should be in a config store, not hardcoded

3. MODEL ROLLBACK
   Problem:  New model version performs worse
   Solution: Change model version in config (e.g., gpt-4o-2024-08-06 -> gpt-4o-2024-05-13)
   Time:     Seconds (config change) to minutes (if requires restart)
   Note:     This is why you pin model versions, not use "gpt-4o"

4. FEATURE FLAG ROLLBACK
   Problem:  New feature causes issues for some users
   Solution: Disable feature flag
   Time:     Seconds
   Tool:     LaunchDarkly, Flagsmith, or custom Redis flags

5. FULL INFRASTRUCTURE ROLLBACK
   Problem:  Terraform change broke networking / permissions
   Solution: terraform apply with previous state
   Time:     5-15 minutes
   Prevention: Always plan before apply, review the diff
```

---

## 9. Infrastructure as Code

### Why Terraform

You would never manually create MongoDB indexes in production by running shell commands. You
define them in your schema. Infrastructure as Code is the same idea -- your servers, databases,
load balancers, and DNS records are defined in code, version controlled, and applied
automatically.

Terraform is the industry standard. It works across all cloud providers with the same syntax.

```
INFRASTRUCTURE AS CODE -- THE MENTAL MODEL

Without IaC:                          With IaC (Terraform):
                                      
1. Log into AWS console              1. Write agent-infra.tf
2. Click "Create VPC"                2. git commit + push
3. Click "Create Subnet"             3. terraform plan (preview changes)
4. Click "Create Security Group"     4. terraform apply (create everything)
5. Click "Create ECS Cluster"        
6. Click "Create Task Definition"    To replicate in another region:
7. Click "Create Service"            5. terraform apply -var region=eu-west-1
8. Forget what you clicked           
9. Cannot replicate                  To tear down:
10. New team member: "How was        6. terraform destroy
    this set up?"                    
    Answer: "I don't remember"       New team member: reads the .tf files
```

### Terraform Basics

Terraform uses HCL (HashiCorp Configuration Language). The core concepts:

```
TERRAFORM CONCEPTS

Provider:   Which cloud (AWS, GCP, Azure)
Resource:   Something to create (VPC, ECS cluster, S3 bucket)
Variable:   Input parameter (region, instance size, API key)
Output:     Value to export (load balancer URL, database endpoint)
State:      Terraform's record of what it created (stored in S3)
Module:     Reusable group of resources (like an npm package)
Data:       Read existing resources (look up an AMI, a VPC, etc.)
```

### Terraform for AI Agent Infrastructure

Here is a complete Terraform configuration for deploying an AI agent on AWS. This is a
production-grade setup:

```hcl
# main.tf -- AI Agent Infrastructure on AWS
# ==========================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Store state in S3 (never local for team projects)
  backend "s3" {
    bucket         = "ai-agent-terraform-state"
    key            = "prod/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-locks"
    encrypt        = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "ai-agent"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# ==========================================
# Variables
# ==========================================

variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "prod"
}

variable "agent_image" {
  description = "Docker image for the agent"
  type        = string
}

variable "agent_cpu" {
  description = "CPU units for agent task (1024 = 1 vCPU)"
  type        = number
  default     = 2048
}

variable "agent_memory" {
  description = "Memory for agent task in MB"
  type        = number
  default     = 4096
}

variable "desired_count" {
  description = "Number of agent tasks"
  type        = number
  default     = 2
}

# ==========================================
# VPC
# ==========================================

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "5.1.2"

  name = "ai-agent-${var.environment}"
  cidr = "10.0.0.0/16"

  azs             = ["${var.aws_region}a", "${var.aws_region}b"]
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24"]

  enable_nat_gateway   = true
  single_nat_gateway   = var.environment != "prod"
  enable_dns_hostnames = true
}

# ==========================================
# Security Groups
# ==========================================

resource "aws_security_group" "agent" {
  name_prefix = "ai-agent-"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port       = 3000
    to_port         = 3000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]  # Agent needs outbound for LLM APIs
  }
}

resource "aws_security_group" "alb" {
  name_prefix = "ai-agent-alb-"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# ==========================================
# Secrets Manager (API Keys)
# ==========================================

resource "aws_secretsmanager_secret" "openai_key" {
  name                    = "ai-agent/${var.environment}/openai-api-key"
  description             = "OpenAI API key for AI agent"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret" "anthropic_key" {
  name                    = "ai-agent/${var.environment}/anthropic-api-key"
  description             = "Anthropic API key for AI agent"
  recovery_window_in_days = 7
}

# Note: Secret VALUES are set manually via AWS console or CLI.
# Never put actual secret values in Terraform files.
# aws secretsmanager put-secret-value --secret-id "ai-agent/prod/openai-api-key" --secret-string "sk-..."

# ==========================================
# ECR Repository
# ==========================================

resource "aws_ecr_repository" "agent" {
  name                 = "ai-agent"
  image_tag_mutability = "IMMUTABLE"  # Prevent overwriting tags

  image_scanning_configuration {
    scan_on_push = true  # Scan for vulnerabilities
  }

  encryption_configuration {
    encryption_type = "AES256"
  }
}

# Lifecycle policy -- keep last 10 images, delete untagged after 1 day
resource "aws_ecr_lifecycle_policy" "agent" {
  repository = aws_ecr_repository.agent.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Remove untagged images after 1 day"
        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 1
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Keep last 10 tagged images"
        selection = {
          tagStatus   = "tagged"
          tagPrefixList = ["v"]
          countType   = "imageCountMoreThan"
          countNumber = 10
        }
        action = { type = "expire" }
      }
    ]
  })
}

# ==========================================
# ECS Cluster
# ==========================================

resource "aws_ecs_cluster" "agent" {
  name = "ai-agent-${var.environment}"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

# ==========================================
# ECS Task Definition
# ==========================================

resource "aws_ecs_task_definition" "agent" {
  family                   = "ai-agent-${var.environment}"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = var.agent_cpu
  memory                   = var.agent_memory
  execution_role_arn       = aws_iam_role.ecs_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([
    {
      name  = "agent"
      image = var.agent_image

      portMappings = [
        {
          containerPort = 3000
          protocol      = "tcp"
        }
      ]

      environment = [
        { name = "NODE_ENV", value = "production" },
        { name = "PORT", value = "3000" },
        { name = "LOG_LEVEL", value = "info" },
        { name = "LOG_FORMAT", value = "json" },
        { name = "REDIS_URL", value = "redis://${aws_elasticache_cluster.agent.cache_nodes[0].address}:6379" },
        { name = "VECTOR_DB_URL", value = "http://vector-db.internal:6333" },
        { name = "NODE_OPTIONS", value = "--max-old-space-size=${var.agent_memory * 3 / 4}" },
      ]

      secrets = [
        {
          name      = "OPENAI_API_KEY"
          valueFrom = aws_secretsmanager_secret.openai_key.arn
        },
        {
          name      = "ANTHROPIC_API_KEY"
          valueFrom = aws_secretsmanager_secret.anthropic_key.arn
        }
      ]

      healthCheck = {
        command     = ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://localhost:3000/health/live || exit 1"]
        interval    = 30
        timeout     = 10
        retries     = 3
        startPeriod = 60
      }

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.agent.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "agent"
        }
      }
    }
  ])
}

# ==========================================
# ECS Service
# ==========================================

resource "aws_ecs_service" "agent" {
  name            = "ai-agent"
  cluster         = aws_ecs_cluster.agent.id
  task_definition = aws_ecs_task_definition.agent.arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  deployment_configuration {
    maximum_percent         = 200  # Allow double instances during deploy
    minimum_healthy_percent = 100  # Never go below desired count
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true  # Auto-rollback if new tasks fail to start
  }

  network_configuration {
    subnets          = module.vpc.private_subnets
    security_groups  = [aws_security_group.agent.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.agent.arn
    container_name   = "agent"
    container_port   = 3000
  }

  # Ignore changes to desired_count (managed by auto-scaling)
  lifecycle {
    ignore_changes = [desired_count]
  }
}

# ==========================================
# Application Load Balancer
# ==========================================

resource "aws_lb" "agent" {
  name               = "ai-agent-${var.environment}"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = module.vpc.public_subnets

  idle_timeout = 120  # Agent requests can be long-running
}

resource "aws_lb_target_group" "agent" {
  name        = "ai-agent-${var.environment}"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = module.vpc.vpc_id
  target_type = "ip"

  health_check {
    path                = "/health/ready"
    interval            = 30
    timeout             = 10
    healthy_threshold   = 2
    unhealthy_threshold = 3
    matcher             = "200"
  }

  # Long deregistration delay for agents with active conversations
  deregistration_delay = 120

  stickiness {
    type            = "lb_cookie"
    cookie_duration = 3600  # 1 hour sticky sessions
    enabled         = true
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.agent.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.agent.arn
  }
}

# ==========================================
# Auto Scaling
# ==========================================

resource "aws_appautoscaling_target" "agent" {
  max_capacity       = 10
  min_capacity       = var.desired_count
  resource_id        = "service/${aws_ecs_cluster.agent.name}/${aws_ecs_service.agent.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

# Scale based on CPU
resource "aws_appautoscaling_policy" "agent_cpu" {
  name               = "ai-agent-cpu-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.agent.resource_id
  scalable_dimension = aws_appautoscaling_target.agent.scalable_dimension
  service_namespace  = aws_appautoscaling_target.agent.service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# Scale based on memory
resource "aws_appautoscaling_policy" "agent_memory" {
  name               = "ai-agent-memory-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.agent.resource_id
  scalable_dimension = aws_appautoscaling_target.agent.scalable_dimension
  service_namespace  = aws_appautoscaling_target.agent.service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageMemoryUtilization"
    }
    target_value       = 80.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# ==========================================
# SQS Queue (Async Agent Tasks)
# ==========================================

resource "aws_sqs_queue" "agent_tasks" {
  name                       = "ai-agent-tasks-${var.environment}"
  visibility_timeout_seconds = 900   # 15 minutes (match max agent task time)
  message_retention_seconds  = 86400 # 1 day
  receive_wait_time_seconds  = 20    # Long polling

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.agent_dlq.arn
    maxReceiveCount     = 3
  })
}

resource "aws_sqs_queue" "agent_dlq" {
  name                      = "ai-agent-tasks-dlq-${var.environment}"
  message_retention_seconds = 1209600 # 14 days
}

# ==========================================
# ElastiCache (Redis)
# ==========================================

resource "aws_elasticache_cluster" "agent" {
  cluster_id           = "ai-agent-${var.environment}"
  engine               = "redis"
  node_type            = "cache.t3.micro"
  num_cache_nodes      = 1
  port                 = 6379
  parameter_group_name = "default.redis7"
  subnet_group_name    = aws_elasticache_subnet_group.agent.name
  security_group_ids   = [aws_security_group.redis.id]
}

resource "aws_elasticache_subnet_group" "agent" {
  name       = "ai-agent-${var.environment}"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_security_group" "redis" {
  name_prefix = "ai-agent-redis-"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.agent.id]
  }
}

# ==========================================
# CloudWatch
# ==========================================

resource "aws_cloudwatch_log_group" "agent" {
  name              = "/ecs/ai-agent-${var.environment}"
  retention_in_days = 30
}

resource "aws_cloudwatch_metric_alarm" "agent_errors" {
  alarm_name          = "ai-agent-high-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "5xx_count"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Sum"
  threshold           = 10
  alarm_description   = "Agent error rate is too high"

  dimensions = {
    LoadBalancer = aws_lb.agent.arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
}

resource "aws_sns_topic" "alerts" {
  name = "ai-agent-alerts-${var.environment}"
}

# ==========================================
# IAM Roles
# ==========================================

resource "aws_iam_role" "ecs_execution" {
  name = "ai-agent-ecs-execution-${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_execution" {
  role       = aws_iam_role.ecs_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# Allow ECS to read secrets
resource "aws_iam_role_policy" "ecs_secrets" {
  name = "secrets-access"
  role = aws_iam_role.ecs_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue"
        ]
        Resource = [
          aws_secretsmanager_secret.openai_key.arn,
          aws_secretsmanager_secret.anthropic_key.arn
        ]
      }
    ]
  })
}

resource "aws_iam_role" "ecs_task" {
  name = "ai-agent-ecs-task-${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

# Allow agent to access SQS and S3
resource "aws_iam_role_policy" "ecs_task_permissions" {
  name = "task-permissions"
  role = aws_iam_role.ecs_task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "sqs:SendMessage",
          "sqs:ReceiveMessage",
          "sqs:DeleteMessage",
          "sqs:GetQueueAttributes"
        ]
        Resource = [aws_sqs_queue.agent_tasks.arn]
      },
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:ListBucket"
        ]
        Resource = [
          "arn:aws:s3:::ai-agent-documents-${var.environment}",
          "arn:aws:s3:::ai-agent-documents-${var.environment}/*"
        ]
      }
    ]
  })
}

# ==========================================
# Outputs
# ==========================================

output "agent_url" {
  value       = "https://${aws_lb.agent.dns_name}"
  description = "Agent API URL"
}

output "ecr_repository_url" {
  value       = aws_ecr_repository.agent.repository_url
  description = "ECR repository URL for pushing images"
}

output "sqs_queue_url" {
  value       = aws_sqs_queue.agent_tasks.url
  description = "SQS queue URL for async tasks"
}
```

### Terraform Workflow

```
TERRAFORM WORKFLOW

1. Initialize (once per project):
   $ terraform init
   
   Downloads providers (AWS, GCP, etc.)
   Sets up state backend (S3)

2. Plan (before every change):
   $ terraform plan -var="agent_image=123456789.dkr.ecr.us-east-1.amazonaws.com/agent:v1.2"
   
   Shows what will be created/modified/destroyed
   ALWAYS review this before applying

3. Apply (deploy changes):
   $ terraform apply -var="agent_image=..."
   
   Creates/modifies/destroys resources to match your config
   Type "yes" to confirm

4. Destroy (tear down everything):
   $ terraform destroy
   
   Removes ALL resources managed by this config
   Use for dev/staging environments to save costs

DIRECTORY STRUCTURE:
  infrastructure/
  +-- main.tf              # Main configuration (above)
  +-- variables.tf         # Variable declarations
  +-- outputs.tf           # Output declarations
  +-- environments/
  |   +-- dev.tfvars       # Dev-specific values
  |   +-- staging.tfvars   # Staging-specific values
  |   +-- prod.tfvars      # Prod-specific values
  +-- modules/
      +-- agent-service/   # Reusable module for the agent
      +-- monitoring/      # Reusable module for alerting
```

---

## 10. Zero-Downtime Deployment

### Why Zero-Downtime Matters for AI Agents

A standard web app restart takes 2-5 seconds. Users barely notice. An AI agent restart has
unique problems:

1. **Active conversations are lost.** A user mid-conversation loses their entire context.
2. **Long-running requests are killed.** A request 25 seconds into a 30-second agent task
   is terminated. The user waited for nothing.
3. **Vector store reload takes time.** The new instance needs to load and warm up caches,
   which might take 30-60 seconds. During this time, responses are slower.

### Deployment Strategies

```
ZERO-DOWNTIME DEPLOYMENT STRATEGIES

1. ROLLING UPDATE (Default in K8s and ECS)

   Time -->
   
   Old Pod 1: [==========RUNNING==========][DRAINING][TERMINATED]
   Old Pod 2: [==========RUNNING=====================][DRAINING][TERMINATED]
   Old Pod 3: [==========RUNNING====================================][DRAINING][TERM]
   New Pod 1:                    [STARTING][READY============================...]
   New Pod 2:                                   [STARTING][READY===============...]
   New Pod 3:                                                  [STARTING][READY...]
   
   How it works:
   - Start one new pod
   - Wait until it passes health checks
   - Stop one old pod (after draining connections)
   - Repeat until all pods are replaced
   
   Pros: Simple, built into K8s/ECS, no extra resources
   Cons: Mixed versions running simultaneously, slow rollout
   
   Best for: Most deployments, when backward compatibility is maintained

2. BLUE-GREEN DEPLOYMENT

   Time -->
   
   BLUE (current):  [==========RUNNING==========][STANDBY...optional teardown]
   GREEN (new):                [STARTING][READY==][LIVE==========================]
                                                 ^
                                          Switch happens here
                                          (DNS or load balancer)
   
   How it works:
   - Deploy new version alongside old (GREEN next to BLUE)
   - Run smoke tests / evals against GREEN
   - Switch ALL traffic from BLUE to GREEN instantly
   - Keep BLUE running as rollback for 30 minutes
   - Tear down BLUE
   
   Pros: Instant rollback, no mixed versions, can test before switch
   Cons: 2x resources during deployment, database migration complexity
   
   Best for: Critical deployments, when you need instant rollback

3. CANARY DEPLOYMENT

   Time -->
   
   STABLE (v1):   [=====100%=====][====90%====][===0%===]
   CANARY (v2):                   [====10%====][==100%==]
                                  ^            ^
                               Canary       Full rollout
                               deployed     (if metrics OK)
   
   How it works:
   - Deploy new version to small % of traffic (5-10%)
   - Monitor error rate, latency, eval scores
   - If metrics are healthy for 15-30 minutes, increase traffic
   - If metrics degrade, route 100% back to stable version
   
   Pros: Limits blast radius, real production validation
   Cons: Complex routing, mixed versions, slow rollout
   
   Best for: High-traffic agents where a bad deploy could affect thousands
```

### Graceful Shutdown for AI Agents

When a pod or container is terminated, it receives SIGTERM. Your agent must handle this
properly:

```javascript
// src/graceful-shutdown.js

class GracefulShutdown {
  constructor(server, dependencies) {
    this.server = server;
    this.dependencies = dependencies;
    this.isShuttingDown = false;
    this.activeRequests = new Set();
    this.drainTimeout = 120000; // 2 minutes to drain

    this.setupSignalHandlers();
  }

  setupSignalHandlers() {
    // SIGTERM: Kubernetes/ECS sends this before killing the pod
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));

    // SIGINT: Ctrl+C in development
    process.on('SIGINT', () => this.shutdown('SIGINT'));
  }

  // Track active requests
  trackRequest(reqId) {
    this.activeRequests.add(reqId);
  }

  untrackRequest(reqId) {
    this.activeRequests.delete(reqId);

    // If shutting down and no more active requests, exit
    if (this.isShuttingDown && this.activeRequests.size === 0) {
      console.log('All requests drained. Exiting.');
      process.exit(0);
    }
  }

  async shutdown(signal) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    console.log(`\nReceived ${signal}. Starting graceful shutdown...`);
    console.log(`Active requests: ${this.activeRequests.size}`);

    // Step 1: Stop accepting new requests
    // The readiness probe will start returning 503
    // Load balancer will stop sending new traffic
    this.server.close(() => {
      console.log('Server closed. No new connections.');
    });

    // Step 2: Wait for active requests to complete
    if (this.activeRequests.size > 0) {
      console.log(`Waiting for ${this.activeRequests.size} active requests to complete...`);

      // Set a hard deadline
      const deadline = setTimeout(() => {
        console.error(`Drain timeout reached. ${this.activeRequests.size} requests still active. Force exiting.`);
        process.exit(1);
      }, this.drainTimeout);

      // Wait for requests to drain (the untrackRequest method handles exit)
      deadline.unref(); // Do not keep process alive just for the timer
    } else {
      // No active requests -- clean up and exit
      await this.cleanup();
      process.exit(0);
    }
  }

  async cleanup() {
    console.log('Cleaning up resources...');

    try {
      // Close Redis connection
      if (this.dependencies.redis) {
        await this.dependencies.redis.quit();
        console.log('Redis connection closed.');
      }

      // Close vector DB connection
      if (this.dependencies.vectorDB) {
        await this.dependencies.vectorDB.close();
        console.log('Vector DB connection closed.');
      }

      // Flush any pending logs
      if (this.dependencies.logger) {
        await this.dependencies.logger.flush();
        console.log('Logs flushed.');
      }
    } catch (error) {
      console.error('Error during cleanup:', error.message);
    }
  }
}

module.exports = { GracefulShutdown };
```

### Kubernetes Graceful Shutdown Configuration

```yaml
# In your Deployment spec:
spec:
  containers:
    - name: agent
      # ...
      lifecycle:
        preStop:
          exec:
            # Give the load balancer time to remove this pod from rotation
            # before the pod starts shutting down
            command: ["sh", "-c", "sleep 10"]
  
  # Total time Kubernetes waits before force-killing the pod
  # Must be > preStop delay + drain timeout
  terminationGracePeriodSeconds: 150
```

### Database Migrations During Deployment

If your agent stores conversation state in a database, schema changes need careful handling:

```
DATABASE MIGRATION STRATEGY FOR ZERO-DOWNTIME DEPLOYS

Rule: Your database migration must be backward compatible.
      Both old and new code must work with the new schema.

Example: Adding a "metadata" column to conversations table

WRONG (breaks old code):
  1. Deploy new code that REQUIRES metadata column
  2. Run migration to ADD metadata column
  Gap: New code runs before column exists --> CRASH

WRONG (other direction):
  1. Run migration to ADD metadata column (NOT NULL, no default)
  2. Deploy new code
  Gap: Old code inserts without metadata --> CONSTRAINT VIOLATION

RIGHT (expand-contract pattern):
  Phase 1 -- EXPAND (add column, keep it optional):
    1. Migration: ALTER TABLE conversations ADD COLUMN metadata JSONB DEFAULT '{}'
    2. Deploy new code that WRITES metadata but does not REQUIRE it for reads
    3. Both old and new code work
  
  Phase 2 -- MIGRATE (backfill existing rows):
    4. Background job fills metadata for existing rows
  
  Phase 3 -- CONTRACT (make it required, remove old code path):
    5. Deploy code that REQUIRES metadata
    6. Migration: ALTER TABLE conversations ALTER COLUMN metadata SET NOT NULL
  
  Each phase is a separate deployment. Each is safe to roll back.
```

### MCP Server Versioning

If your agent uses MCP (Model Context Protocol) servers, version them independently:

```
MCP SERVER VERSIONING DURING DEPLOYMENT

Agent v2.0 uses MCP Server v1.0
Agent v2.1 uses MCP Server v1.1 (new tool added)

Deployment order:
  1. Deploy MCP Server v1.1 (backward compatible -- adds tool, does not remove any)
  2. Deploy Agent v2.1 (now has access to new tool)

Rollback order:
  1. Rollback Agent to v2.0 (stops using new tool, but MCP v1.1 is fine)
  2. Optionally rollback MCP Server to v1.0

Rule: MCP servers must be backward compatible for at least one agent version.
      Never remove a tool that the current production agent uses.
```

---

## 11. Code Examples

### Beginner: Dockerfile + Docker Compose for Agent with Redis and Vector DB

This is a complete, working setup you can use immediately:

```dockerfile
# Dockerfile -- Beginner-friendly but production-quality

# ---- Build Stage ----
FROM node:20-alpine AS builder
WORKDIR /app

# Install dependencies first (layer caching)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build
COPY src/ ./src/
COPY tsconfig.json ./
RUN npm run build
RUN npm prune --production

# ---- Production Stage ----
FROM node:20-alpine
WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S agent && adduser -S agent -u 1001

# Copy from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Set production defaults
ENV NODE_ENV=production \
    PORT=3000 \
    NODE_OPTIONS="--max-old-space-size=1536"

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health/live || exit 1

USER agent
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

```yaml
# docker-compose.yml -- Complete local agent environment

version: '3.8'

services:
  agent:
    build: .
    ports:
      - "3000:3000"
    env_file: .env
    environment:
      - REDIS_URL=redis://redis:6379
      - VECTOR_DB_URL=http://qdrant:6333
    depends_on:
      redis:
        condition: service_healthy
      qdrant:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 2G
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
    volumes:
      - qdrant-data:/qdrant/storage
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:6333/healthz"]
      interval: 5s
      timeout: 3s
      retries: 5

volumes:
  redis-data:
  qdrant-data:
```

```bash
# .env -- Local development (NEVER commit this file)
OPENAI_API_KEY=sk-your-key-here
ANTHROPIC_API_KEY=sk-ant-your-key-here
LLM_PRIMARY_MODEL=gpt-4o
LLM_FALLBACK_MODEL=claude-sonnet-4-20250514
LOG_LEVEL=debug
```

```bash
# Commands to run:
# Build and start everything:
docker compose up --build

# Run in background:
docker compose up -d --build

# View logs:
docker compose logs -f agent

# Stop everything:
docker compose down

# Stop and delete data:
docker compose down -v
```

### Intermediate: GitHub Actions CI/CD Pipeline with Eval Testing

```yaml
# .github/workflows/agent-ci-cd.yml

name: AI Agent CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}/agent

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - run: npm ci
      - run: npm run lint
      - run: npm run test:unit

  build:
    needs: test
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      image-tag: ${{ steps.build.outputs.imageid }}
    steps:
      - uses: actions/checkout@v4

      - name: Log in to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and Push Docker Image
        id: build
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: |
            ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:${{ github.sha }}
            ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:latest

  eval-gate:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Start Agent for Eval
        run: |
          # Use docker compose with the built image
          export AGENT_IMAGE="${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:${{ github.sha }}"
          docker compose -f docker-compose.eval.yml up -d
          
          # Wait for readiness
          echo "Waiting for agent..."
          timeout 120 bash -c 'until curl -sf http://localhost:3000/health/ready; do sleep 2; done'
        env:
          OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY_CI }}

      - name: Run Eval Suite
        run: |
          npm ci
          npm run eval -- \
            --agent-url http://localhost:3000 \
            --test-suite tests/evals/core-capabilities.json \
            --output eval-report.json \
            --threshold 85
        env:
          OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY_CI }}

      - name: Parse Eval Results
        if: always()
        run: |
          if [ -f eval-report.json ]; then
            echo "## Eval Results" >> $GITHUB_STEP_SUMMARY
            echo '```json' >> $GITHUB_STEP_SUMMARY
            cat eval-report.json | jq '.' >> $GITHUB_STEP_SUMMARY
            echo '```' >> $GITHUB_STEP_SUMMARY
          fi

      - name: Cleanup
        if: always()
        run: docker compose -f docker-compose.eval.yml down

  deploy-staging:
    needs: eval-gate
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - name: Deploy to Staging
        run: |
          echo "Deploying ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:${{ github.sha }} to staging"
          # Replace with your actual deployment command:
          # kubectl set image deployment/agent agent=$IMAGE --namespace=staging
          # OR: aws ecs update-service ...
          # OR: gcloud run deploy ...

  deploy-production:
    needs: deploy-staging
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Deploy to Production (Canary)
        run: |
          echo "Canary deploying to production..."
          # Your canary deployment logic here
```

```yaml
# docker-compose.eval.yml -- Lightweight setup for running evals in CI

version: '3.8'

services:
  agent:
    image: ${AGENT_IMAGE:-agent:latest}
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=test
      - PORT=3000
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - REDIS_URL=redis://redis:6379
      - VECTOR_DB_URL=http://qdrant:6333
      - LOG_LEVEL=warn
    depends_on:
      redis:
        condition: service_healthy
      qdrant:
        condition: service_healthy

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 3s
      timeout: 2s
      retries: 5

  qdrant:
    image: qdrant/qdrant:latest
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:6333/healthz"]
      interval: 3s
      timeout: 2s
      retries: 5
```

### Advanced: Kubernetes Manifests

```yaml
# k8s/namespace.yml
apiVersion: v1
kind: Namespace
metadata:
  name: ai-agent
  labels:
    app: ai-agent

---
# k8s/configmap.yml
apiVersion: v1
kind: ConfigMap
metadata:
  name: agent-config
  namespace: ai-agent
data:
  NODE_ENV: "production"
  PORT: "3000"
  LOG_LEVEL: "info"
  LOG_FORMAT: "json"
  LLM_PRIMARY_PROVIDER: "openai"
  LLM_FALLBACK_PROVIDER: "anthropic"
  LLM_PRIMARY_MODEL: "gpt-4o"
  LLM_FALLBACK_MODEL: "claude-sonnet-4-20250514"
  LLM_REQUEST_TIMEOUT: "60000"
  VECTOR_DB_URL: "http://qdrant.ai-agent.svc.cluster.local:6333"
  VECTOR_DB_COLLECTION: "agent-knowledge"
  REDIS_URL: "redis://redis.ai-agent.svc.cluster.local:6379"
  MAX_CONCURRENT_CONVERSATIONS: "100"
  CONVERSATION_TTL_SECONDS: "3600"

---
# k8s/secrets.yml
# NOTE: In production, use External Secrets Operator or Sealed Secrets.
# This is for demonstration only. Never commit real secrets.
apiVersion: v1
kind: Secret
metadata:
  name: agent-secrets
  namespace: ai-agent
type: Opaque
# Values are base64 encoded: echo -n "your-key" | base64
data:
  OPENAI_API_KEY: c2steW91ci1rZXktaGVyZQ==        # placeholder
  ANTHROPIC_API_KEY: c2stYW50LXlvdXIta2V5LWhlcmU=  # placeholder

---
# k8s/deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: agent
  namespace: ai-agent
  labels:
    app: agent
    version: v1
spec:
  replicas: 3
  selector:
    matchLabels:
      app: agent
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1          # Add 1 pod at a time during update
      maxUnavailable: 0    # Never reduce below desired count
  template:
    metadata:
      labels:
        app: agent
        version: v1
      annotations:
        prometheus.io/scrape: "true"
        prometheus.io/port: "3000"
        prometheus.io/path: "/metrics"
    spec:
      terminationGracePeriodSeconds: 150

      # Spread pods across nodes for high availability
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: DoNotSchedule
          labelSelector:
            matchLabels:
              app: agent

      containers:
        - name: agent
          image: your-registry/ai-agent:v1.0.0
          ports:
            - containerPort: 3000
              name: http
          
          envFrom:
            - configMapRef:
                name: agent-config
            - secretRef:
                name: agent-secrets
          
          env:
            - name: NODE_OPTIONS
              value: "--max-old-space-size=3072"  # 75% of memory limit
            - name: POD_NAME
              valueFrom:
                fieldRef:
                  fieldPath: metadata.name
            - name: POD_IP
              valueFrom:
                fieldRef:
                  fieldPath: status.podIP

          resources:
            requests:
              cpu: "500m"
              memory: "1Gi"
            limits:
              cpu: "2000m"
              memory: "4Gi"

          # Liveness: Is the process alive and not deadlocked?
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 15
            timeoutSeconds: 5
            failureThreshold: 3

          # Readiness: Can this pod handle requests?
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3000
            initialDelaySeconds: 60    # Agent needs time to warm up
            periodSeconds: 10
            timeoutSeconds: 10
            failureThreshold: 3

          # Startup: Is the pod still starting up?
          startupProbe:
            httpGet:
              path: /health/live
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 5
            failureThreshold: 30       # 10 + 5*30 = 160s max startup time

          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 10"]  # Let LB drain

---
# k8s/service.yml
apiVersion: v1
kind: Service
metadata:
  name: agent
  namespace: ai-agent
spec:
  type: ClusterIP
  selector:
    app: agent
  ports:
    - port: 80
      targetPort: 3000
      protocol: TCP
  # Sticky sessions for stateful conversations
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 3600  # 1 hour

---
# k8s/hpa.yml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: agent-hpa
  namespace: ai-agent
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: agent
  minReplicas: 2
  maxReplicas: 10
  metrics:
    # Scale on CPU utilization
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70

    # Scale on memory utilization
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80

    # Scale on custom metric: active conversations per pod
    # Requires Prometheus Adapter
    - type: Pods
      pods:
        metric:
          name: active_conversations
        target:
          type: AverageValue
          averageValue: "50"

  behavior:
    scaleUp:
      stabilizationWindowSeconds: 60    # Wait 1 min before scaling up more
      policies:
        - type: Pods
          value: 2
          periodSeconds: 60             # Add max 2 pods per minute
    scaleDown:
      stabilizationWindowSeconds: 300   # Wait 5 min before scaling down
      policies:
        - type: Pods
          value: 1
          periodSeconds: 120            # Remove max 1 pod per 2 minutes

---
# k8s/pdb.yml -- Pod Disruption Budget
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: agent-pdb
  namespace: ai-agent
spec:
  maxUnavailable: 1    # Never kill more than 1 pod at a time
  selector:
    matchLabels:
      app: agent

---
# k8s/ingress.yml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: agent-ingress
  namespace: ai-agent
  annotations:
    nginx.ingress.kubernetes.io/proxy-read-timeout: "120"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "120"
    nginx.ingress.kubernetes.io/proxy-body-size: "10m"
    nginx.ingress.kubernetes.io/affinity: "cookie"
    nginx.ingress.kubernetes.io/session-cookie-name: "agent-session"
    nginx.ingress.kubernetes.io/session-cookie-max-age: "3600"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - agent.yourdomain.com
      secretName: agent-tls
  rules:
    - host: agent.yourdomain.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: agent
                port:
                  number: 80
```

```bash
# Deploy to Kubernetes:
kubectl apply -f k8s/namespace.yml
kubectl apply -f k8s/configmap.yml
kubectl apply -f k8s/secrets.yml
kubectl apply -f k8s/deployment.yml
kubectl apply -f k8s/service.yml
kubectl apply -f k8s/hpa.yml
kubectl apply -f k8s/pdb.yml
kubectl apply -f k8s/ingress.yml

# Check status:
kubectl get pods -n ai-agent
kubectl get hpa -n ai-agent
kubectl logs -f deployment/agent -n ai-agent

# Rolling update:
kubectl set image deployment/agent agent=your-registry/ai-agent:v1.1.0 -n ai-agent

# Rollback:
kubectl rollout undo deployment/agent -n ai-agent

# Watch rollout:
kubectl rollout status deployment/agent -n ai-agent
```

### Production: Full Terraform Configuration

The complete Terraform configuration was provided in Section 9 above. Here is a summary of
what it provisions and how to use it:

```bash
# Initialize Terraform
cd infrastructure/
terraform init

# Preview what will be created
terraform plan \
  -var="agent_image=123456789.dkr.ecr.us-east-1.amazonaws.com/ai-agent:v1.0.0" \
  -var="environment=prod" \
  -out=plan.tfplan

# Apply (creates all resources)
terraform apply plan.tfplan

# After apply, Terraform outputs:
# agent_url = "https://ai-agent-prod-1234567890.us-east-1.elb.amazonaws.com"
# ecr_repository_url = "123456789.dkr.ecr.us-east-1.amazonaws.com/ai-agent"
# sqs_queue_url = "https://sqs.us-east-1.amazonaws.com/123456789/ai-agent-tasks-prod"

# Update agent image (deploy new version):
terraform apply \
  -var="agent_image=123456789.dkr.ecr.us-east-1.amazonaws.com/ai-agent:v1.1.0"

# Scale up:
terraform apply -var="desired_count=5"

# Tear down (development/staging only):
terraform destroy
```

---

## 12. Projects

### Mini Project: Dockerize an Agent and Deploy to a VPS

**Objective:** Take an existing AI agent from your local machine, containerize it with Docker,
and deploy it to a cloud VPS where it runs 24/7.

**What you will learn:**
- Writing a production Dockerfile with multi-stage builds
- Using docker-compose for multi-container setups
- Deploying containers to a remote server
- Setting up a reverse proxy with HTTPS
- Basic monitoring and log management

**Steps:**

1. Write a Dockerfile for your agent (use the template from Section 2)

2. Write a docker-compose.yml with agent + Redis + vector DB

3. Test locally: `docker compose up --build`

4. Provision a VPS (DigitalOcean, Hetzner, or Linode -- $10-20/month)

5. Install Docker on the VPS:
   ```bash
   ssh root@your-vps-ip
   curl -fsSL https://get.docker.com | sh
   apt install docker-compose-plugin
   ```

6. Copy your project to the VPS and run it:
   ```bash
   scp -r ./my-agent root@your-vps-ip:/opt/agent
   ssh root@your-vps-ip
   cd /opt/agent
   docker compose up -d --build
   ```

7. Set up Nginx as reverse proxy with Let's Encrypt SSL:
   ```nginx
   # /etc/nginx/sites-available/agent
   server {
       listen 443 ssl;
       server_name agent.yourdomain.com;
       
       ssl_certificate /etc/letsencrypt/live/agent.yourdomain.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/agent.yourdomain.com/privkey.pem;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_read_timeout 120s;
           proxy_send_timeout 120s;
       }
   }
   ```

8. Verify everything works:
   ```bash
   curl https://agent.yourdomain.com/health/ready
   ```

**Deliverables:**
- Dockerfile with multi-stage build
- docker-compose.yml with all dependencies
- Working deployment accessible via HTTPS
- Health check returning healthy status
- Logs viewable via `docker compose logs`

---

### Medium Project: CI/CD Pipeline with Eval Gates

**Objective:** Set up a complete CI/CD pipeline that automatically tests, evaluates, builds,
and deploys your agent whenever you push code to GitHub.

**What you will learn:**
- GitHub Actions workflow design
- Running agent evals in CI
- Building and pushing Docker images to a registry
- Automated staging deployment
- Eval-gated production deployment

**Steps:**

1. Create a GitHub repository for your agent

2. Set up GitHub Container Registry (GHCR) -- free for public repos

3. Write an eval suite with at least 20 test cases:
   ```json
   {
     "test_cases": [
       {
         "id": "basic-greeting",
         "input": "Hello, how are you?",
         "expected_behavior": "Responds with a greeting",
         "scoring": "llm-judge",
         "threshold": 0.8
       },
       {
         "id": "tool-usage",
         "input": "What is the current weather in London?",
         "expected_behavior": "Calls the weather tool and returns current conditions",
         "scoring": "tool-call-check",
         "required_tool": "get_weather",
         "threshold": 1.0
       }
     ]
   }
   ```

4. Write the GitHub Actions workflow (use the template from Section 8)

5. Configure secrets in GitHub repository settings:
   - `OPENAI_API_KEY_CI` (separate key with spending limits for CI)
   - Cloud provider credentials

6. Set up two environments in GitHub: `staging` and `production`
   - Staging: auto-deploy on push to main
   - Production: require manual approval

7. Push and watch the pipeline run

8. Intentionally break something (degrade a prompt) and verify the eval gate catches it

**Deliverables:**
- `.github/workflows/agent-ci-cd.yml` -- complete pipeline
- `docker-compose.eval.yml` -- eval environment
- `tests/evals/core-capabilities.json` -- eval test suite
- `scripts/run-evals.js` -- eval runner script
- Screenshots of successful and failed pipeline runs
- Documentation of what each pipeline stage does

---

### Advanced Project: Full Cloud Deployment with Kubernetes

**Objective:** Deploy your AI agent to a managed Kubernetes cluster with auto-scaling,
monitoring, zero-downtime updates, and infrastructure as code.

**What you will learn:**
- Kubernetes deployment manifests
- Horizontal Pod Autoscaler configuration
- Helm charts for reusable deployments
- Terraform for infrastructure provisioning
- Production monitoring with Prometheus/Grafana
- Zero-downtime rolling updates
- Canary deployments

**Steps:**

1. Choose a cloud provider and set up a managed K8s cluster:
   - AWS EKS: `eksctl create cluster --name ai-agent --nodes 2`
   - GCP GKE: `gcloud container clusters create ai-agent --num-nodes 2`
   - Azure AKS: `az aks create --name ai-agent --node-count 2`

2. Write Terraform configuration for the infrastructure:
   - K8s cluster
   - Container registry
   - Managed Redis
   - Secrets management
   - Monitoring stack

3. Write Kubernetes manifests (use templates from Section 11):
   - Deployment with resource limits and probes
   - Service with sticky sessions
   - HPA with CPU, memory, and custom metrics
   - ConfigMap and Secrets
   - Ingress with TLS
   - PodDisruptionBudget

4. Set up monitoring:
   - Deploy Prometheus (via helm chart `kube-prometheus-stack`)
   - Configure agent metrics scraping
   - Create Grafana dashboards for:
     - Request latency (p50, p95, p99)
     - Active conversations
     - LLM API costs per hour
     - Error rate by type
     - Pod count and resource usage

5. Implement zero-downtime deployment:
   - Configure rolling update strategy
   - Implement graceful shutdown in agent code
   - Test by deploying during active conversations
   - Verify no requests are dropped

6. Implement canary deployment:
   - Deploy new version to 10% of traffic
   - Monitor for 15 minutes
   - Promote or rollback based on metrics
   - Automate with a script or Argo Rollouts

7. Load test your deployment:
   ```bash
   # Use k6 or artillery
   k6 run --vus 50 --duration 5m load-test.js
   ```
   - Verify HPA scales up
   - Monitor response times under load
   - Check that scale-down happens after load drops

**Deliverables:**
- `infrastructure/` -- Terraform configuration files
- `k8s/` -- All Kubernetes manifests
- `monitoring/` -- Grafana dashboard JSON exports
- `scripts/canary-deploy.sh` -- Canary deployment script
- `load-test/` -- Load testing scripts and results
- Documentation:
  - Architecture diagram
  - Runbook for common operations
  - Cost breakdown
  - Scaling behavior under load

---

## 13. Interview Questions

**1. How does deploying an AI agent differ from deploying a standard web application?**

AI agents have five key differences: (1) Long-running requests -- agent conversations take
10-60 seconds vs milliseconds for web APIs, requiring timeout configuration at every layer
(load balancer, reverse proxy, server, health checks). (2) Stateful connections -- agents
maintain conversation context, requiring session affinity or externalized state stores.
(3) High memory usage -- vector stores, cached embeddings, and conversation buffers can use
2-4GB per instance vs 100MB for a typical web app. (4) Multiple external dependencies -- agents
depend on LLM APIs, vector databases, tool services, each needing separate health checks,
API key management, and fallback configuration. (5) Cost sensitivity -- a misconfigured agent
can burn through API credits rapidly, requiring cost guardrails in the deployment.

**2. Explain the purpose of liveness vs readiness probes in Kubernetes, specifically for
AI agents.**

Liveness probes answer "is this process alive and not deadlocked?" -- they should never call
external services. If a liveness probe fails, Kubernetes kills and restarts the pod. For
agents, this checks that the Node.js event loop is responsive. Readiness probes answer "can
this pod handle requests right now?" -- they check all dependencies (LLM provider connectivity,
vector DB, Redis). If readiness fails, Kubernetes removes the pod from the service load
balancer but does NOT restart it. This distinction is critical for agents because an LLM
provider outage should make pods unready (stop routing traffic to them) but not restart them
(restarting will not fix the provider outage and will waste resources on unnecessary restarts).

**3. What is a multi-stage Docker build and why is it important for AI agent images?**

A multi-stage build uses multiple FROM statements. The first stage installs build dependencies
(TypeScript compiler, native module build tools, dev dependencies) and compiles the application.
The final stage copies only the compiled output and production dependencies into a clean base
image. For AI agents, this is important because: (1) Agent dependencies can be large (native
modules for vector operations, ML bindings), inflating the build stage significantly. (2) The
production image needs to be small for fast deploys and reduced attack surface. A typical
reduction is from 1.2GB to 200MB. (3) Build tools like compilers and dev dependencies are
security risks in production -- multi-stage ensures they never ship.

**4. When would you choose ECS/Fargate over Kubernetes for AI agent deployment?**

ECS/Fargate when: (1) Your team is small (1-5 engineers) and does not have Kubernetes expertise.
(2) You are all-in on AWS and do not need multi-cloud. (3) You have 1-3 services (agent API,
worker, maybe a tool server). (4) You want managed infrastructure with less operational overhead.
Kubernetes when: (1) You have 5+ services with complex networking requirements. (2) You need
multi-cloud or hybrid deployment. (3) You need advanced scheduling (GPU node pools for local
model inference). (4) Your team already knows Kubernetes. (5) You need fine-grained control
over networking, storage, and security policies.

**5. How would you handle secrets (API keys) in a containerized AI agent deployment?**

Never bake secrets into Docker images or commit them to version control. The layered approach:
(1) Development -- `.env` files loaded by docker-compose, excluded from git via `.gitignore`.
(2) CI/CD -- GitHub Actions secrets injected as environment variables during build/test.
(3) Production (cloud-managed) -- AWS Secrets Manager, GCP Secret Manager, or Azure Key Vault.
ECS can inject secrets directly from Secrets Manager into container environment variables.
Kubernetes uses the External Secrets Operator to sync cloud secrets into K8s Secrets. (4) Rotation --
secrets should be rotatable without redeploying the agent. Use a client that fetches secrets
at startup or refreshes periodically, not one that reads from static environment variables.

**6. Explain the canary deployment strategy and why it is particularly valuable for AI agents.**

Canary deployment routes a small percentage of traffic (5-10%) to the new version while
monitoring key metrics. If metrics degrade, traffic is routed back to the stable version. For
AI agents, this is particularly valuable because: (1) Agent quality regressions are subtle --
a prompt change might produce slightly worse answers that pass unit tests but fail in production.
Canary catches this by monitoring real user interactions. (2) LLM behavior varies with input
distribution -- your eval suite might not cover the full distribution of production queries.
Canary exposes the new version to real traffic gradually. (3) Cost implications -- a bug that
causes retry loops or excessive token usage is caught on 10% of traffic, not 100%.

**7. What is the expand-contract pattern for database migrations, and why is it essential
for zero-downtime AI agent deployment?**

The expand-contract pattern splits schema changes into backward-compatible phases. Phase 1
(expand) adds new columns/tables as optional with defaults, so old code still works. Phase 2
(migrate) backfills existing data. Phase 3 (contract) removes old columns/code paths and
adds constraints. This is essential for AI agents because: (1) Agents are stateful -- a
mid-conversation user has data in the old schema format. Forcing a schema change would
corrupt or lose conversation state. (2) Rolling updates mean old and new code run simultaneously.
Both must work with the current schema. (3) Rollback safety -- if the new version has issues,
you roll back the code, not the database. The expanded schema works with both versions.

**8. How would you set up auto-scaling for an AI agent, and what metrics would you use?**

Standard metrics (CPU, memory) are necessary but insufficient for agents. Agent-specific
scaling metrics include: (1) Active conversation count per pod -- agents have a practical
limit on concurrent conversations due to memory for context. (2) Queue depth -- if using
async processing via SQS/Pub/Sub, scale based on message backlog. (3) Average response
latency -- if p95 latency exceeds SLA, scale up. (4) LLM API concurrency -- most providers
have per-account rate limits; more pods does not help if you are rate-limited.
Configuration: min replicas = 2 (high availability), max replicas based on cost budget,
scale-up aggressively (60s stabilization), scale-down conservatively (5min stabilization).

**9. What is the difference between Cloud Run and AWS Lambda for AI agent workloads?**

Cloud Run: (1) Supports containers directly -- your full Docker image runs as-is. (2) 60-minute
request timeout -- enough for complex agent tasks. (3) WebSocket support for streaming.
(4) Can keep warm instances (min-instances > 0) to avoid cold starts. (5) Concurrency per
instance (up to 1000) -- one instance handles many requests. Lambda: (1) 15-minute maximum
timeout -- hard limit that cannot be increased, insufficient for complex agent tasks.
(2) Custom runtime packaging with size limits (250MB). (3) No native WebSocket -- requires
API Gateway WebSocket which adds complexity. (4) One request per invocation (or up to 10
with provisioned concurrency). (5) Better for short, event-driven tasks like processing
queue messages. Cloud Run is generally better for conversational agents; Lambda is better
as a lightweight API gateway that queues work for container-based workers.

**10. How do you ensure zero-downtime during a Kubernetes rolling update for an AI agent?**

Five components: (1) Rolling update strategy with maxSurge=1, maxUnavailable=0 ensures no
pods are removed until new ones are healthy. (2) Readiness probe prevents traffic routing
to pods that have not finished startup (loading vector stores, warming caches). (3) PreStop
hook (`sleep 10`) gives the load balancer time to update its routing table before the pod
starts shutting down. (4) Graceful shutdown handler catches SIGTERM, stops accepting new
requests, waits for active conversations to complete (with a timeout), then exits.
(5) PodDisruptionBudget ensures at most one pod is unavailable at any time. Additionally,
terminationGracePeriodSeconds must be longer than preStop delay + drain timeout.

**11. How would you manage prompt versioning in a deployed agent?**

Prompts should not be hardcoded in application code. Instead: (1) Store prompts externally --
in a config store (Redis, DynamoDB, a config management service), version-controlled separately
from application code. (2) Pin prompt versions -- the agent configuration references specific
prompt versions (e.g., "system-prompt-v2.3"), not "latest". (3) Deploy prompts independently --
prompt changes should not require a new Docker build or container restart. The agent fetches
the configured prompt version at startup or on a refresh interval. (4) A/B test prompts --
route a percentage of traffic to a new prompt version, compare eval scores, then promote or
rollback. (5) Rollback instantly -- since prompts are external config, rolling back is a
config change (seconds), not a redeployment (minutes).

**12. What are the cost implications of different deployment strategies for AI agents?**

Infrastructure costs are typically small compared to LLM API costs, but deployment strategy
affects both: (1) Blue-green doubles infrastructure cost during deployment (two full environments
running simultaneously), but the window is short (15-30 minutes). (2) Canary adds 10% more
capacity during the canary window. (3) Rolling updates use maxSurge additional pods temporarily.
(4) Scale-to-zero (Cloud Run, Lambda) eliminates idle costs but adds cold-start latency.
(5) The biggest cost risk is a bad deployment that causes retry storms or prompt loops --
this can 10-100x your LLM API spend in minutes. Canary deployments are worth their infra
cost because they limit the blast radius of cost-increasing bugs.

---

## 14. Common Mistakes

### Mistake 1: Hardcoding LLM Model Versions as "latest"

**What happens:** You deploy with `model: "gpt-4o"`. OpenAI updates the model behind this
alias. Your agent's behavior changes without any deployment. Your evals now produce different
scores. Users report different behavior. You cannot reproduce last week's results.

**Fix:** Always pin model versions: `model: "gpt-4o-2024-08-06"`. Treat model version updates
as deployments -- run evals against the new version, deploy with canary, monitor.

### Mistake 2: Setting Container Memory Limits Too Low

**What happens:** You set a 512MB memory limit because "it is just a Node.js app." The agent
loads a vector store, caches embeddings, buffers conversation history. Memory usage hits 512MB.
Kubernetes OOM-kills the pod. It restarts. It loads everything again. Hits 512MB again.
OOM-killed again. Crash loop.

**Fix:** Measure actual memory usage under load before setting limits. Run a load test with
realistic conversation patterns. Set the limit to 2x the observed peak. Set `NODE_OPTIONS`
`--max-old-space-size` to 75% of the container memory limit so Node.js garbage collects
before hitting the hard limit.

### Mistake 3: No Graceful Shutdown Handler

**What happens:** You deploy a new version. Kubernetes sends SIGTERM to old pods. Node.js
default behavior: exit immediately. Users mid-conversation get a connection reset. Their
conversation context is lost. They have to start over.

**Fix:** Handle SIGTERM. Stop accepting new requests. Wait for active requests to complete
(with a timeout). Clean up resources. Then exit. Set `terminationGracePeriodSeconds` in
your pod spec to give the handler enough time to drain.

### Mistake 4: Using the Same API Keys for Dev, Staging, and Production

**What happens:** You accidentally burn through your production API credits during development.
Or worse: a bug in CI runs your eval suite in an infinite loop, consuming $500 in API credits
on your production key. Or a developer's laptop is compromised and your production key is
exposed.

**Fix:** Separate API keys per environment. Set spending limits on each key. CI/eval keys
should have the lowest limits. Production keys should have alerts at 50%, 75%, and 90% of
budget.

### Mistake 5: Not Configuring Ingress Timeouts for Long-Running Requests

**What happens:** Your Nginx ingress has the default 60-second proxy_read_timeout. A complex
agent query takes 65 seconds. Nginx returns 504 Gateway Timeout. The user sees an error. But
the agent is still processing in the background. The result is computed and thrown away. The
user retries. Another 65-second request. Another timeout. API costs double.

**Fix:** Set ingress timeouts to match your maximum expected agent response time plus buffer:
`proxy-read-timeout: 120` for agents with up to 90-second response times.

### Mistake 6: Skipping Health Checks or Making Them Too Simple

**What happens:** Your health check returns 200 if the Express server is running. Your
OpenAI API key expired. The server is "healthy" but every agent request fails. The load
balancer keeps routing traffic. Users get errors. Your monitoring shows all green because
the health check passes.

**Fix:** Readiness checks must verify ALL critical dependencies: LLM provider connectivity
(make a minimal API call), vector database connection, Redis connection, any tool service
availability. Cache results for a few seconds to avoid hammering dependencies, but check
them regularly.

### Mistake 7: Deploying Without an Eval Gate

**What happens:** A developer changes a system prompt "for clarity." All unit tests pass.
The Docker image builds. CI/CD deploys to production. The agent now refuses to use tools
because the new prompt accidentally removed the tool-use instructions. No automated check
caught this because unit tests verify code, not agent behavior.

**Fix:** Add eval gates to your CI/CD pipeline. Run your agent against a standardized test
suite before every deployment. If the eval score drops below a threshold, block the
deployment. This catches prompt regressions, model behavior changes, and RAG quality
degradation that unit tests miss.

### Mistake 8: Not Planning for Rollback

**What happens:** You deploy a new version at 5 PM on Friday. Users report issues. You try
to rollback. You realize you do not know what the previous container image tag was. Or you
rollback the code but the database migration is not backward compatible. Or you rollback
but the new version already rotated an API key. Friday evening becomes Saturday morning.

**Fix:** Every deployment must have a documented rollback procedure. Use immutable image
tags (not "latest"). Keep previous versions available for at least 24 hours. Test rollback
in staging. Make database migrations backward compatible (expand-contract pattern). Never
rotate secrets during a deployment.

---

## 15. Production Considerations

### Cost Management

```
COST MANAGEMENT STRATEGY

1. INFRASTRUCTURE COSTS
   - Use auto-scaling to avoid paying for idle capacity
   - Consider Spot/Preemptible instances for non-critical workloads (60% savings)
   - Scale to zero in development environments outside business hours
   - Use reserved instances for predictable baseline load (30-50% savings)
   - Monitor and set budget alerts at 50%, 75%, 90%

2. LLM API COSTS (usually 60-80% of total cost)
   - Implement request-level cost tracking
   - Set per-user and per-request cost limits
   - Use cheaper models for simple tasks (gpt-4o-mini for classification)
   - Cache frequent queries (semantic cache)
   - Implement prompt optimization to reduce token count
   - Monitor cost per conversation, per user, per feature

3. COST ALERTS
   - Daily cost anomaly detection (> 2x normal = alert)
   - Per-user cost tracking (one user generating 50% of costs = investigate)
   - Model cost comparison (track cost of primary vs fallback)
```

### Multi-Region Deployment

```
MULTI-REGION CONSIDERATIONS

When to go multi-region:
- Users in multiple continents (latency matters for chat UX)
- Compliance requirements (data residency)
- Disaster recovery (entire region can fail)

Architecture:
                    +-------------------+
                    | Global DNS        |
                    | (Route53/CloudDNS)|
                    | Latency-based     |
                    | routing           |
                    +--------+----------+
                             |
              +--------------+--------------+
              |                             |
     +--------+--------+          +--------+--------+
     | US-EAST-1       |          | EU-WEST-1       |
     |                 |          |                  |
     | Agent Cluster   |          | Agent Cluster    |
     | Redis (state)   |          | Redis (state)    |
     | Vector DB       |          | Vector DB        |
     +-----------------+          +------------------+

Challenge: LLM APIs are mostly US-based.
- OpenAI: US endpoints only (some Azure OpenAI regions in EU)
- Anthropic: US endpoints only
- Solution: Accept LLM latency OR use Azure OpenAI in EU regions
```

### Disaster Recovery

```
DISASTER RECOVERY PLAN

Component          | Backup Strategy              | Recovery Time
-------------------|------------------------------|---------------
Agent code         | Git repository (GitHub)      | Minutes (redeploy)
Docker images      | Multi-region ECR/GCR         | Minutes (pull from backup)
Infrastructure     | Terraform state in S3        | 15-30 min (terraform apply)
Vector DB data     | Nightly snapshots to S3      | 30-60 min (restore)
Redis state        | Redis persistence (AOF)      | 5 min (restore from snapshot)
Conversation hist. | Database with read replicas  | Minutes (promote replica)
API keys           | Secrets Manager (replicated)  | Minutes (region failover)
Prompts/config     | Version controlled            | Minutes (redeploy)

RTO (Recovery Time Objective): 30 minutes
RPO (Recovery Point Objective): 1 hour (hourly snapshots)
```

### Compliance and Data Residency

```
COMPLIANCE CHECKLIST

[ ] Data residency -- Where is user data stored? Where are LLM calls processed?
[ ] Encryption at rest -- All databases, object storage, backups
[ ] Encryption in transit -- TLS 1.3 everywhere, no plaintext internal traffic
[ ] Access logging -- Who accessed what, when (CloudTrail, GCP Audit Logs)
[ ] Secrets rotation -- API keys rotated every 90 days
[ ] Vulnerability scanning -- Container images scanned on push (ECR/GCR built-in)
[ ] Network isolation -- Agent pods in private subnets, no public IPs
[ ] PII handling -- Conversation data may contain PII, handle per GDPR/CCPA
[ ] Audit trail -- All agent actions logged with correlation IDs
[ ] Incident response -- Documented procedure for security incidents
```

### Monitoring in Production

Your observability setup from Module 12 must be adapted for the containerized deployment:

```
PRODUCTION MONITORING STACK

+--------------------------------------------------+
|                                                   |
|  Agent Pod                                        |
|  +------------------------------------------+    |
|  | Application Metrics (/metrics)            |    |
|  | - request_duration_seconds                |    |
|  | - active_conversations_count              |    |
|  | - llm_call_duration_seconds               |    |
|  | - llm_call_cost_dollars                   |    |
|  | - tool_execution_duration_seconds         |    |
|  | - error_count_by_type                     |    |
|  +------------------------------------------+    |
|                     |                             |
+--------------------------------------------------+
                      |
                      v
+------------------+    +------------------+    +------------------+
| Prometheus       |    | Loki             |    | Tempo            |
| (Metrics)        |    | (Logs)           |    | (Traces)         |
+------------------+    +------------------+    +------------------+
         |                       |                       |
         +-----------------------+-----------------------+
                                 |
                        +--------+--------+
                        | Grafana         |
                        | (Dashboards     |
                        |  + Alerting)    |
                        +-----------------+
                                 |
                        +--------+--------+
                        | PagerDuty /     |
                        | Opsgenie        |
                        | (On-call)       |
                        +-----------------+
```

### Key Production Alerts

```
ALERT CONFIGURATION

Critical (page on-call):
- Agent error rate > 5% for 5 minutes
- All pods unready for 1 minute
- LLM provider unreachable for 2 minutes
- Memory usage > 90% on any pod
- Queue depth > 1000 (processing backlog)
- No successful health check in 2 minutes

Warning (Slack notification):
- Agent p95 latency > 30 seconds for 10 minutes
- Pod restart count > 3 in 10 minutes
- LLM API cost > 2x daily average
- Eval score below threshold on scheduled run
- Container image vulnerability (critical/high)
- Certificate expiry < 14 days

Informational (dashboard only):
- Auto-scale event (scale up or down)
- Deployment started/completed
- Canary promotion/rollback
- Daily cost summary
```

---

## 16. Further Reading

### Docker and Containers
- Docker documentation: https://docs.docker.com
- Dockerfile best practices: https://docs.docker.com/develop/develop-images/dockerfile_best-practices/
- Docker Compose specification: https://docs.docker.com/compose/compose-file/

### Kubernetes
- Kubernetes documentation: https://kubernetes.io/docs/
- Kubernetes Patterns (book by Bilgin Ibryam and Roland Huss)
- Kubernetes Best Practices (book by Brendan Burns et al.)

### Cloud Providers
- AWS ECS documentation: https://docs.aws.amazon.com/ecs/
- Google Cloud Run documentation: https://cloud.google.com/run/docs
- Azure Container Apps documentation: https://learn.microsoft.com/en-us/azure/container-apps/

### Terraform
- Terraform documentation: https://developer.hashicorp.com/terraform/docs
- Terraform AWS provider: https://registry.terraform.io/providers/hashicorp/aws/latest/docs
- Terraform Up and Running (book by Yevgeniy Brikman)

### CI/CD
- GitHub Actions documentation: https://docs.github.com/en/actions
- Continuous Delivery (book by Jez Humble and David Farley)

### AI Agent Deployment
- LangChain deployment guides: https://python.langchain.com/docs/guides/deployments/
- OpenAI production best practices: https://platform.openai.com/docs/guides/production-best-practices
- Anthropic deployment documentation: https://docs.anthropic.com

---

**Next Module:** Module 16 -- Scaling and Performance Optimization

In the next module, we dive deeper into making your deployed agent handle massive scale:
connection pooling strategies, horizontal vs vertical scaling decisions, caching architectures
for LLM responses, database query optimization for vector stores, and benchmarking
methodologies for AI agents. You have the deployment foundation. Now we make it fast.
