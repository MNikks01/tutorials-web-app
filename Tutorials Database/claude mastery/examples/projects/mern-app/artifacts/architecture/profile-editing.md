# Architecture Note: Profile Editing

*Produced following `.claude/agents/architect.md`'s template.*

## Component diagram

```mermaid
flowchart LR
    A[ProfileEditForm.tsx] -- PATCH /api/users/:id --> B[usersRouter]
    B -- validates --> C[userProfileUpdateSchema (zod)]
    B -- findByIdAndUpdate --> D[UserModel (db.ts)]
    D -- updated User --> B
    B -- 200 + user --> A
```

## Data model

`User` and `UserProfileUpdate` are defined once in `shared/types/user.ts`
and imported by both client and server (per root `CLAUDE.md`'s "Shared
types" convention):

```typescript
interface User { id: string; name: string; email: string; bio: string; }
interface UserProfileUpdate { name?: string; bio?: string; }
```

`UserProfileUpdate` is a strict subset of `User` — it deliberately excludes
`id` and `email`, so the API surface can never accept those fields, even if
a client sends them (the zod schema uses `.strict()` to reject unknown
keys).

## Alternatives considered

1. **PUT /api/users/:id (full replace)** — rejected. Requires the client to
   send the full `User` object including `email`, increasing the chance of
   accidentally overwriting fields the form doesn't show.
2. **Separate endpoints per field (`/name`, `/bio`)** — rejected as
   over-engineered for two fields; revisit if the editable surface grows
   much larger.
3. **PATCH with partial body + zod `.strict()`** — chosen. Minimal payload,
   server rejects unexpected fields, and the zod schema doubles as the
   TypeScript type via `z.infer`.

## Trade-offs / consequences

- Because `UserModel` is in-memory, concurrent edits from multiple "users"
  in this demo simply overwrite each other (last write wins) — acceptable
  for a scaffold, but a real implementation would need optimistic
  concurrency (e.g., a `version` field) once backed by MongoDB.
- `.strict()` on the zod schema means adding a new editable field requires
  updating the schema, `UserProfileUpdate`, `db.ts`, and
  `docs/API_REFERENCE.md` — slightly more ceremony, but prevents silent
  scope creep of the editable surface.
