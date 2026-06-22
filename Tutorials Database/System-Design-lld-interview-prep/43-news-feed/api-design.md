# News Feed — API

## POST /posts
```json
{ "content":"...","mediaUrl":"...","visibility":"PUBLIC" }
```

## GET /feed?cursor=&limit=20
Returns ranked posts + nextCursor.

## POST /follow
Body: `{ followeeId }`.

## DELETE /follow/:id

## GET /users/:id/posts
Author timeline.
