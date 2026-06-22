# Module 14 — Real Projects: Theory

## Why Build Real Projects?

Isolated tutorials teach individual services in isolation. Real applications require integrating multiple services simultaneously — an S3 presigned upload also needs Cognito for auth, which needs Secrets Manager for the DB connection, which needs a VPC endpoint to avoid NAT costs. The interaction between services is where most production bugs and architectural mistakes occur.

This module contains five complete, production-grade MERN applications. Each demonstrates a distinct pattern that recurs across most real-world AWS deployments.

---

## Project Overview

### Project 01: Blog Platform
**Key patterns:** MongoDB + S3 image upload + Cognito auth + CloudFront CDN

A content management system where authors write posts in Markdown, upload cover images, and readers browse a paginated feed. Demonstrates the complete file upload flow (presigned URL → direct S3 PUT → confirm), image processing with Sharp (resize + WebP conversion), and CloudFront caching for optimized delivery.

**AWS services:** S3, CloudFront, Cognito, Secrets Manager, CloudWatch

---

### Project 02: E-Commerce API
**Key patterns:** PostgreSQL (transactions) + DynamoDB (cart/sessions) + hybrid DB strategy

A product catalog and order management API using two databases for different data needs: PostgreSQL for transactional data (products, orders — where ACID properties matter) and DynamoDB for ephemeral data (shopping carts with 7-day TTL, user sessions). Demonstrates why you don't pick one database for everything.

**AWS services:** RDS PostgreSQL, DynamoDB, Secrets Manager, Cognito

---

### Project 03: Real-Time Chat
**Key patterns:** Socket.io + Redis adapter (multi-task pub/sub) + DynamoDB message history

A chat application that works correctly when scaled horizontally across multiple ECS tasks. This is the critical distinction: Socket.io without a Redis adapter only broadcasts to connections on the same task. With the Redis adapter, all tasks subscribe to the same pub/sub channel — any task can deliver any message.

**AWS services:** ElastiCache Redis, DynamoDB, Cognito, ECS Fargate

---

### Project 04: Secure File Sharing
**Key patterns:** 3-step presigned upload, DynamoDB share tokens, time-limited download URLs

A Dropbox-style file sharing service. The 3-step upload flow (presign → client uploads directly to S3 → confirm) is the correct pattern for all file uploads — the server never proxies file bytes. Share tokens are stored in DynamoDB with a GSI for token lookup, and download URLs expire in 5 minutes to prevent link sharing.

**AWS services:** S3, DynamoDB (single-table + GSI), Cognito, Secrets Manager

---

### Project 05: Multi-Tenant SaaS
**Key patterns:** Cognito custom attributes, pre-token Lambda, PostgreSQL RLS, S3 prefix isolation

A multi-tenant platform where each organization's data is completely isolated from others. Demonstrates all four layers of tenant isolation: JWT claims, application middleware, database RLS, and S3 key prefix scoping.

**AWS services:** Cognito, Lambda (pre-token trigger), RDS PostgreSQL, S3, Secrets Manager

---

## Common Patterns Across All Projects

### Authentication Pattern
All five projects use the same authentication approach:
1. Cognito User Pool issues JWTs (no custom auth server to maintain)
2. `CognitoJwtVerifier.create()` initializes once at module level (not per request)
3. `requireAuth` middleware verifies the Bearer token
4. `req.user` contains the verified Cognito claims

### Secret Loading Pattern
All projects use SecretCache with 1-hour TTL. Secrets Manager is queried once on startup, then cached in memory. This avoids per-request API calls that add latency and cost.

### Graceful Shutdown Pattern
All projects handle `SIGTERM` by:
1. Stopping new connections (`server.close()`)
2. Waiting for in-flight requests (Express handles this)
3. Closing the DB pool (`pool.end()` or `mongoose.connection.close()`)
4. Exiting with code 0

This is required for zero-downtime ECS rolling deployments.

### Structured Logging Pattern
All projects log JSON to stdout. ECS/CloudWatch collects the JSON stream and makes it searchable. Never use `console.log("Error: " + error)` — use `console.error(JSON.stringify({ level: 'ERROR', message: error.message, requestId: req.id }))`.

---

## What Makes These "Production-Grade"

Each project includes:
- **Multi-stage Docker build** — separate build and runtime layers, non-root user, health check
- **No hardcoded credentials** — all secrets from Secrets Manager via IAM role
- **Input validation** — body size limits, type checks, SQL parameterization (no injection)
- **Error handling** — Express error middleware, no unhandled promise rejections
- **Graceful shutdown** — SIGTERM handler for zero-downtime ECS deploys
- **Structured logging** — JSON format with requestId correlation
- **Rate limiting** — express-rate-limit to prevent abuse
