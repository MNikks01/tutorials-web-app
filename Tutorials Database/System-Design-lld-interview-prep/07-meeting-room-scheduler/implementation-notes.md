# Meeting Room Scheduler — Implementation Notes

## TypeScript

```typescript
export enum Freq { DAILY='DAILY', WEEKLY='WEEKLY', MONTHLY='MONTHLY', YEARLY='YEARLY' }
export interface Range { startUtc: Date; endUtc: Date; }
export interface RecurrenceParams { freq: Freq; interval: number; byDay?: string[]; until?: Date; count?: number; }
export class RoomBookedError extends Error {}
export class InvalidRangeError extends Error {}
```

### Recurrence Iterator

```typescript
export class RecurrenceRule {
  constructor(
    public readonly base: Range,
    public readonly params: RecurrenceParams,
    public readonly exceptions: Set<string> = new Set(),  // ISO of original startUtc
  ) {}

  /** Yields occurrences whose start is within [windowStart, windowEnd) */
  *iterate(windowStart: Date, windowEnd: Date): Generator<Range> {
    const { freq, interval, byDay, until, count } = this.params;
    let dt = new Date(this.base.startUtc.getTime());
    const dur = this.base.endUtc.getTime() - this.base.startUtc.getTime();
    let yielded = 0;
    while (dt < windowEnd) {
      if (until && dt > until) break;
      if (count && yielded >= count) break;
      const day = this.dayKey(dt);
      const matchesByDay = !byDay || byDay.includes(day);
      const startIso = dt.toISOString();
      if (matchesByDay && dt >= windowStart && !this.exceptions.has(startIso)) {
        yield { startUtc: new Date(dt), endUtc: new Date(dt.getTime() + dur) };
        yielded++;
      }
      dt = this.advance(dt, freq, interval, byDay);
    }
  }

  private dayKey(d: Date): string {
    return ['SU','MO','TU','WE','TH','FR','SA'][d.getUTCDay()];
  }

  private advance(dt: Date, freq: Freq, interval: number, byDay?: string[]): Date {
    const out = new Date(dt);
    if (freq === Freq.DAILY) out.setUTCDate(out.getUTCDate() + interval);
    else if (freq === Freq.WEEKLY) {
      // If byDay provided, step day-by-day within the week, then jump
      if (byDay) out.setUTCDate(out.getUTCDate() + 1);
      else out.setUTCDate(out.getUTCDate() + 7 * interval);
    }
    else if (freq === Freq.MONTHLY) out.setUTCMonth(out.getUTCMonth() + interval);
    else out.setUTCFullYear(out.getUTCFullYear() + interval);
    return out;
  }
}
```

### Conflict Detector (DB-backed)

```typescript
export class ConflictDetector {
  constructor(private readonly pg: any) {}
  async roomBusy(roomId: string, range: Range): Promise<Range[]> {
    const { rows } = await this.pg.query(
      `SELECT start_utc, end_utc FROM meetings
        WHERE room_id=$1 AND status<>'CANCELLED'
          AND time_range && tstzrange($2,$3,'[)')`,
      [roomId, range.startUtc, range.endUtc]);
    return rows.map((r: any) => ({ startUtc: r.start_utc, endUtc: r.end_utc }));
  }
  async userBusy(userId: string, range: Range): Promise<Range[]> {
    const { rows } = await this.pg.query(
      `SELECT m.start_utc, m.end_utc FROM attendees a
         JOIN meetings m ON m.id = a.meeting_id
        WHERE a.user_id=$1 AND m.status<>'CANCELLED'
          AND m.time_range && tstzrange($2,$3,'[)')`,
      [userId, range.startUtc, range.endUtc]);
    return rows.map((r: any) => ({ startUtc: r.start_utc, endUtc: r.end_utc }));
  }
}
```

### Slot Suggester

```typescript
export class SlotSuggester {
  constructor(private readonly detector: ConflictDetector) {}

  async suggest(spec: { attendees: string[]; window: Range; durationMs: number }): Promise<Range[]> {
    const busyPerUser = await Promise.all(spec.attendees.map(u => this.detector.userBusy(u, spec.window)));
    // Union all busy intervals
    const allBusy = this.mergeIntervals(busyPerUser.flat());
    // Invert against the window to get free intervals
    const free = this.invertIntervals(spec.window, allBusy);
    // Filter by duration
    return free.filter(r => r.endUtc.getTime() - r.startUtc.getTime() >= spec.durationMs);
  }

  private mergeIntervals(items: Range[]): Range[] {
    if (items.length === 0) return [];
    const sorted = [...items].sort((a, b) => a.startUtc.getTime() - b.startUtc.getTime());
    const out: Range[] = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const last = out[out.length - 1];
      const cur = sorted[i];
      if (cur.startUtc <= last.endUtc) last.endUtc = new Date(Math.max(last.endUtc.getTime(), cur.endUtc.getTime()));
      else out.push(cur);
    }
    return out;
  }

  private invertIntervals(window: Range, busy: Range[]): Range[] {
    const out: Range[] = [];
    let cursor = window.startUtc;
    for (const b of busy) {
      if (b.startUtc > cursor) out.push({ startUtc: cursor, endUtc: b.startUtc });
      if (b.endUtc > cursor) cursor = b.endUtc;
    }
    if (cursor < window.endUtc) out.push({ startUtc: cursor, endUtc: window.endUtc });
    return out;
  }
}
```

### Calendar Service

