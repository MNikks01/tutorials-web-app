# DocsHub — Product Documentation

Human-facing product, design, and strategy documentation. Engineering source-of-truth specs
(schema, contracts, standards) live in `.claude/project/` and are referenced here, not
duplicated.

## Index

| #   | Document                                                   | Purpose                                                              |
| --- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| 01  | [Product Requirements (PRD)](./01-product-requirements.md) | Why/what: users, scope, success metrics                              |
| 02  | [Technical Design (TDD)](./02-technical-design.md)         | How: system design, components, decisions                            |
| 03  | [Architecture Diagrams](./03-architecture-diagrams.md)     | System, deployment, request-flow, CI/CD diagrams                     |
| 04  | [Database Schema](./04-database-schema.md)                 | ER model + ERD (source: `.claude/project/database-schema.md`)        |
| 05  | [API Contracts](./05-api-contracts.md)                     | Endpoints + conventions (source: `.claude/project/api-contracts.md`) |
| 06  | [Folder Structure](./06-folder-structure.md)               | Monorepo layout (source: `.claude/project/folder-structure.md`)      |
| 07  | [User Flows](./07-user-flows.md)                           | Key journeys as flow diagrams                                        |
| 08  | [Wireframes](./08-wireframes.md)                           | Low-fidelity layouts for core screens                                |
| 09  | [SEO Strategy](./09-seo-strategy.md)                       | Metadata, sitemap, structured data, ranking                          |
| 10  | [AI Discoverability](./10-ai-discoverability.md)           | llms.txt, llms-full.txt, mcp.json, RSS                               |
| 11  | [Content Strategy](./11-content-strategy.md)               | Taxonomy, voice, lifecycle, editorial                                |
| 12  | [Design System](./12-design-system.md)                     | Tokens: color, type, spacing, theming                                |
| 13  | [DevOps Strategy](./13-devops-strategy.md)                 | Environments, CI/CD, infra, containers                               |
| 14  | [Monitoring Strategy](./14-monitoring-strategy.md)         | Observability, alerting, SLOs                                        |
| 15  | [Security Strategy](./15-security-strategy.md)             | OWASP, RBAC, hardening, audit                                        |
| 16  | [Testing Strategy](./16-testing-strategy.md)               | Pyramid, coverage, critical flows                                    |
| 17  | [Launch Plan](./17-launch-plan.md)                         | Go-to-market + readiness gates                                       |
| 18  | [Roadmap (12-month)](./18-roadmap.md)                      | Phases, milestones, risks                                            |
| 19  | [Implementation Status](./19-implementation-status.md)     | Phase → code traceability (what's shipped)                           |

## Reading order

Start with **01 (PRD)** and **02 (TDD)**. Designers → 07, 08, 12. Engineers → 02–06, 13–16.
Growth → 09, 10, 11, 17. Current state → **19**.

## Status

**Implemented.** All 10 roadmap phases + documented refinements/follow-ups are merged to
`main`. See [19 — Implementation Status](./19-implementation-status.md) for the phase → code
map. These design docs describe the intended system; where a detail evolved during build, the
code + `.claude/memory/changelog.md` are authoritative.
