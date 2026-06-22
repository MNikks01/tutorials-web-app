# Artifacts

Templates and worked examples for the durable-document types described in
[ARTIFACTS_MASTERCLASS.md](../ARTIFACTS_MASTERCLASS.md) §4 and §6.

## Templates

Copy one of these and fill it in rather than starting from a blank page:

| Template | For |
|---|---|
| [templates/prd.template.md](templates/prd.template.md) | Product requirements docs |
| [templates/architecture-doc.template.md](templates/architecture-doc.template.md) | Architecture / design docs |
| [templates/runbook.template.md](templates/runbook.template.md) | Operational runbooks |
| [templates/postmortem.template.md](templates/postmortem.template.md) | Blameless incident postmortems |

## Worked examples

This repo's own worked examples of filled-in artifacts live with the
project they belong to, per ARTIFACTS_MASTERCLASS.md §4's
`prds/`/`architecture/` layout:

| Artifact | Status | Date | Owner |
|---|---|---|---|
| [Profile Editing PRD](../examples/projects/mern-app/artifacts/prds/profile-editing.md) | done | 2026-06-10 | mern-app example |
| [Profile Editing Architecture](../examples/projects/mern-app/artifacts/architecture/profile-editing.md) | done | 2026-06-10 | mern-app example |

Both were produced following the `prd.template.md` /
`architecture-doc.template.md` structure and the
[`.claude/agents/product-manager.md`](../.claude/agents/product-manager.md)
/ [`.claude/agents/architect.md`](../.claude/agents/architect.md) agent
specs — read them as a reference for "what does a filled-in template
actually look like."

## Adding your own

For a new project, create `prds/`, `architecture/`, `roadmaps/`, `specs/`,
`runbooks/`, and/or `postmortems/` subdirectories as needed (don't
pre-create empty ones), each with its own `README.md` index table as shown
above. See ARTIFACTS_MASTERCLASS.md §4–5 for naming, versioning, and
"exemplar" tagging conventions.
