# Search Engine — Sequence Diagrams

## 1. Index

```mermaid
sequenceDiagram
    participant Crawler
    participant Tok as Tokenizer
    participant Idx as Indexer
    participant Seg as Segment
    Crawler->>Tok: doc
    Tok-->>Crawler: tokens
    Crawler->>Idx: doc + tokens
    Idx->>Seg: write postings for each term
```

## 2. Query

```mermaid
sequenceDiagram
    actor U
    participant API
    participant QP as QueryParser
    participant S as Searcher (per shard)
    participant Rank
    U->>API: q="machine learning" -python
    API->>QP: parse → BoolNode(AND, [Phrase("machine learning"), NOT Term("python")])
    par
      API->>S: scatter to shards
    end
    S->>S: walk postings; compute candidate set
    S->>Rank: score(doc, query)
    S-->>API: top-K
    API->>API: merge across shards; rerank globally
    API-->>U: results with snippets
```
