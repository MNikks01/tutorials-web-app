# Search Engine

> Companies: Google, Bing, ElasticSearch, Algolia. Tests inverted index, ranking, crawler, query parser.

## 1. Problem Statement

Crawl web/documents; build inverted index; rank results by relevance + authority + freshness; serve search queries.

## 2. Requirements

### Functional
- Crawl new URLs.
- Tokenize, normalize, index.
- Boolean + phrase + filter queries.
- Ranking: TF-IDF + BM25 + PageRank + freshness.
- Snippets + highlighting.

### Non-Functional
- Query p99 < 200ms.
- Index up to billions of docs.
- Index updates within minutes.

### Out of scope
- Federated/private indexes.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **Doc** — id, url, title, body, fields.
- **Token** — normalized term.
- **PostingList** — docId + positions per term.
- **InvertedIndex** — term → postings.
- **Crawler** — fetches.
- **QueryParser** — parses query.
- **Ranker** — scores.
- **Snippeter** — extracts excerpt.

## 5. Domain Model

Pipeline: Crawler → Parser → Tokenizer → Indexer → Index segments → Searcher → Ranker → Result.

Sharded inverted index; partition by term hash or by doc range. Merging across shards at query time.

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
Strategy (ranker, tokenizer), Adapter (crawler sources), Visitor (query AST), Composite (query tree).

## 12. SOLID
Standard.

## 13. Concurrency
- Index segments immutable post-build.
- Searcher merges; multi-shard parallel.

## 14. Scalability
- Per-shard servers, scatter-gather.
- Caching popular queries.

## 15. Reliability
- Replicas per shard.
- Crawl pipeline restartable.

## 16. Security
- robots.txt respected.

## 17. Extensibility
- Vector search via ANN side-index.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| BM25 baseline | TF-IDF | Better ranking under varied doc lengths |
| Sharded by term | Sharded by doc | Term-shard simpler scatter |

## 19. Interview Discussion

**Q: How does ranking work?**
A: BM25 score + link-based authority + freshness + click feedback signals.

**Q: How fresh is the index?**
A: Crawl pipeline emits docs to Kafka → indexer → soft-commit every minute.

## 20. Roadmap
v1 — keyword.
v2 — phrase + filters.
v3 — vector / semantic.
v4 — personalization + clicks.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- BM25 ranks documents correctly.
- Phrase query matches consecutive positions.
- Filter narrows result set.
