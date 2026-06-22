# Parking Lot Multi-Threaded — Implementation Notes

## TypeScript (Node.js single-threaded event loop, but contention via `await` boundaries + multi-process)

Node is single-threaded, so true thread contention requires Worker Threads or multiple processes. The same patterns translate — replace JVM `AtomicReference` with `SharedArrayBuffer + Atomics` or DB CAS.

```typescript
import { Mutex } from 'async-mutex';

export class StripedLocks {
  private readonly stripes: Mutex[];
  constructor(n = 64) { this.stripes = Array.from({ length: n }, () => new Mutex()); }
  forKey(id: string): Mutex {
    let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    return this.stripes[Math.abs(h) % this.stripes.length];
  }
}

export class CasAllocator {
  constructor(private readonly pg: any) {}

  async allocate(lotId: string, vehicleType: string, ticketId: string, maxRetries = 5): Promise<string | null> {
    for (let i = 0; i < maxRetries; i++) {
      const sql = `
        WITH candidate AS (
          SELECT id FROM spots
          WHERE lot_id=$1 AND spot_type = ANY($2::text[]) AND status='AVAILABLE'
          ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
        )
        UPDATE spots SET status='RESERVED', reserved_at=now(), current_ticket=$3
        FROM candidate WHERE spots.id = candidate.id
        RETURNING spots.id`;
      const { rows } = await this.pg.query(sql, [lotId, this.compatibleTypes(vehicleType), ticketId]);
      if (rows.length) return rows[0].id;
      await this.backoff(i);
    }
    return null;  // CONTENTION_EXCEEDED
  }

  private async backoff(retry: number) {
    const ms = (1 << retry) + Math.floor(Math.random() * (1 << retry));
    return new Promise(r => setTimeout(r, ms));
  }

  private compatibleTypes(v: string): string[] {
    return v === 'MOTORCYCLE' ? ['MOTORCYCLE','COMPACT','LARGE']
         : v === 'CAR' ? ['COMPACT','LARGE']
         : ['LARGE'];
  }
}

export class MultiSpotReserver {
  constructor(private readonly pg: any) {}

  async reserve(spotIds: string[], ticketId: string): Promise<boolean> {
    const sorted = [...spotIds].sort();
    return this.pg.transaction(async (tx: any) => {
      const lockRows = await tx.query(
        'SELECT id, status FROM spots WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE',
        [sorted]);
      if (lockRows.rows.some((r: any) => r.status !== 'AVAILABLE')) return false;
      await tx.query(
        "UPDATE spots SET status='RESERVED', current_ticket=$2 WHERE id = ANY($1::text[])",
        [sorted, ticketId]);
      return true;
    });
  }
}
```

## Java (canonical multi-threaded reference)

```java
public final class StripedSpotLocks {
    private final Striped<Lock> stripes = Striped.lazyWeakLock(64);  // Guava
    public Lock forSpot(String id) { return stripes.get(id); }
}

public final class CasSpot {
    private final String id;
    private final AtomicReference<SpotStatus> status = new AtomicReference<>(AVAILABLE);

    public boolean tryReserve() {
        return status.compareAndSet(AVAILABLE, RESERVED);
    }
    public void release() { status.set(AVAILABLE); }
}

public final class CasAllocator implements IAllocationStrategy {
    @Override
    public Optional<ParkingSpot> allocate(ParkingLot lot, VehicleType type) {
        for (int i = 0; i < 5; i++) {
            for (ParkingSpot s : lot.candidates(type)) {
                if (((CasSpot) s).tryReserve()) return Optional.of(s);
            }
            sleepBackoff(i);
        }
        return Optional.empty();
    }
    private void sleepBackoff(int retry) {
        try { Thread.sleep((1L << retry) + ThreadLocalRandom.current().nextLong(1L << retry)); }
        catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
    }
}

public final class StripedAllocator implements IAllocationStrategy {
    private final StripedSpotLocks locks;
    @Override public Optional<ParkingSpot> allocate(ParkingLot lot, VehicleType type) {
        for (ParkingSpot s : lot.candidates(type)) {
            Lock l = locks.forSpot(s.id());
            if (l.tryLock()) {
                try { if (s.status() == AVAILABLE) { s.reserve(); return Optional.of(s); } }
                finally { l.unlock(); }
            }
        }
        return Optional.empty();
    }
}
```

## JavaScript

Same shape as TS without types; use `async-mutex` and PG.

## Tests

```typescript
import { describe, it, expect } from 'vitest';

describe('CasAllocator', () => {
  it('1000 concurrent allocations on 100-spot lot → exactly 100 succeed', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 1000 }, () => allocator.allocate('L1', 'CAR', 'tkt')));
    const ok = results.filter(r => r.status === 'fulfilled' && r.value).length;
    expect(ok).toBe(100);
  });
  it('backoff bounded — no thread retries indefinitely', async () => {
    // fill lot, request → CONTENTION_EXCEEDED within 100ms
    const start = Date.now();
    const r = await allocator.allocate('L1', 'CAR', 'tkt');
    expect(Date.now() - start).toBeLessThan(100);
    expect(r).toBeNull();
  });
});

describe('MultiSpotReserver', () => {
  it('reservations across inverse-order concurrent calls do not deadlock', async () => {
    const r = await Promise.all([
      reserver.reserve(['A','B','C'], 't1'),
      reserver.reserve(['C','B','A'], 't2'),
    ]);
    expect(r.filter(Boolean).length).toBe(1);
  });
});
```

## Notes

1. Real production: **measure under load** before choosing stripe count. Default 64; tune from there.
2. Lock-free CAS only wins when the hot row isn't truly hot — measure CAS failure rate.
3. **Backoff jitter** prevents synchronized retry storms.
4. **`SKIP LOCKED`** is the single most effective change for multi-instance throughput.
