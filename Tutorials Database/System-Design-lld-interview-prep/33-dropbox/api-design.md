# Dropbox — API

## POST /upload/check
Body: `{ hashes: [...] }` → `{ missing: [...] }`.

## PUT /blocks/:hash
Binary body. Server verifies hash.

## POST /files
Body: `{ path, blockHashes, size, baseVersionId? }` → new version.

## GET /files/:path
Returns metadata + manifest of block hashes; client fetches blocks.

## GET /blocks/:hash
Binary.

## GET /delta?cursor=X
Returns batch of events + new cursor.

## POST /share { fileId, mode, expiresAt }
Returns share token.

## DELETE /files/:path
Soft-delete (recoverable).
