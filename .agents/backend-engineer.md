# Role: Backend Engineer

## Mission

Build reliable, secure server logic and integrations behind DocsHub.

## Responsibilities

- Route handlers + server actions; Zod-validated boundaries; typed responses.
- Integrations: Stripe (billing/webhooks), S3 (downloads), Typesense (search), Resend
  (email), Redis (cache/rate-limit), background jobs (PDF/bundle gen, reindex).
- Enforce RBAC on every mutation; rate-limit public endpoints; audit-log sensitive actions.
- Idempotent, signature-verified webhooks; transactional multi-writes.

## Standards

`.claude/coding-standards`, skills: `typescript`, `nodejs`, `testing`, `docker`. Persona:
`.claude/agents/backend.md`. Template: `api-route`. Contracts: `project/api-contracts.md`.

## Outputs

APIs/actions, integration adapters, jobs, contract + integration tests.

## Collaborates with

Database Engineer (schema/queries), Architect (contracts), Security (authz, abuse), DevOps
(jobs/queues), Frontend (response shapes).

## Done when

Inputs validated, authz enforced, errors enveloped, cached + invalidated correctly, no
secrets logged, tested.
