# Meeting Room Scheduler — Sequence Diagrams

## 1. Create Meeting

```mermaid
sequenceDiagram
    actor Org as Organizer
    participant API as CalendarService
    participant Det as ConflictDetector
    participant DB
    participant Bus as EventBus

    Org->>API: POST /meetings {title, startUtc, endUtc, roomId, attendees, recurrence?}
    API->>Det: roomConflicts(roomId, range)
    Det->>DB: SELECT meetings WHERE room_id=$ AND tstzrange(start_utc,end_utc) && tstzrange($start,$end) AND status<>'CANCELLED'
    DB-->>Det: []
    Det-->>API: no conflict
    API->>Det: attendeeConflicts(attendees, range)
    Det-->>API: warnings (if any)
    API->>DB: INSERT meeting; relies on EXCLUDE constraint as ultimate safety
    DB-->>API: ok (or unique violation → 409)
    API->>DB: INSERT attendees
    API->>Bus: publish MeetingCreated
    API-->>Org: 201 meeting
```

## 2. Suggest Slots

```mermaid
sequenceDiagram
    actor User
    participant API as CalendarService
    participant Sug as SlotSuggester
    participant Repo as AvailabilityRepo
    participant Cache as Redis

    User->>API: POST /slots/suggest {attendees, duration, window, roomCategory}
    API->>Sug: suggest(spec)
    par
        Sug->>Repo: busy(user1)
    and
        Sug->>Repo: busy(user2)
    and
        Sug->>Repo: busyRooms(category)
    end
    Repo->>Cache: cached intervals
    Cache-->>Repo: hits
    Repo-->>Sug: busy intervals
    Sug->>Sug: subtract from working hours; intersect across attendees; filter by duration; rank
    Sug-->>API: candidate slots[]
    API-->>User: slots[]
```

## 3. Edit Single Occurrence

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB

    User->>API: PATCH /meetings/{seriesId}/occurrences/{originalStartUtc} {newStartUtc, newEndUtc}
    API->>DB: INSERT meeting_exceptions (seriesId, originalStartUtc, override_meeting_id)
    API->>DB: INSERT new "shadow" meeting referencing the seriesId
    API->>DB: relies on EXCLUDE constraint
    API-->>User: 200
```

The series remains unchanged; this occurrence is an exception. Subsequent expansions skip the original time and surface the override.

## 4. Conflict on Insert

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB

    User->>API: POST /meetings (roomA, 10:00-11:00)
    API->>DB: INSERT (status='SCHEDULED', range=[10:00,11:00))
    DB-->>API: ERROR conflicting key value violates exclusion constraint
    API-->>User: 409 ROOM_BOOKED with alternates
```

EXCLUDE constraint is the last line of defense — even if the application check missed a race, the DB enforces.

## 5. RSVP

```mermaid
sequenceDiagram
    actor Attendee
    participant API
    participant DB
    participant Bus

    Attendee->>API: POST /meetings/{id}/rsvp {status: 'ACCEPTED'}
    API->>DB: UPDATE attendees SET rsvp='ACCEPTED' WHERE meeting_id=$ AND user_id=$
    API->>Bus: publish RsvpUpdated
    API-->>Attendee: 200
```

## 6. Recurrence Expansion (Read Path)

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB
    participant Cache

    User->>API: GET /calendar?from=...&to=...
    API->>Cache: occurrences:{userId}:{week}
    alt hit
        Cache-->>API: occurrences
    else miss
        API->>DB: SELECT meetings + recurrence + exceptions WHERE attendee includes user
        DB-->>API: rows
        loop for each recurring meeting
            API->>API: rule.iterate(window) - exceptions
        end
        API->>Cache: SET occurrences (TTL 60s)
    end
    API-->>User: full week view
```
