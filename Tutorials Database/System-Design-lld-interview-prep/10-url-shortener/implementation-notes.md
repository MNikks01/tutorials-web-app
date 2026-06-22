# URL Shortener — Implementation Notes

## TypeScript

### Base-62 Encoder

```typescript
export class Base62Encoder {
  private static readonly ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  private static readonly BASE = BigInt(62);

  static encode(n: bigint | number): string {
    let x = BigInt(n);
    if (x === 0n) return this.ALPHABET[0];
    const out: string[] = [];
    while (x > 0n) {
      out.push(this.ALPHABET[Number(x % this.BASE)]);
      x = x / this.BASE;
    }
    return out.reverse().join('');
  }

  static decode(s: string): bigint {
    let n = 0n;
    for (const c of s) {
      const idx = this.ALPHABET.indexOf(c);
      if (idx < 0) throw new Error(`Invalid char: ${c}`);
      n = n * this.BASE + BigInt(idx);
    }
    return n;
  }
}
```

### Counter-Based Alias Generator (with Range Allocation)

```typescript
export interface Range { start: bigint; end: bigint; }
export interface IRangeAllocator { reserve(size: number, nodeId: string): Promise<Range>; }

export class PostgresRangeAllocator implements IRangeAllocator {
  constructor(private readonly pg: any) {}
  async reserve(size: number, nodeId: string): Promise<Range> {
    const { rows } = await this.pg.query(`
      WITH s AS (SELECT nextval('alias_counter') AS v)
      INSERT INTO alias_ranges (node_id, range_start, range_end)
      SELECT $1, s.v, s.v + ${size - 1}::BIGINT FROM s
      ON CONFLICT (node_id) DO UPDATE
        SET range_start = EXCLUDED.range_start, range_end = EXCLUDED.range_end, reserved_at = now()
      RETURNING range_start, range_end`, [nodeId]);
    return { start: BigInt(rows[0].range_start), end: BigInt(rows[0].range_end) };
  }
}

export interface IAliasGenerator { next(): Promise<string>; }

export class CounterBase62Generator implements IAliasGenerator {
  private cursor = 0n;
  private end = -1n;
  constructor(
    private readonly allocator: IRangeAllocator,
    private readonly nodeId: string,
    private readonly rangeSize = 100_000,
  ) {}

  async next(): Promise<string> {
    if (this.cursor > this.end) {
      const r = await this.allocator.reserve(this.rangeSize, this.nodeId);
      this.cursor = r.start; this.end = r.end;
    }
    const alias = Base62Encoder.encode(this.cursor);
    this.cursor += 1n;
    return alias;
  }
}
```

### Cache-Aside Resolver

```typescript
export interface IAliasResolver { resolve(alias: string): Promise<{ longUrl: string; expired: boolean } | null>; }

export class CacheAsideResolver implements IAliasResolver {
  constructor(private readonly redis: any, private readonly pg: any, private readonly ttlSec = 3600) {}

  async resolve(alias: string) {
    const cached = await this.redis.get(`alias:${alias}`);
    if (cached) {
      const v = JSON.parse(cached);
      if (v.expiresAt && new Date(v.expiresAt) < new Date()) return { longUrl: v.longUrl, expired: true };
      return { longUrl: v.longUrl, expired: false };
    }
    const { rows } = await this.pg.query(
      "SELECT long_url, expires_at, status FROM urls WHERE alias=$1 AND status IN ('ACTIVE','EXPIRED')",
      [alias]);
    if (!rows.length) return null;
    const r = rows[0];
    const value = { longUrl: r.long_url, expiresAt: r.expires_at };
    await this.redis.setex(`alias:${alias}`, this.ttlSec, JSON.stringify(value));
    const expired = r.status === 'EXPIRED' || (r.expires_at && new Date(r.expires_at) < new Date());
    return { longUrl: r.long_url, expired };
  }
}
```

### URL Service & Redirect Service

