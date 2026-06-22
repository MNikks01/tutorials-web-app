# Google Drive — API

## POST /items
Body: `{ name, kind:'FILE'|'FOLDER', parentId, content? }`.

## PATCH /items/:id
Rename, move, change ownership.

## GET /items/:id (with permission check)

## POST /items/:id/share
Body: `{ principal:'user@email', role:'EDITOR' }`.

## POST /items/:id/links
Body: `{ role, expiresAt }` → `{ token, url }`.

## DELETE /items/:id (trash)
## POST /items/:id/restore
## POST /trash/purge (admin)

## GET /search?q=
Full-text + metadata search via ES.
