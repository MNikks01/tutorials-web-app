# Section 10 — Claude Workflow Playbooks

[← Prompt Engineering](09-prompt-engineering.md) · [Index](README.md) · [Next: Common Mistakes →](11-common-mistakes.md)

Each playbook = Planning → Architecture → Development → Testing → Deployment → Maintenance, with the prompts/checks that matter.

---

## 10.1 Building a SaaS product

```mermaid
flowchart LR
    P[Plan: specs in docs/specs] --> A[Architecture: multi-tenant, auth, billing]
    A --> D[Dev: vertical slices]
    D --> T[Test: unit + integration + e2e on critical paths]
    T --> DEP[Deploy: CI/CD, migrations, env]
    DEP --> M[Maintain: monitoring, flags, ADRs]
```
- **Planning:** write `docs/specs/feature.md` (user story + acceptance). Ask Claude to critique scope.
- **Architecture:** lock tenancy model (orgId scoping), authz, billing (Stripe idempotency), data model. ADR each big choice.
- **Development:** ship vertical slices (UI→API→DB→test) one at a time. CLAUDE.md enforces conventions.
- **Testing:** unit for logic, integration for boundaries, e2e for signup/billing.
- **Deployment:** automated migrations, staged envs, feature flags for risky rollouts.
- **Maintenance:** error monitoring, dashboards, scheduled dependency review.
- **Checklist:** ☐ tenant isolation tested ☐ webhooks idempotent ☐ PII not logged ☐ rollback plan.

## 10.2 Building a MERN application

- **Planning:** data model + API contract first (`docs/specs/api.md`).
- **Architecture:** `client/` (React), `server/` (Express), `models/` (Mongoose), shared types. Validation (Zod) at the API boundary.
- **Development order:** schema → API endpoint → tests → React hook → UI. One resource at a time.
- **Testing:** Supertest for API, React Testing Library for components.
- **Deployment:** containerized; env via `.env.example`; Atlas/managed Mongo.
- **Maintenance:** index review, query profiling.
- **Prompt:** `Implement the Orders resource end-to-end: Mongoose model, Express CRUD with Zod validation, Supertest tests, and a useOrders hook. Minimal diff, follow patterns in the Users resource.`

## 10.3 Building an AI Agent

- **Planning:** goal, tool list, autonomy level, **evals** (see [§7](07-building-agents.md)).
- **Architecture:** planner→executor→memory; typed tools; logging.
- **Development:** build one tool at a time; add an eval per tool.
- **Testing:** eval suite (golden tasks), adversarial inputs, token-budget tests.
- **Deployment:** cap iterations/budget; observability; kill switch.
- **Maintenance:** track eval scores over time; expand toolset only with new evals.
- See the runnable reference at [`../examples/agent/`](../examples/agent/).

## 10.4 Building a Chrome Extension

- **Planning:** define permissions (least privilege), MV3, surfaces (popup/content/background).
- **Architecture:** `manifest.json` (MV3), service worker (background), content scripts, message passing.
- **Development:** scaffold manifest → background ↔ content messaging → UI. Mind CSP and isolated worlds.
- **Testing:** load unpacked; test on target sites; check permission prompts.
- **Deployment:** package, store listing, privacy disclosure.
- **Maintenance:** watch for Chrome API/manifest deprecations.
- **Prompt:** `Create an MV3 extension: content script that extracts <data>, background worker that stores it, popup that lists it. Least-privilege permissions; explain each permission.`

## 10.5 Building a Mobile App

- **Planning:** platforms, offline behavior, auth, push.
- **Architecture:** React Native/Expo; navigation; state; API layer; secure storage for tokens.
- **Development:** screen + data hook + test per feature; platform-conditional code isolated.
- **Testing:** component tests; device/emulator smoke tests; deep-link tests.
- **Deployment:** EAS/build pipelines; store submission; OTA updates where allowed.
- **Maintenance:** crash reporting; staged rollouts.

## 10.6 Building a Startup MVP

```mermaid
flowchart LR
    Idea --> Slice[Thinnest end-to-end slice]
    Slice --> Ship[Ship to real users]
    Ship --> Learn[Measure + learn]
    Learn --> Next[Next slice or pivot]
```
- Optimize for **learning speed**. Cut scope ruthlessly. No premature infra/abstraction.
- CLAUDE.md "Startup" template; "no new deps without asking."
- One vertical slice at a time, each shippable.
- **Checklist:** ☐ analytics on key action ☐ auth ☐ deploy pipeline ☐ feedback loop.

## 10.7 Maintaining a production application

- **Daily/triage:** reproduce from exact errors; add regression test before fixing.
- **Dependency hygiene:** scheduled updates; read changelogs; run full suite.
- **Refactors:** behind green tests, small steps ([§8.5](08-existing-codebases.md)).
- **Incident flow:** mitigate → root-cause with logs → regression test → ADR if systemic.
- **Maintenance checklist:** ☐ monitoring/alerts ☐ backups tested ☐ on-call runbook ☐ rollback verified ☐ deps current.

---

[← Prompt Engineering](09-prompt-engineering.md) · [Index](README.md) · [Next: Common Mistakes →](11-common-mistakes.md)
