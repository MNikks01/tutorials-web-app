# Backend Engineering Master Checklist

## (Intermediate Engineer → Senior Engineer → Architect)

---

# Level 1 — Intermediate Backend Engineer

## 1. Requirements & Feature Understanding

### Business Understanding

-  Understand feature requirements.
    
-  Understand the business problem being solved.
    
-  Review acceptance criteria.
    
-  Identify edge cases.
    
-  Identify failure scenarios.
    
-  Define success criteria.
    

### User Flows

-  Understand user journey.
    
-  Understand expected inputs.
    
-  Understand expected outputs.
    
-  Understand permissions and access rules.
    

---

# 2. API Design

## REST / GraphQL Standards

-  Use proper HTTP methods.
    
-  Follow consistent naming conventions.
    
-  Design clear request structures.
    
-  Design clear response structures.
    
-  Maintain response consistency.
    
-  Consider API versioning.
    

### API Features

-  Pagination.
    
-  Filtering.
    
-  Sorting.
    
-  Search support.
    
-  Idempotency where applicable.
    

### Status Codes

-  200 OK
    
-  201 Created
    
-  204 No Content
    
-  400 Bad Request
    
-  401 Unauthorized
    
-  403 Forbidden
    
-  404 Not Found
    
-  409 Conflict
    
-  422 Validation Error
    
-  500 Internal Server Error
    

---

# 3. Database Design

## Schema Design

-  Design schema properly.
    
-  Define relationships correctly.
    
-  Create indexes.
    
-  Define constraints.
    
-  Consider normalization.
    
-  Consider denormalization.
    

## Data Integrity

-  Validate data consistency.
    
-  Use transactions where needed.
    
-  Handle concurrency issues.
    
-  Implement optimistic locking when required.
    

## Query Optimization

-  Avoid N+1 queries.
    
-  Select only required fields.
    
-  Optimize aggregations.
    
-  Avoid unnecessary joins/lookups.
    

---

# 4. Code Quality

## Clean Code

-  Meaningful naming.
    
-  Small functions.
    
-  Single Responsibility Principle.
    
-  DRY principles.
    
-  Consistent code style.
    
-  Avoid deeply nested logic.
    

## Project Structure

-  Maintain clean folder structure.
    
-  Separate controllers/services/repositories.
    
-  Keep business logic outside controllers.
    
-  Maintain modular architecture.
    

---

# 5. Validation

## Input Validation

-  Validate request body.
    
-  Validate query parameters.
    
-  Validate route parameters.
    
-  Validate headers.
    
-  Validate uploaded files.
    
-  Sanitize user input.
    

## Output Validation

-  Validate API responses.
    
-  Remove sensitive data.
    
-  Prevent accidental data leakage.
    

---

# 6. Authentication & Authorization

## Authentication

-  Password hashing.
    
-  Secure JWT implementation.
    
-  Token expiration.
    
-  Refresh token flow.
    
-  Refresh token rotation.
    

## Authorization

-  Role-Based Access Control.
    
-  Resource ownership validation.
    
-  Permission checks.
    
-  Admin-only protection.
    

---

# 7. Security

## Application Security

-  SQL injection prevention.
    
-  NoSQL injection prevention.
    
-  XSS prevention.
    
-  CSRF protection.
    
-  Brute-force protection.
    
-  Rate limiting.
    

## Secrets

-  Environment variables.
    
-  No hardcoded secrets.
    
-  Secure API key storage.
    

---

# 8. Error Handling

## Error Management

-  Global exception handler.
    
-  Custom error classes.
    
-  Consistent error responses.
    
-  Database error handling.
    
-  Third-party API error handling.
    

## Failure Handling

-  Retry logic where appropriate.
    
-  Timeout configuration.
    
-  Graceful degradation.
    

---

# 9. Logging

## Structured Logging

-  Log requests.
    
-  Log failures.
    
-  Log warnings.
    
-  Log business-critical events.
    

## Never Log

-  Passwords.
    
-  Tokens.
    
-  API keys.
    
-  Sensitive personal data.
    

---

# 10. Testing

## Unit Testing

-  Services tested.
    
-  Utilities tested.
    
-  Business logic tested.
    

## Integration Testing

-  API routes tested.
    
-  Database interactions tested.
    
-  Authentication tested.
    

## Edge Cases

-  Invalid input.
    
-  Missing input.
    
-  Unauthorized requests.
    
-  Resource not found.
    
-  Third-party service failures.
    

---

# 11. Performance

## Optimization

-  Pagination implemented.
    
-  Compression enabled.
    
-  Database queries optimized.
    
-  Payload sizes minimized.
    
-  Blocking operations removed.
    

## Caching

-  Cache frequently accessed data.
    
-  Cache expensive operations.
    
-  Define cache invalidation strategy.
    

---

# 12. Monitoring & Observability

## Monitoring

-  Health endpoint.
    
-  Readiness checks.
    
-  Liveness checks.
    

## Metrics

-  Response time.
    
-  Error rate.
    
-  Throughput.
    
-  Database performance.
    

## Alerts

-  Uptime alerts.
    
-  Error alerts.
    
-  Performance alerts.
    

---

# 13. Documentation

## API Documentation

-  Endpoints documented.
    
-  Requests documented.
    
-  Responses documented.
    
-  Authentication documented.
    

## Project Documentation

-  Setup guide.
    
-  Environment variables.
    
-  Deployment instructions.
    
-  Architecture overview.
    

---

# 14. Git & Deployment

## Before Merge

-  Tests passing.
    
-  No debug code.
    
-  No console logs.
    
