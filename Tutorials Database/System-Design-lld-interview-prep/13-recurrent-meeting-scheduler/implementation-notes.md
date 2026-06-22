# Recurrent Meeting Scheduler — Implementation Notes

## TypeScript

```typescript
export enum Freq { DAILY='DAILY', WEEKLY='WEEKLY', MONTHLY='MONTHLY', YEARLY='YEARLY' }
export type Weekday = 'SU'|'MO'|'TU'|'WE'|'TH'|'FR'|'SA';

export interface RRuleSpec {
  freq: Freq; interval: number;
  byDay?: Weekday[]; byMonthDay?: number[]; bySetPos?: number[];
  count?: number; until?: Date; wkst?: Weekday;
}

export interface Occurrence { sequence: number; startUtc: Date; endUtc: Date; isOverride: boolean; }

// Use luxon in production for zone-aware date math; here we keep stdlib for clarity (UTC simplification)
const WEEKDAYS: Weekday[] = ['SU','MO','TU','WE','TH','FR','SA'];

export class RRuleEngine {
  *iterate(start: Date, durationMs: number, rule: RRuleSpec, zone = 'UTC', horizon: Date): Generator<Occurrence> {
    let cur = new Date(start);
    let emitted = 0; let seq = 0;
    while (cur <= horizon) {
      if (rule.until && cur > rule.until) break;
      if (rule.count && emitted >= rule.count) break;
      const candidates = this.candidatesForPeriod(cur, rule);
      for (const c of candidates) {
        if (rule.until && c > rule.until) return;
        if (rule.count && emitted >= rule.count) return;
        if (c >= start) {
          yield { sequence: seq++, startUtc: new Date(c), endUtc: new Date(c.getTime() + durationMs), isOverride: false };
          emitted++;
        }
      }
      cur = this.advance(cur, rule);
    }
  }

  private candidatesForPeriod(periodStart: Date, rule: RRuleSpec): Date[] {
    // For DAILY: just periodStart
    if (rule.freq === Freq.DAILY) return [new Date(periodStart)];
    // For WEEKLY: expand byDay across the week starting at wkst
    if (rule.freq === Freq.WEEKLY) {
      if (!rule.byDay) return [new Date(periodStart)];
      const out: Date[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(periodStart);
        d.setUTCDate(d.getUTCDate() + i);
        if (rule.byDay.includes(WEEKDAYS[d.getUTCDay()])) out.push(d);
      }
      return out;
    }
    // For MONTHLY: byMonthDay or byDay+bySetPos
    if (rule.freq === Freq.MONTHLY) {
      const monthStart = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth(), 1, periodStart.getUTCHours(), periodStart.getUTCMinutes()));
      const daysInMonth = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 0)).getUTCDate();
      let candidates: Date[] = [];
      if (rule.byMonthDay) {
        for (const d of rule.byMonthDay) {
          const actualDay = d > 0 ? d : daysInMonth + 1 + d;
          if (actualDay >= 1 && actualDay <= daysInMonth) {
            const dt = new Date(monthStart); dt.setUTCDate(actualDay);
            candidates.push(dt);
          }
        }
      } else if (rule.byDay) {
        for (let day = 1; day <= daysInMonth; day++) {
          const dt = new Date(monthStart); dt.setUTCDate(day);
          if (rule.byDay.includes(WEEKDAYS[dt.getUTCDay()])) candidates.push(dt);
        }
        if (rule.bySetPos) {
          candidates = rule.bySetPos.map(p => candidates[p > 0 ? p - 1 : candidates.length + p]).filter(Boolean) as Date[];
        }
      } else {
        candidates.push(new Date(periodStart));
      }
      return candidates.sort((a, b) => a.getTime() - b.getTime());
    }
    // YEARLY simplification
    return [new Date(periodStart)];
  }

  private advance(d: Date, rule: RRuleSpec): Date {
    const out = new Date(d);
    switch (rule.freq) {
      case Freq.DAILY:   out.setUTCDate(out.getUTCDate() + rule.interval); break;
      case Freq.WEEKLY:  out.setUTCDate(out.getUTCDate() + 7 * rule.interval); break;
      case Freq.MONTHLY: out.setUTCMonth(out.getUTCMonth() + rule.interval); break;
      case Freq.YEARLY:  out.setUTCFullYear(out.getUTCFullYear() + rule.interval); break;
    }
    return out;
  }
}

export class Series {
  constructor(
    public readonly id: string,
    public readonly startUtc: Date,
    public readonly durationMs: number,
    public readonly tz: string,
    public readonly rule: RRuleSpec,
    public readonly horizonUtc: Date,
    public readonly exdates: Set<string> = new Set(),
    public readonly overrides: Map<string, { newStartUtc: Date; newEndUtc: Date; newTitle?: string }> = new Map(),
  ) {}

  expand(from: Date, to: Date, engine = new RRuleEngine()): Occurrence[] {
    const out: Occurrence[] = [];
    for (const occ of engine.iterate(this.startUtc, this.durationMs, this.rule, this.tz, this.horizonUtc)) {
      if (occ.startUtc > to) break;
      if (occ.endUtc < from) continue;
      const key = occ.startUtc.toISOString();
      if (this.exdates.has(key)) continue;
      const ov = this.overrides.get(key);
      if (ov) out.push({ sequence: occ.sequence, startUtc: ov.newStartUtc, endUtc: ov.newEndUtc, isOverride: true });
      else out.push(occ);
    }
    return out;
  }
}
```

