# Recurrent Meeting Scheduler — Sequence Diagrams

## 1. Expand Series

```mermaid
sequenceDiagram
    participant API
    participant Series
    participant Rule as RRule
    participant Step as Stepper
    participant Spec as ByDay/ByMonthDay/BySetPos

    API->>Series: expand(from, to)
    Series->>Rule: iterate(start, zone)
    loop until > to or COUNT exceeded or UNTIL passed
        Rule->>Step: advance(current)
        Step-->>Rule: next candidate
        Rule->>Spec: matches(candidate)?
        alt match and not in EXDATE
            Rule-->>Series: emit
            Series->>Series: replace with override if present
        end
    end
    Series-->>API: occurrences[]
```

## 2. Edit "This and Future"

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB

    User->>API: PATCH /series/{id}/from/{occurrenceIso} { newRule }
    API->>DB: BEGIN
    API->>DB: UPDATE series SET until = occurrenceIso - 1 instance WHERE id=$1
    API->>DB: INSERT new_series with newRule starting at occurrenceIso
    API->>DB: COMMIT
    API-->>User: 200 newSeriesId
```

## 3. Add EXDATE (skip an occurrence)

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB
    User->>API: DELETE /series/{id}/occurrences/{originalStartIso}
    API->>DB: INSERT INTO exdates (series_id, original_start_iso)
    API-->>User: 204
```

## 4. Add RECURRENCE-ID Override

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB
    User->>API: PATCH /series/{id}/occurrences/{originalStartIso} { newStart, newEnd }
    API->>DB: INSERT INTO overrides (series_id, original_start_iso, new_start, new_end)
    API-->>User: 200
```

## 5. DST Awareness

```mermaid
sequenceDiagram
    participant Rule
    participant Z as ZoneEngine
    Rule->>Z: advance("2026-03-08T09:00:00 America/New_York", DAILY, +1)
    Note over Z: 2026-03-08 spring-forward (US)
    Z-->>Rule: "2026-03-09T09:00:00 America/New_York" (still 9 AM local)
    Rule->>Z: toUtc
    Z-->>Rule: "2026-03-09T13:00:00Z"   (1h closer to UTC because DST)
```

Advancing in local time keeps wall-clock semantics; converting to UTC at emission preserves storage discipline.
