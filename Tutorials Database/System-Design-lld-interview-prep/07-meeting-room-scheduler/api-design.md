# Meeting Room Scheduler — API Design

Base URL: `https://api.calendar.example.com/v1`
Auth: Bearer JWT (OAuth-issued).
Mutations require `Idempotency-Key`.

All times are ISO-8601 UTC; client supplies time zone in `tz` field where wall-clock recurrence semantics matter.

---

## POST /meetings

Create a meeting (single or series).

**Request**
```json
{
  "title":"Team Standup",
  "description":"Daily catch-up",
  "startUtc":"2026-06-04T09:30:00Z",
  "endUtc":"2026-06-04T09:45:00Z",
  "tz":"Asia/Kolkata",
  "roomId":"rm_blr_aurora",
  "attendees":[
    { "userId":"u_alice", "isOptional":false },
    { "userId":"u_bob","isOptional":false }
  ],
  "recurrence": {
    "freq":"WEEKLY",
    "interval":1,
    "byDay":["MO","TU","WE","TH","FR"],
    "until":"2026-12-31T23:59:59Z"
  }
}
```

**Response 201**
```json
{ "meetingId":"mtg_...", "seriesId":"mtg_..." }
```

**Errors**
| Code | HTTP |
|---|---|
| `ROOM_BOOKED` | 409 (with `alternates: []`) |
| `INVALID_TIME_RANGE` | 400 (end <= start) |
| `ATTENDEE_CONFLICT_WARNING` | 200 (only warning if force=true) |

---

## GET /meetings/:id

Returns meeting metadata; for a series, returns the **template** + recurrence + exceptions.

```json
{
  "id":"mtg_...",
  "title":"Team Standup",
  "startUtc":"...",
  "endUtc":"...",
  "tz":"Asia/Kolkata",
  "room": { "id":"rm_...", "name":"Aurora", "capacity":10 },
  "organizer": { "userId":"u_org" },
  "attendees":[{ "userId":"u_alice","rsvp":"ACCEPTED" }],
  "recurrence": { "freq":"WEEKLY","interval":1,"byDay":["MO","TU","WE","TH","FR"],"until":"..." },
  "exceptions": []
}
```

---

## PATCH /meetings/:id

Edit fields. Body specifies which subset to update.

```json
{ "title":"Daily Standup", "endUtc":"2026-06-04T10:00:00Z" }
```

**Query parameter:** `scope=THIS|THIS_AND_FUTURE|ALL`.

---

## PATCH /meetings/:seriesId/occurrences/:originalStartUtc

Edit a single occurrence in a series; creates exception row.

```json
{ "startUtc":"2026-06-04T09:35:00Z", "endUtc":"2026-06-04T09:50:00Z" }
```

---

## DELETE /meetings/:id?scope=THIS|THIS_AND_FUTURE|ALL

Soft-cancel.

---

## POST /meetings/:id/rsvp

```json
{ "status":"ACCEPTED" }
```

---

## POST /slots/suggest

Find common free slots.

**Request**
```json
{
  "attendees":["u_alice","u_bob"],
  "durationMinutes":30,
  "windowStartUtc":"2026-06-04T03:00:00Z",
  "windowEndUtc":"2026-06-05T13:00:00Z",
  "roomCategory":{ "minCapacity":4, "equipment":["TV"], "buildingId":"bld_blr" }
}
```

**Response 200**
```json
{
  "slots":[
    { "startUtc":"2026-06-04T05:00:00Z","endUtc":"2026-06-04T05:30:00Z","roomCandidates":["rm_a","rm_b"] }
  ]
}
```

---

## GET /calendar?userId=...&from=...&to=...

Expanded occurrences.

```json
{
  "occurrences":[
    { "meetingId":"mtg_...","seriesId":"mtg_...","title":"Standup","startUtc":"2026-06-04T09:30Z","endUtc":"...","roomId":"rm_..." }
  ]
}
```

Cached 60s.

---

## GET /rooms?buildingId=...&minCapacity=4&equipment=TV

```json
[
  { "id":"rm_...","name":"Aurora","capacity":10,"equipment":["TV","videoBridge"] }
]
```

---

## Validation

- `endUtc > startUtc`.
- Duration ≤ 24 h.
- Up to 500 attendees.
- Recurrence `until` ≤ 2 years from start (cap on series length).

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /meetings` | 10 rps per user |
| `POST /slots/suggest` | 2 rps per user (heavy) |
| `GET /calendar` | 30 rps per user |