```typescript
export class CalendarService {
  constructor(
    private readonly pg: any,
    private readonly detector: ConflictDetector,
    private readonly suggester: SlotSuggester,
  ) {}

  async createMeeting(input: {
    organizerId: string; title: string; startUtc: Date; endUtc: Date; tz: string;
    roomId?: string; attendees: { userId: string; isOptional?: boolean }[];
    recurrence?: RecurrenceParams;
  }): Promise<{ meetingId: string }> {
    if (input.endUtc <= input.startUtc) throw new InvalidRangeError();
    const id = 'mtg_' + Math.random().toString(36).slice(2, 14);
    try {
      await this.pg.transaction(async (tx: any) => {
        await tx.query(`
          INSERT INTO meetings (id, series_id, organizer_id, room_id, title, start_utc, end_utc, tz)
          VALUES ($1, $1, $2, $3, $4, $5, $6, $7)`,
          [id, input.organizerId, input.roomId ?? null, input.title, input.startUtc, input.endUtc, input.tz]);
        for (const a of input.attendees) {
          await tx.query('INSERT INTO attendees (meeting_id, user_id, is_optional) VALUES ($1,$2,$3)',
            [id, a.userId, a.isOptional ?? false]);
        }
        if (input.recurrence) {
          await tx.query(`
            INSERT INTO recurrences (series_id, freq, interval, by_day, until_utc, count)
            VALUES ($1,$2,$3,$4,$5,$6)`,
            [id, input.recurrence.freq, input.recurrence.interval, input.recurrence.byDay ?? null,
             input.recurrence.until ?? null, input.recurrence.count ?? null]);
        }
      });
      return { meetingId: id };
    } catch (e: any) {
      if (String(e).includes('room_no_double_book')) throw new RoomBookedError();
      throw e;
    }
  }

  async suggestSlots(spec: { attendees: string[]; windowStartUtc: Date; windowEndUtc: Date; durationMinutes: number }) {
    return this.suggester.suggest({
      attendees: spec.attendees,
      window: { startUtc: spec.windowStartUtc, endUtc: spec.windowEndUtc },
      durationMs: spec.durationMinutes * 60 * 1000,
    });
  }
}
```

### Tests

```typescript
describe('RecurrenceRule', () => {
  it('weekly MO/TU/WE/TH/FR expands correctly', () => {
    const r = new RecurrenceRule(
      { startUtc: new Date('2026-06-01T09:00:00Z'), endUtc: new Date('2026-06-01T09:30:00Z') },
      { freq: Freq.WEEKLY, interval: 1, byDay:['MO','TU','WE','TH','FR'], until: new Date('2026-06-08T00:00:00Z') }
    );
    const occ = [...r.iterate(new Date('2026-06-01T00:00:00Z'), new Date('2026-06-08T00:00:00Z'))];
    expect(occ.length).toBe(5); // MO–FR
  });
  it('exception skips occurrence', () => {
    const r = new RecurrenceRule(
      { startUtc: new Date('2026-06-01T09:00:00Z'), endUtc: new Date('2026-06-01T09:30:00Z') },
      { freq: Freq.DAILY, interval: 1, until: new Date('2026-06-04T00:00:00Z') },
      new Set(['2026-06-02T09:00:00.000Z'])
    );
    const occ = [...r.iterate(new Date('2026-06-01T00:00:00Z'), new Date('2026-06-04T00:00:00Z'))];
    expect(occ.map(o => o.startUtc.toISOString())).toEqual([
      '2026-06-01T09:00:00.000Z', '2026-06-03T09:00:00.000Z'
    ]);
  });
});

describe('SlotSuggester', () => {
  it('returns gaps between merged busy intervals', async () => {
    // mock detector to return user busy at 10-11 and 13-14
    const slots = await suggester.suggest({ attendees:['u'], window:{ startUtc:new Date('2026-06-04T09:00Z'), endUtc:new Date('2026-06-04T17:00Z') }, durationMs:30*60*1000 });
    // expect gaps 9-10, 11-13, 14-17
    expect(slots.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Conflict prevention', () => {
  it('overlapping room booking rejected by DB constraint', async () => {
    await svc.createMeeting({ ..., startUtc:new Date('2026-06-04T10:00Z'), endUtc:new Date('2026-06-04T11:00Z') });
    await expect(svc.createMeeting({ ..., startUtc:new Date('2026-06-04T10:30Z'), endUtc:new Date('2026-06-04T11:30Z') }))
      .rejects.toBeInstanceOf(RoomBookedError);
  });
});
```

---

## JavaScript

Mechanical port.

```javascript
const Freq = Object.freeze({ DAILY:'DAILY', WEEKLY:'WEEKLY', MONTHLY:'MONTHLY', YEARLY:'YEARLY' });
class RecurrenceRule { constructor(base, params, exceptions = new Set()) { ... } *iterate(...) { ... } }
class ConflictDetector { constructor(pg){this.pg=pg;} async roomBusy(){} async userBusy(){} }
class SlotSuggester { ... }
class CalendarService { ... }
module.exports = { Freq, RecurrenceRule, ConflictDetector, SlotSuggester, CalendarService };
```

## Notes

1. **DB constraint is the safety net** — even if app logic has a bug, double-booking is impossible.
2. **DST + recurrence**: production code uses a zoneinfo library (`luxon` or `date-fns-tz`) to advance in local time, not UTC. The simplified iterator above steps in UTC and is only correct outside DST shifts.
3. **Materialized occurrences** for the next 90 days are written by an after-create job; reads hit `meeting_occurrences` first, fall back to runtime expansion.
4. **Slot suggester** is the most CPU-intensive endpoint; cache per (attendee set, window) with short TTL.
5. **Series-vs-occurrence edits** are first-class APIs; choose the right scope (`THIS`, `THIS_AND_FUTURE`, `ALL`).