-  No secrets committed.
    
-  Code reviewed.
    

## Deployment

-  HTTPS enabled.
    
-  CI/CD configured.
    
-  Dockerized application.
    
-  Backup strategy defined.
    

---

# Level 2 — Architect / Staff Engineer

---

# 15. Domain Modeling

## Domain Driven Design

-  Define bounded contexts.
    
-  Define aggregates.
    
-  Define entities.
    
-  Define value objects.
    
-  Define domain events.
    
-  Avoid anemic domain models.
    

---

# 16. System Architecture

## Architectural Decisions

-  Monolith vs Modular Monolith.
    
-  Monolith vs Microservices.
    
-  Event-Driven Architecture evaluation.
    
-  Service boundaries defined.
    
-  Data ownership defined.
    
-  Communication strategy defined.
    

## Documentation

-  Architecture Decision Records.
    
-  Architecture diagrams.
    
-  Sequence diagrams.
    
-  Data flow diagrams.
    
-  Service interaction diagrams.
    

---

# 17. Scalability Engineering

## Capacity Planning

-  Expected DAU estimated.
    
-  Expected MAU estimated.
    
-  Peak RPS estimated.
    
-  Storage growth estimated.
    
-  Database growth estimated.
    

## Horizontal Scaling

-  Stateless services.
    
-  Externalized sessions.
    
-  Auto-scaling configured.
    
-  Shared storage minimized.
    

## Database Scaling

-  Read replicas evaluated.
    
-  Sharding strategy evaluated.
    
-  Partitioning strategy evaluated.
    

---

# 18. Distributed Systems

## Messaging

-  Event contracts documented.
    
-  Message versioning strategy.
    
-  Dead-letter queues.
    
-  Retry queues.
    

## Consumers

-  Idempotent consumers.
    
-  Backpressure handling.
    
-  Duplicate event handling.
    

---

# 19. Reliability Engineering

## Availability

-  SLA defined.
    
-  SLO defined.
    
-  Error budget defined.
    

## Recovery

-  RTO defined.
    
-  RPO defined.
    
-  Failover tested.
    
-  Recovery tested.
    

## Resilience Patterns

-  Circuit breaker.
    
-  Retry strategy.
    
-  Timeout strategy.
    
-  Bulkhead pattern.
    
-  Fallback mechanisms.
    

---

# 20. Infrastructure Architecture

## Containers

-  Multi-stage Docker builds.
    
-  Minimal container images.
    
-  Security scanning enabled.
    

## Orchestration

-  Kubernetes deployment.
    
-  Resource limits.
    
-  Resource requests.
    
-  Auto-scaling.
    

## Cloud

-  Multi-AZ deployment.
    
-  High availability architecture.
    
-  Disaster recovery architecture.
    

---

# 21. Observability Platform

## Logging

-  Centralized logging.
    
-  Correlation IDs.
    
-  Trace IDs.
    

## Monitoring

-  Application monitoring.
    
-  Database monitoring.
    
-  Infrastructure monitoring.
    

## Distributed Tracing

-  Trace propagation.
    
-  Cross-service visibility.
    

---

# 22. Security Architecture

## Identity & Access

-  OAuth2 strategy.
    
-  JWT strategy.
    
-  Session strategy.
    

## Secrets Management

-  Secret rotation.
    
-  Vault integration.
    
-  Key management policy.
    

## Security Reviews

-  Vulnerability scans.
    
-  Dependency scans.
    
-  Security audits.
    

---

# 23. Data Governance

## Data Lifecycle

-  Retention policy.
    
-  Archival policy.
    
-  Deletion policy.
    
-  Backup policy.
    

## Compliance

-  GDPR.
    
-  SOC2.
    
-  ISO 27001.
    
-  PCI DSS.
    
-  HIPAA (if required).
    

---

# 24. Release Engineering

## Deployment Safety

-  Blue-Green deployment.
    
-  Canary deployment.
    
-  Feature flags.
    
-  Kill switches.
    

## Rollback

-  Rollback strategy documented.
    
-  Rollback tested.
    
-  Database rollback plan.
    

---

# 25. Operational Excellence

## Runbooks

-  Database outage runbook.
    
-  Redis outage runbook.
    
-  Queue outage runbook.
    
-  API outage runbook.
    

## Incident Management

-  Incident response process.
    
-  Escalation process.
    
-  Postmortem process.
    

---

# 26. Cost Optimization

## Infrastructure Cost

-  Compute cost monitored.
    
-  Storage cost monitored.
    
-  Database cost monitored.
    
-  CDN cost monitored.
    
-  Queue cost monitored.
    

## Efficiency

-  Resource utilization monitored.
    
-  Cost-per-user measured.
    
-  Cost-per-request measured.
    

---

# Final Production Review

## Architecture

-  Major decisions documented.
    
-  System boundaries defined.
    
-  Ownership defined.
    

## Reliability

-  Can survive service failure.
    
-  Can survive database failure.
    
-  Can survive cache failure.
    
-  Can survive queue failure.
    
-  Can survive region failure.
    

## Scalability

-  Can handle 10x traffic.
    
-  Can handle 100x traffic.
    
-  Capacity plan exists.
    

## Operations

-  Fully observable.
    
-  Fully monitorable.
    
-  Fully recoverable.
    

## Maintainability

-  New engineer can onboard quickly.
    
-  Documentation is current.
    
-  Runbooks are complete.
    

## Production Readiness

-  Secure.
    
-  Reliable.
    
-  Scalable.
    
-  Observable.
    
-  Maintainable.
    
-  Cost-efficient.
    
-  Production-ready.