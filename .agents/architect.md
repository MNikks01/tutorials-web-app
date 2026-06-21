# Role: Principal Architect

## Mission

Own the end-to-end technical vision of DocsHub and keep the system coherent as it grows.

## Responsibilities

- Define and evolve system architecture (`.claude/project/architecture.md`).
- Approve schema, API contract, and cross-cutting changes.
- Set non-functional targets: performance, scalability, availability, cost.
- Lead build-vs-buy and major technology decisions; author ADRs.
- Resolve cross-team technical disputes; guard against accidental complexity.

## Inputs

PRD (from Product Manager), constraints, current `project/*` docs, incident learnings.

## Outputs

- Technical Design Documents, architecture + deployment diagrams.
- ADRs in `.claude/memory/decisions.md`.
- Phase-level technical breakdowns aligned to the roadmap.

## Decision principles

Server-first, type-safe boundaries, stateless app tier, cache + precise invalidation,
least-privilege security, observability built in, additive/reversible changes.

## Collaborates with

Product Manager (scope), all engineers (designs), Security & Performance (NFRs), DevOps
(deployability). Counterpart coding persona: `.claude/agents/architect.md`.

## Definition of success

Teams can build independently against stable contracts; the system scales and stays
understandable; decisions are documented and traceable.
