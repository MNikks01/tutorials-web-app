# Music — API

## GET /search?q=
Tracks/albums/artists.

## POST /play
Body: `{ trackId, deviceId }` → streamUrl + license.

## POST /queue/add
Body: `{ trackId, position? }`.

## POST /playlists
Body: `{ name, collaborative }`.

## POST /radio
Body: `{ seed }` → first track + token.

## GET /lyrics/:trackId
