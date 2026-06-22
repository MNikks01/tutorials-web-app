# Netflix — API

## GET /titles?q=&genre=&region=
Catalog list.

## GET /titles/:id
Title detail + episodes.

## POST /playback/start
Body: `{ episodeId, profileId, deviceId }` → manifest + license token.

## POST /drm/license
DRM challenge.

## PUT /progress
Body: `{ profileId, episodeId, positionSec }`.

## GET /home?profileId=
Recs / continue watching rows.

## Validation
- Subscription active.
- Region matches rights.
- Maturity rating ≤ profile.