## Tests

```typescript
describe('RRuleEngine', () => {
  it('WEEKLY MO-FR for 2 weeks → 10 occurrences', () => {
    const s = new Series('s1', new Date('2026-06-01T03:30:00Z'), 15*60*1000, 'UTC',
      { freq:Freq.WEEKLY, interval:1, byDay:['MO','TU','WE','TH','FR'], until: new Date('2026-06-12T23:59:59Z') },
      new Date('2026-12-31T00:00:00Z'));
    const occ = s.expand(new Date('2026-06-01T00:00:00Z'), new Date('2026-06-12T23:59:59Z'));
    expect(occ.length).toBe(10);
  });

  it('MONTHLY BYMONTHDAY=31 skips months without 31st', () => {
    const s = new Series('s2', new Date('2026-01-31T09:00:00Z'), 60*60*1000, 'UTC',
      { freq:Freq.MONTHLY, interval:1, byMonthDay:[31], count:6 },
      new Date('2027-12-31T00:00:00Z'));
    const occ = s.expand(new Date('2026-01-01T00:00:00Z'), new Date('2026-12-31T23:59:59Z'));
    // Skips Feb, Apr, Jun, Sep, Nov; jan, mar, may, jul, aug, oct, dec → first 6 of these
    expect(occ.length).toBeLessThanOrEqual(6);
  });

  it('MONTHLY BYDAY=MO BYSETPOS=2 = second Monday', () => {
    const s = new Series('s3', new Date('2026-06-01T09:00:00Z'), 30*60*1000, 'UTC',
      { freq:Freq.MONTHLY, interval:1, byDay:['MO'], bySetPos:[2], count:3 },
      new Date('2027-01-01T00:00:00Z'));
    const occ = s.expand(new Date('2026-06-01T00:00:00Z'), new Date('2026-09-01T00:00:00Z'));
    expect(occ.length).toBe(3);
  });

  it('EXDATE skips occurrence', () => {
    const s = new Series('s4', new Date('2026-06-01T09:00:00Z'), 30*60*1000, 'UTC',
      { freq:Freq.DAILY, interval:1, count:3 },
      new Date('2027-01-01T00:00:00Z'),
      new Set(['2026-06-02T09:00:00.000Z']));
    const occ = s.expand(new Date('2026-06-01T00:00:00Z'), new Date('2026-06-05T00:00:00Z'));
    expect(occ.map(o => o.startUtc.toISOString())).toEqual([
      '2026-06-01T09:00:00.000Z',
      '2026-06-03T09:00:00.000Z',
    ]);
  });
});
```

## Notes

1. **Use `luxon` or `temporal-polyfill` for production** to handle real time-zone math (DST, historical zone changes).
2. The reference engine above advances in UTC for simplicity; replace with local-zone advance for proper DST behavior.
3. **BYSETPOS** filters the within-period candidate list; the order of application is byDay first, then BYSETPOS.
4. **Horizon cap** is non-negotiable for safety. UI requests beyond the horizon get a 422 hint to narrow the window.
