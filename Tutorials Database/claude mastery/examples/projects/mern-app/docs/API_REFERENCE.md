# API Reference

Per `CLAUDE.md`'s convention, every endpoint is documented here.

## GET /api/users

Returns all users.

**Response 200**

```json
{ "users": [{ "id": "1", "name": "Ada Lovelace", "email": "ada@example.com", "bio": "..." }] }
```

## GET /api/users/:id

Returns a single user.

**Response 200**

```json
{ "user": { "id": "1", "name": "Ada Lovelace", "email": "ada@example.com", "bio": "..." } }
```

**Response 404**

```json
{ "error": "User not found" }
```

## PATCH /api/users/:id

Updates `name` and/or `bio` for a user. Validated with the
`userProfileUpdateSchema` zod schema in `server/src/routes/users.ts`.

**Request body** (at least one field required, no extra fields allowed)

```json
{ "name": "Ada K. Lovelace", "bio": "Updated bio" }
```

**Response 200**

```json
{ "user": { "id": "1", "name": "Ada K. Lovelace", "email": "ada@example.com", "bio": "Updated bio" } }
```

**Response 400** — validation failure (empty body, unknown fields, or
fields out of range)

```json
{ "error": { "formErrors": [...], "fieldErrors": { ... } } }
```

**Response 404**

```json
{ "error": "User not found" }
```

## GET /health

Liveness check.

**Response 200**

```json
{ "status": "ok" }
```
