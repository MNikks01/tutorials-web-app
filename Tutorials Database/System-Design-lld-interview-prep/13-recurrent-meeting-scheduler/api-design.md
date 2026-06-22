# Recurrent Meeting Scheduler — API Design

Delta over base meeting scheduler. Most series operations are nested under existing `/meetings` endpoints; this file documents recurrence-specific surfaces.

## POST /series

Create a series from a template + RRULE.

```json
{
  "title": "Standup",
  "startUtc": "2026-06-04T03:30:00Z",
  "endUtc":   "2026-06-04T03:45:00Z",
  "tz": "Asia/Kolkata",
  "rrule": {
    "freq": "WEEKLY",
    "interval": 1,
    "byDay": ["MO","TU","WE","TH","FR"],
    "until": "2026-12-31T23:59:59Z"
  }
}
```

**Response 201**: `{ "seriesId": "ser_..." }`

## GET /series/:id/expand?from=ISO&to=ISO

Return concrete occurrences in window.

```json
{
  "seriesId":"ser_...",
  "occurrences":[
    { "sequence": 0, "startUtc":"2026-06-04T03:30:00Z", "endUtc":"...", "isOverride": false }
  ]
}
```

Cached 60s.

## DELETE /series/:id/occurrences/:originalStartUtc

Add EXDATE.

**Response 204**.

## PATCH /series/:id/occurrences/:originalStartUtc

Add RECURRENCE-ID override.

```json
{ "startUtc": "2026-06-04T04:00:00Z", "endUtc": "2026-06-04T04:30:00Z", "title": "Move to 9:30 AM" }
```

## PATCH /series/:id/from/:occurrenceUtc

"This and future" split.

```json
{ "rrule": { "freq":"WEEKLY","interval":1,"byDay":["MO","WE","FR"] } }
```

Returns the new series id.

## DELETE /series/:id

Cancel all future occurrences.

## Validation

- `until - start ≤ 5 years` (horizon cap).
- `count ≤ 10000`.
- `byDay` ⊂ {SU, MO, TU, WE, TH, FR, SA}; `byMonthDay` ∈ [-31, 31] \ {0}.

## Errors

| Code | HTTP |
|---|---|
| `INVALID_RRULE` | 400 |
| `OCCURRENCE_NOT_IN_SERIES` | 404 |
| `HORIZON_EXCEEDED` | 422 |
