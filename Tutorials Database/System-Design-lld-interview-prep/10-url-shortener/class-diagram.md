# URL Shortener — Class Diagram

```mermaid
classDiagram
    class Url {
      -alias; -longUrl; -ownerId?; -createdAt; -expiresAt?; -isCustom; -status
    }
    class ClickEvent {
      -id; -alias; -ts; -ipHash; -uaHash; -referer; -country
    }
    class IAliasGenerator {
      <<interface>>
      +next() string
      +mintCustom(alias) bool
    }
    class CounterBase62Generator {
      -range: { start; end }
      -cursor: int
      -allocator: IRangeAllocator
      +next() string
    }
    class RandomBase62Generator
    class HashBasedGenerator
    class IRangeAllocator { <<interface>> +reserve(size) Range }
    class PostgresSequenceAllocator
    class IAliasResolver {
      <<interface>>
      +resolve(alias) Url?
    }
    class CacheAsideResolver
    class IBlacklist { <<interface>> +allowed(longUrl) bool }
    class SafeBrowsingBlacklist
    class IAnalyticsSink { <<interface>> +publish(event) void }
    class KafkaAnalyticsSink
    class UrlService {
      +create(longUrl, customAlias?, ttlSec?) Url
      +delete(alias, owner) void
      +stats(alias, window) Stats
    }
    class RedirectService {
      +redirect(alias) Url
    }
    class Base62Encoder { +encode(n) string; +decode(s) bigint }

    IAliasGenerator <|.. CounterBase62Generator
    IAliasGenerator <|.. RandomBase62Generator
    IAliasGenerator <|.. HashBasedGenerator
    IRangeAllocator <|.. PostgresSequenceAllocator
    IAliasResolver <|.. CacheAsideResolver
    IBlacklist <|.. SafeBrowsingBlacklist
    IAnalyticsSink <|.. KafkaAnalyticsSink
    CounterBase62Generator --> IRangeAllocator
    CounterBase62Generator --> Base62Encoder
    UrlService --> IAliasGenerator
    UrlService --> IBlacklist
    RedirectService --> IAliasResolver
    RedirectService --> IAnalyticsSink
```

## Explanation

- **Url** is the central entity — really just `(alias, longUrl)` plus metadata.
- **IAliasGenerator** is the Strategy. Default impl: counter-based with per-node range allocation.
- **IRangeAllocator** lets the counter implementation be agnostic to where the global counter lives (Postgres sequence, Redis INCR, Zookeeper).
- **IAliasResolver**: hides the cache-aside dance from `RedirectService`.
- **IBlacklist** + Decorator pattern: future blacklists (e.g., per-tenant) chain in front of the generator.
- **IAnalyticsSink**: click events go through this interface — Kafka today, maybe Kinesis tomorrow.

### Relationships

- Composition: `RedirectService *-- IAnalyticsSink` (analytics is owned by redirect path).
- Aggregation: `UrlService o-- IAliasGenerator`.
- Strategy realizations across generators.
- Dependency: `CounterBase62Generator ..> Base62Encoder`.

### Why this shape

The system is deceptively small but heavily read-skewed. Strategy + Adapter let the entire generation and storage stack evolve without changing the read path. The resolver is the hot path; the generator the cold one. Separating them by interface forces good caching design.
