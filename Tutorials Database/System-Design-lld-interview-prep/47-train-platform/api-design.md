# Train — API

## GET /search?from=&to=&date=&class=

## POST /bookings
Body: `{ trainNo, date, classCode, passengers[], from, to }`.

## DELETE /bookings/:pnr
Cancellation; promotion runs.

## GET /pnr/:pnr
Status + position.

## POST /tatkal/queue
Pre-queue token for tatkal opening.
