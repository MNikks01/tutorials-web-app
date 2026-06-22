# Search Autocomplete (Typeahead)

> Companies: Google, Amazon, LinkedIn, Twitter. Tests Trie + top-K + ranking + streaming updates.

## 1. Problem Statement

Suggest queries as user types. Rank by frequency, recency, personalization. Update suggestions stream as user adds chars.

## 2. Requirements

### Functional
- Suggest top-K for prefix.
- Update frequency on accepted suggestion.
- Filter by locale.
- Optional personalization.

### Non-Functional
- Suggestion p99 < 50ms.
- Memory bounded.

### Out of scope
- Deep search (#38).

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **Trie** with per-node `topK` precomputed cache.
- **FrequencyStore** — (query, count) updated on selection.
- **PersonalizationLayer** — user-specific boost.

## 5. Domain Model

Standard trie + top-K cache per node (heap of size K). On update: insert path; bump frequency; rebalance affected nodes' top-K.

Personalization: combine global topK with per-user history (small per-user heap).

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (ranking), Composite (trie), Observer (on click, bump freq).

## 12. SOLID
Standard.

## 13. Concurrency
Per-node CAS on count + rebalance.

## 14. Scalability
- Shard by prefix bucket.
- Read replicas for high QPS.
- Async write-back of frequency updates.

## 15. Reliability
- Snapshot trie periodically.
- Updates batched; eventual consistency OK.

## 16. Security
Filter inappropriate queries before insertion.

## 17. Extensibility
Multi-locale separate tries.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Top-K cached per node | Compute on read | O(K) read vs O(N descendants) |
| Async freq updates | Sync | Read traffic >> writes; eventual ok |

## 19. Interview Discussion

**Q: Top-K at each node?**
A: Heap maintained on insert; descendant changes propagate upward.

**Q: Trending vs all-time?**
A: Decay factor on frequency; recent gets weighted higher.

**Q: How handle "Justin Bieber" overwhelm?**
A: Cap per-query frequency or normalize.

## 20. Roadmap
v1 — trie + topK.
v2 — async update + recency decay.
v3 — personalization.
v4 — ML re-ranking.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Prefix returns top-K by frequency.
- Click bumps frequency.
- Add new query reflects in suggestions.
