# YouTube — API

## POST /uploads
Body: `{ title, description, sizeBytes }`. Returns upload session + signed PUT URLs.

## POST /uploads/:id/complete

## GET /videos/:id
Returns metadata + manifest URL.

## GET /videos/:id/manifest.m3u8
Redirect to CDN.

## POST /videos/:id/view
Idempotent (sessionId + first 30s threshold).

## POST /videos/:id/comments
## POST /videos/:id/likes

## GET /feed
Recommendations.

## Validation
- Title 1–100 chars.
- MIME video/*.
