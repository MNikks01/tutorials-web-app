# Recurrent Meeting Scheduler — Class Diagram

```mermaid
classDiagram
    class Series {
      -id; -templateMeeting; -rule: RRule
      -exdates: Set~ISO~
      -overrides: Map~ISO, OverrideOccurrence~
      -horizonUtc: Date
      +expand(window) Occurrence[]
      +addException(originalStartIso) void
      +addOverride(originalStartIso, override) void
      +splitFrom(occurrenceIso, newRule) Series
    }
    class RRule {
      -freq: Freq; -interval: int
      -byDay: string[]; -byMonthDay: int[]; -bySetPos: int[]
      -count: int?; -until: Date?
      -wkst: string
      +iterate(start, zone) Iterator~Date~
    }
    class IFreqStepper { <<interface>> +advance(date, interval) Date }
    class DailyStepper
    class WeeklyStepper
    class MonthlyStepper
    class YearlyStepper
    class ISpecification {
      <<interface>>
      +matches(date) bool
    }
    class ByDaySpec
    class ByMonthDaySpec
    class BySetPosSpec
    class OverrideOccurrence { -originalStartIso; -newStartUtc; -newEndUtc; -title? }
    class Occurrence { -seriesId; -sequence; -startUtc; -endUtc; -isOverride; -override? }
    class WindowExpander { +expand(series, from, to) Occurrence[] }

    Series "1" -- "1" RRule
    RRule --> IFreqStepper
    RRule --> ISpecification
    IFreqStepper <|.. DailyStepper
    IFreqStepper <|.. WeeklyStepper
    IFreqStepper <|.. MonthlyStepper
    IFreqStepper <|.. YearlyStepper
    ISpecification <|.. ByDaySpec
    ISpecification <|.. ByMonthDaySpec
    ISpecification <|.. BySetPosSpec
    Series "1" o-- "*" OverrideOccurrence
    WindowExpander ..> Series
```

## Explanation

- **`RRule`** is a parsed value object holding the rule fields. Iteration is delegated to:
  - **`IFreqStepper`** for the time advance step (daily/weekly/monthly/yearly).
  - **`ISpecification`** filters for BYDAY, BYMONTHDAY, BYSETPOS.
- **`Series`** combines the rule with EXDATEs and overrides. `expand(window)` emits the visible occurrences.
- **`Occurrence`** is the runtime instance — flagged `isOverride` if it's a modified version of an original occurrence.
- **`WindowExpander`** orchestrates expansion across many series for a calendar view.

The Strategy + Specification combination makes the RRule engine extensible: add a new clause (e.g., `BYHOUR`) without touching the stepper.