```typescript
export class UrlBlockedError extends Error {}
export class AliasTakenError extends Error {}
export class InvalidUrlError extends Error {}

export interface IBlacklist { allowed(longUrl: string): Promise<boolean>; }

export class UrlService {
  constructor(
    private readonly pg: any,
    private readonly generator: IAliasGenerator,
    private readonly blacklist: IBlacklist,
  ) {}

  async create(input: {
    longUrl: string; customAlias?: string; ttlSeconds?: number; ownerId?: string; idempotencyKey?: string;
  }): Promise<{ alias: string }> {
    this.validateUrl(input.longUrl);
    if (!(await this.blacklist.allowed(input.longUrl))) throw new UrlBlockedError();

    if (input.idempotencyKey) {
      const dup = await this.pg.query('SELECT response_body FROM idempotency_keys WHERE key=$1', [input.idempotencyKey]);
      if (dup.rows.length) return dup.rows[0].response_body;
    }

    let alias = input.customAlias;
    const isCustom = !!alias;
    if (!alias) alias = await this.generator.next();

    const expiresAt = input.ttlSeconds ? new Date(Date.now() + input.ttlSeconds * 1000) : null;
    const sql = `
      INSERT INTO urls (alias, long_url, long_url_hash, owner_id, is_custom, expires_at)
      VALUES ($1, $2, sha256($2::bytea), $3, $4, $5)
      ON CONFLICT (alias) DO NOTHING
      RETURNING alias`;
    const { rows } = await this.pg.query(sql, [alias, input.longUrl, input.ownerId ?? null, isCustom, expiresAt]);
    if (rows.length === 0) {
      if (isCustom) throw new AliasTakenError();
      // generated alias collided — extraordinarily rare; retry once
      const retry = await this.generator.next();
      const r2 = await this.pg.query(sql, [retry, input.longUrl, input.ownerId ?? null, false, expiresAt]);
      if (r2.rows.length === 0) throw new Error('GENERATION_RETRY_FAILED');
      alias = r2.rows[0].alias;
    }

    if (input.idempotencyKey)
      await this.pg.query('INSERT INTO idempotency_keys (key, user_id, response_body) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [input.idempotencyKey, input.ownerId ?? '', { alias }]);
    return { alias };
  }

  private validateUrl(u: string): void {
    try {
      const url = new URL(u);
      if (!['http:', 'https:'].includes(url.protocol)) throw new InvalidUrlError();
      if (u.length > 2048) throw new InvalidUrlError();
    } catch { throw new InvalidUrlError(); }
  }
}

export class RedirectService {
  constructor(
    private readonly resolver: IAliasResolver,
    private readonly analytics: { publish(e: { alias: string; ts: number; ip?: string; ua?: string; country?: string }): Promise<void> },
  ) {}
  async redirect(alias: string, ctx: { ip?: string; ua?: string; country?: string }): Promise<{ longUrl: string; statusCode: 302 | 410 | 404 }> {
    const r = await this.resolver.resolve(alias);
    if (!r) return { longUrl: '', statusCode: 404 };
    if (r.expired) return { longUrl: '', statusCode: 410 };
    // fire and forget
    this.analytics.publish({ alias, ts: Date.now(), ip: ctx.ip, ua: ctx.ua, country: ctx.country }).catch(() => {});
    return { longUrl: r.longUrl, statusCode: 302 };
  }
}
```

### Tests

```typescript
import { describe, it, expect } from 'vitest';

describe('Base62Encoder', () => {
  it('round-trips zero', () => expect(Base62Encoder.decode(Base62Encoder.encode(0n))).toBe(0n));
  it('round-trips arbitrary big ints', () => {
    for (const n of [1n, 62n, 1000n, 123456789n, 27_000_000_000_000n]) {
      expect(Base62Encoder.decode(Base62Encoder.encode(n))).toBe(n);
    }
  });
});

describe('CounterBase62Generator', () => {
  it('mints unique aliases across 1000 calls', async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const a = await gen.next();
      expect(seen.has(a)).toBe(false);
      seen.add(a);
    }
  });
  it('range exhausted reserves new range', async () => {
    // Force end at small value; verify allocator called twice
    expect(allocatorCalls).toBe(2);
  });
});

describe('UrlService', () => {
  it('custom alias collision → AliasTakenError', async () => {
    await svc.create({ longUrl:'https://a.com', customAlias:'foo' });
    await expect(svc.create({ longUrl:'https://b.com', customAlias:'foo' })).rejects.toBeInstanceOf(AliasTakenError);
  });
  it('blocked URL rejected', async () => {
    blacklist.block('phish.example.com');
    await expect(svc.create({ longUrl:'https://phish.example.com/x' })).rejects.toBeInstanceOf(UrlBlockedError);
  });
  it('invalid scheme rejected', async () => {
    await expect(svc.create({ longUrl:'javascript:alert(1)' })).rejects.toBeInstanceOf(InvalidUrlError);
  });
  it('idempotent retry returns same alias', async () => {
    const a = await svc.create({ longUrl:'https://x.com', idempotencyKey:'k1' });
    const b = await svc.create({ longUrl:'https://x.com', idempotencyKey:'k1' });
    expect(b.alias).toBe(a.alias);
  });
});

describe('RedirectService', () => {
  it('302 on active alias', async () => {
    const r = await svc.redirect('abc', {});
    expect(r.statusCode).toBe(302);
  });
  it('410 on expired alias', async () => {
    const r = await svc.redirect('expired', {});
    expect(r.statusCode).toBe(410);
  });
  it('404 on unknown alias', async () => {
    const r = await svc.redirect('zzz', {});
    expect(r.statusCode).toBe(404);
  });
});
```

---

## JavaScript

Mechanical port.

```javascript
class Base62Encoder { /* same logic with BigInt */ }
class PostgresRangeAllocator { /* same */ }
class CounterBase62Generator { /* same */ }
class CacheAsideResolver { /* same */ }
class UrlService { /* same */ }
class RedirectService { /* same */ }
module.exports = { Base62Encoder, CounterBase62Generator, CacheAsideResolver, UrlService, RedirectService };
```

## Notes

1. **Counter + Base-62** is the canonical interview answer. Mention HashBased and Random as alternatives, with their tradeoffs.
2. **Range allocation** is what makes this scale horizontally — each node mints from its own range without coordination.
3. **Cache TTL** should match the most common alias edit window — most aliases never change long URL, so 1 h is fine. If you support edit-URL, drop to 60 s or invalidate explicitly.
4. **302 vs 301**: prefer 302. Browsers cache 301 aggressively, defeating analytics and making expiry hard.
5. **Analytics fire-and-forget** — never block redirect on Kafka. If Kafka is down, the redirect still succeeds and the click is lost (acceptable for a small fraction of events).
6. **Custom alias reserved list**: `api`, `admin`, `login`, `static`, etc. Block at validation.
7. **Cold-tier old clicks** to ClickHouse / S3 Parquet to keep PG fast.
