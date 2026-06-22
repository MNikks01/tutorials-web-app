# Artifacts Masterclass

[← Caching Masterclass](CACHING_MASTERCLASS.md) · [Index](README.md) · [Next: Connectors Masterclass →](CONNECTORS_MASTERCLASS.md)

> "Artifacts" here means two related things: (1) Claude.ai's Artifacts feature — standalone, renderable content (code, documents, diagrams) surfaced outside the chat flow, and (2) the broader engineering convention of **durable, versioned outputs** an agent produces — PRDs, design docs, runbooks — that outlive a single conversation. This document covers both, with an emphasis on the artifact *lifecycle* for agent-generated documents. Templates live in [`artifacts/templates/`](artifacts/templates/).

---

## Table of Contents

1. [What Artifacts Are](#1-what-artifacts-are)
2. [Artifact Lifecycle](#2-artifact-lifecycle)
3. [Artifact Versioning](#3-artifact-versioning)
4. [Artifact Management & Organization](#4-artifact-management--organization)
5. [Artifact Reuse & Libraries](#5-artifact-reuse--libraries)
6. [Artifact Templates](#6-artifact-templates)
7. [Exercises](#7-exercises)

---

## 1. What Artifacts Are

### Claude.ai Artifacts (product feature)
A side-panel rendering of substantial generated content — code, React components, documents, diagrams, SVGs — that's separate from the conversational flow. Useful when the *output itself* is the deliverable, not just an answer about it.

### Artifacts as an engineering pattern (this section's focus)
In agent workflows, an "artifact" is any **file an agent writes that represents a checkpoint of work** — meant to be read by a human, another agent, or a future session. The defining property: **it survives the conversation that created it.**

```mermaid
flowchart LR
    CONV[Conversation / agent run<br/>ephemeral] -->|produces| ART[Artifact: file on disk<br/>persistent]
    ART -->|read by| HUMAN[Human reviewer]
    ART -->|read by| NEXTAGENT[Next agent in pipeline]
    ART -->|read by| FUTURE[Future session<br/>via CLAUDE.md reference]
```

| Artifact type | Example | Typical location |
|---|---|---|
| PRD | `artifacts/prds/2026-06-export-feature.md` | `artifacts/prds/` |
| Architecture doc | `artifacts/architecture/notification-system.md` | `artifacts/architecture/` |
| System design | Design doc with diagrams, trade-offs | `artifacts/architecture/` |
| Roadmap | Quarterly plan | `artifacts/roadmaps/` |
| Spec | API/technical specification | `artifacts/specs/` |
| Technical doc | README, API reference | `docs/` |
| Runbook | Step-by-step ops procedure | `artifacts/runbooks/` |
| Postmortem | Incident retrospective | `artifacts/postmortems/` |

---

## 2. Artifact Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: Agent generates initial version
    Draft --> Review: Human or Reviewer Agent reviews
    Review --> Draft: Changes requested
    Review --> Approved: Accepted
    Approved --> Active: In use (referenced from CLAUDE.md/code)
    Active --> Superseded: Replaced by newer artifact
    Active --> Archived: No longer relevant but kept for history
    Superseded --> Archived
    Archived --> [*]
```

| Stage | What happens | Who acts |
|---|---|---|
| **Draft** | Agent produces first version from a prompt/template | Generating agent |
| **Review** | Checked for accuracy, completeness, alignment with goals | Human or Reviewer Agent |
| **Approved** | Marked as the source of truth | Human (sign-off) |
| **Active** | Referenced by CLAUDE.md, other docs, or used to drive implementation | Whole team |
| **Superseded** | A newer version exists; old one kept for history with a pointer | Author of new version |
| **Archived** | Moved to an archive folder, excluded from active references | Periodic cleanup |

**Key practice:** every artifact should state its own status and date at the top:

```markdown
---
status: active
created: 2026-04-02
last_reviewed: 2026-05-20
supersedes: artifacts/prds/2026-01-export-feature-v1.md
---
```

This lets Claude (and humans) quickly tell whether a document found via Grep is still trustworthy.

---

## 3. Artifact Versioning

Three approaches, in increasing order of formality:

| Approach | How | Best for |
|---|---|---|
| **Git history** | Just commit changes; `git log` is the version history | Most cases — the artifact lives in the repo |
| **Dated filenames** | `2026-01-export-feature-v1.md`, `2026-04-export-feature-v2.md` with a `supersedes` pointer | When old versions must remain easily browsable side-by-side |
| **Changelog section** | A `## Changelog` section at the bottom of the artifact itself | Living documents (runbooks, architecture docs) that evolve incrementally |

```markdown
## Changelog
- 2026-05-20: Updated rollback steps after incident-2026-05-18 postmortem
- 2026-04-02: Initial version
```

**Anti-pattern:** `final_v2_FINAL_reallyfinal.md`. If you find yourself naming files this way, you need git (for code-adjacent docs) or a `supersedes` field (for standalone docs).

---

## 4. Artifact Management & Organization

```
artifacts/
├── prds/
│   ├── 2026-06-csv-export.md
│   └── README.md                 # index of all PRDs with status
├── architecture/
│   ├── notification-system.md
│   └── payments-v2-migration.md
├── roadmaps/
│   └── 2026-q3-roadmap.md
├── specs/
│   └── webhook-api-v1.md
├── runbooks/
│   ├── deploy-payments-service.md
│   └── rotate-database-credentials.md
├── postmortems/
│   └── 2026-05-18-checkout-outage.md
└── templates/
    ├── prd.template.md
    ├── architecture-doc.template.md
    ├── runbook.template.md
    └── postmortem.template.md
```

**Index files matter.** A `README.md` in each subfolder listing artifacts with status/date lets Claude (and humans) quickly find "is there already a PRD for this?" via one Read instead of opening every file.

```markdown
<!-- artifacts/prds/README.md -->
| PRD | Status | Date | Owner |
|---|---|---|---|
| [CSV Export](2026-06-csv-export.md) | Active | 2026-06-01 | @nikhil |
| [Bulk Delete](2026-03-bulk-delete.md) | Superseded by CSV Export | 2026-03-10 | @nikhil |
```

---

## 5. Artifact Reuse & Libraries

Templates (Section 6) are the unit of reuse for *structure*. For *content*, build a small library of "good examples" that new artifacts can be modeled on:

```mermaid
flowchart TD
    NEWTASK[New PRD needed] --> TEMPLATE[Start from artifacts/templates/prd.template.md]
    TEMPLATE --> EXAMPLE[Reference a strong past PRD<br/>for tone/depth calibration]
    EXAMPLE --> DRAFT[Draft new PRD]
    DRAFT --> LIBRARY[Once approved, becomes<br/>a future reference example]
```

Tag a few historical artifacts as "exemplars" in the index (`README.md`) so agents and humans know which past documents represent the bar to match.

---

## 6. Artifact Templates

### PRD Template

```markdown
---
status: draft
created: <date>
owner: <name>
---

# PRD: <Feature Name>

## Problem Statement
What user/business problem does this solve? Why now?

## Goals
- ...

## Non-Goals
- Explicitly out of scope: ...

## User Stories & Acceptance Criteria
- As a <role>, I want <capability> so that <benefit>.
  - [ ] Acceptance criterion 1 (testable)
  - [ ] Acceptance criterion 2 (testable)

## Open Questions
- ...

## Success Metrics
- ...
```

### Architecture Doc Template

```markdown
---
status: draft
created: <date>
---

# Architecture: <System Name>

## Context
What exists today? What's driving this change?

## Component Diagram
```mermaid
flowchart LR
    A[Component A] --> B[Component B]
```

## Data Model
...

## Alternatives Considered
| Option | Pros | Cons | Verdict |
|---|---|---|---|
| A | | | Rejected: ... |
| B | | | **Chosen** |

## Trade-offs & Risks
...

## Rollout Plan
...
```

### Runbook Template

```markdown
---
status: active
last_reviewed: <date>
---

# Runbook: <Procedure Name>

## When to use this
Trigger conditions / symptoms.

## Prerequisites
- Access required: ...
- Tools required: ...

## Steps
1. ...
2. ...
3. ...

## Verification
How to confirm success.

## Rollback
How to undo if something goes wrong.

## Escalation
Who to contact if this runbook doesn't resolve the issue.
```

### Postmortem Template (blameless)

```markdown
---
status: active
incident_date: <date>
severity: <SEV1/2/3>
---

# Postmortem: <Incident Title>

## Summary
One paragraph: what happened, impact, duration.

## Timeline
| Time (UTC) | Event |
|---|---|
| | Incident began |
| | Detected |
| | Mitigated |
| | Resolved |

## Root Cause
...

## Impact
Users affected, duration, data loss (if any).

## What Went Well
...

## What Went Poorly
...

## Action Items
| Action | Owner | Due | Status |
|---|---|---|---|
| | | | |
```

These four templates are saved as actual files in [`artifacts/templates/`](artifacts/templates/) — copy and fill in rather than starting from a blank page.

---

## 7. Exercises

1. **Create a PRD.** Use the PRD template to write a PRD for a small feature in one of your projects. Include at least 3 testable acceptance criteria.

2. **Design an artifact index.** For an existing `artifacts/` (or equivalent) folder in a real project, create a `README.md` index table with status/date/owner columns.

3. **Versioning exercise.** Take a document that's been edited many times with no version history (or imagine one). Retrofit it with a `## Changelog` section reconstructing the major changes from git history (`git log --follow`).

4. **Write a runbook.** Pick a manual operational procedure you do (deploy, rotate a credential, restart a service) and document it using the runbook template. Have Claude attempt to follow it literally — does it reveal missing steps?

5. **Blameless postmortem practice.** Write a postmortem for a *hypothetical* incident using the template, focusing on making "What Went Poorly" about systems/processes rather than individuals.

---

[← Caching Masterclass](CACHING_MASTERCLASS.md) · [Index](README.md) · [Next: Connectors Masterclass →](CONNECTORS_MASTERCLASS.md)
