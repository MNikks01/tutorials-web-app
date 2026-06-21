# Prompt: Refactor

Refactor = change structure, NOT behavior.

## Preconditions

- There are tests covering current behavior. If not, **write characterization tests first**.
- Clear motivation: duplication, unclear abstraction, perf, or upcoming feature needs it.
  No speculative refactors without a reason.

## Rules

- Behavior-preserving: same inputs → same outputs/side effects. Tests stay green throughout.
- Small steps, each independently green and committable. Don't mix refactor + feature/bugfix
  in one PR.
- Keep public APIs stable, or version + provide a migration path; update `api-contracts.md`.

## Good moves

- Extract function/component when a block has one clear job + a name.
- Replace conditionals with discriminated unions + exhaustive switch.
- DRY genuine duplication (rule of three); don't over-abstract one-offs.
- Push business logic out of components into `lib`/server actions.
- Tighten types; remove `any`/casts; delete dead code.

## Verify

Full suite green, coverage steady, lint/type/build clean, no behavior diff in manual smoke.

## Record

Note structural changes in `memory/changelog.md`; update `project/*` if structure/contracts
moved.
