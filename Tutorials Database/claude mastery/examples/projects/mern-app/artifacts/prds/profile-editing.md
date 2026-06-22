# PRD: Profile Editing

*Produced following `.claude/agents/product-manager.md`'s template.*

## Problem statement

Users have no way to update their display name or bio after account
creation. Support requests show users want to fix typos in their name and
keep their bio current.

## Goals

- Users can edit their `name` and `bio` from the app.
- Changes are validated and persisted, with clear feedback on success or
  failure.

## Non-goals

- Editing `email` (requires verification flow — separate PRD).
- Avatar/photo upload.
- Edit history / audit log.

## User stories & acceptance criteria

**As a user, I want to edit my name and bio, so that my profile stays
accurate.**

- Given I open the profile editor, when the page loads, then I see my
  current `name` and `bio` pre-filled.
- Given I change `name` and/or `bio` and click Save, when the request
  succeeds, then I see a "Saved." confirmation and the form reflects the
  saved values.
- Given I submit an empty `name`, when I click Save, then the request is
  rejected (client-side `required` + server-side zod validation) and I see
  an error message.
- Given I submit a `bio` longer than 500 characters, when I click Save,
  then the request is rejected with a clear error.
- Given the save request fails (network or server error), when this
  happens, then I see an error message and my edits are not lost.

## Scope

In scope: `PATCH /api/users/:id`, `ProfileEditForm` component, validation,
tests, API docs.

Out of scope: anything in Non-goals above.

## Open questions

- Should `bio` support markdown? (Deferred — plain text for now.)
- Should there be a character counter for `bio`? (Nice-to-have, not
  blocking.)

## Metrics

- % of users who successfully save a profile edit (target: >95% of attempts
  succeed).
- Error rate on `PATCH /api/users/:id` (target: <1%, excluding validation
  errors).
