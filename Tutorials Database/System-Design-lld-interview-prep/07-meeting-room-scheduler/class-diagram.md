# Meeting Room Scheduler — Class Diagram

```mermaid
classDiagram
    class User { -id; -email; -timezone; -workingHours }
    class Building { -id; -name; -timezone; -rooms[] }
    class Room {
      -id; -buildingId; -name; -capacity; -equipment[]; -bookable
    }
    class Meeting {
      -id; -title; -description; -organizerId; -startUtc; -endUtc; -tz
      -roomId?; -attendees[]; -recurrence?; -status; -seriesId?
    }
    class Attendee { -meetingId; -userId; -rsvp; -isOptional }
    class RecurrenceRule {
      -freq; -interval; -until; -byDay; -byMonthDay; -count; -exceptions[]
      +iterate(window) Iterator~Occurrence~
    }
    class MeetingException { -seriesId; -originalStartUtc; -override? }
    class IConflictDetector { <<interface>> +findConflicts(roomId, range) Meeting[] }
    class IntervalTreeConflictDetector
    class ISlotSuggester { <<interface>> +suggest(spec) Slot[] }
    class FreeBusyAggregator
    class CalendarService {
      +createMeeting(...) Meeting
      +updateMeeting(...) Meeting
      +deleteOccurrence(seriesId, originalStartUtc) void
      +rsvp(meetingId, userId, status) void
      +suggestSlots(spec) Slot[]
    }
    class IAvailabilityRepo {
      <<interface>>
      +busyIntervalsForUser(userId, window) Range[]
      +busyIntervalsForRoom(roomId, window) Range[]
    }

    Building "1" o-- "*" Room
    Meeting "1" o-- "*" Attendee
    Attendee --> User
    Meeting "0..1" -- "0..1" RecurrenceRule
    Meeting --> Room
    RecurrenceRule "1" o-- "*" MeetingException
    CalendarService --> IConflictDetector
    CalendarService --> ISlotSuggester
    CalendarService --> IAvailabilityRepo
    IConflictDetector <|.. IntervalTreeConflictDetector
    ISlotSuggester <|.. FreeBusyAggregator
```

## Explanation

- **Meeting** is the central entity. A non-recurring meeting has `recurrence=null`. A series has `recurrence` set and `seriesId == id` for the first occurrence; **MeetingException** rows hold overrides for individual occurrences.
- **Attendee** is the many-to-many between meetings and users, plus RSVP state.
- **RecurrenceRule** is an iterator: given a window, it yields `(startUtc, endUtc)` occurrences applying any exceptions.
- **ConflictDetector** queries the availability repository and reports overlaps. The default implementation builds an interval tree for the requested room/window.
- **SlotSuggester** intersects free intervals across attendees and rooms.
- **IAvailabilityRepo** abstracts the storage (Postgres + Redis cache).

### Relationships

- Composition: `Meeting *-- Attendee`. Attendees die with the meeting.
- Aggregation: `Meeting o-- Room`. Rooms outlive meetings.
- Optional: `Meeting 0..1 -- 0..1 RecurrenceRule`.
- Dependency: `CalendarService ..> ConflictDetector`.

### Why this shape

The series-plus-exceptions model matches user mental models ("edit this only" vs "edit the whole series") and matches RFC 5545. Persisting full occurrence lists upfront fights the "infinite series" case (e.g., "every weekday forever"). Lazy expansion + materialized 90-day cache is the right balance.
