# Module 24: Search Databases

## Introduction

Search databases are built around the **inverted index** — a data structure that maps terms to the documents containing them. While PostgreSQL has basic full-text search and MongoDB has text indexes, dedicated search engines like Elasticsearch and OpenSearch provide relevance scoring, fuzzy matching, faceted search, and analytics at scale.

## Why It Exists

Traditional databases answer "find the row with id=5." Search databases answer "find documents most relevant to 'wireless bluetooth headphones under $100' and show me faceted counts by brand, rating, and price range." These are fundamentally different query patterns that require different data structures.

## Internal Architecture

```mermaid
graph TD
    subgraph "Inverted Index"
        Terms["Terms"]
        T1["'bluetooth'"] --> D1["doc1, doc3, doc7"]
        T2["'wireless'"] --> D2["doc1, doc2, doc7"]
        T3["'headphones'"] --> D3["doc1, doc3, doc5, doc7"]
    end
    
    Query["Query: 'wireless bluetooth headphones'"] --> Intersect["Intersect posting lists"]
    Intersect --> Results["doc1 (3 matches), doc7 (3 matches), doc3 (2 matches)"]
```

### How an Inverted Index Works

1. **Indexing**: When you add a document, the text is tokenized (split into terms), normalized (lowercased, stemmed), and each term is added to the inverted index with a pointer to the document.
2. **Querying**: The search engine looks up each query term in the inverted index, gets the list of documents, intersects/unions the lists, and scores each document by relevance.

### Relevance Scoring (BM25/TF-IDF)

Documents are ranked by relevance using algorithms like BM25:

- **Term Frequency (TF)**: How often does the term appear in this document?
- **Inverse Document Frequency (IDF)**: How rare is this term across all documents? (Rare terms are more informative)
- **Field Length**: Shorter fields with the term score higher than longer fields

## Core Concepts

### Analyzers and Tokenization

```
Input: "The Quick Brown Fox Jumped Over The Lazy Dogs"

Standard Analyzer:
  Tokenize: ["The", "Quick", "Brown", "Fox", "Jumped", "Over", "The", "Lazy", "Dogs"]
  Lowercase: ["the", "quick", "brown", "fox", "jumped", "over", "the", "lazy", "dogs"]
  Stop words: ["quick", "brown", "fox", "jumped", "over", "lazy", "dogs"]

English Analyzer (with stemming):
  + Stemming: ["quick", "brown", "fox", "jump", "over", "lazi", "dog"]
  "jumped" → "jump", "dogs" → "dog" (matches "jumping", "dog" too)
```

### Search vs Filter

| Operation | Purpose | Scoring | Cached |
|-----------|---------|---------|--------|
| **Query** (search) | Find relevant documents | Yes (relevance score) | No |
| **Filter** | Include/exclude by criteria | No (binary match) | Yes |

```
Search: "wireless headphones"  → scored by relevance
Filter: price < 100 AND brand = "Sony"  → exact match, cached
```

### Faceted Search

Faceted search returns aggregated counts alongside results:

```
Results for "headphones":
  Brand: Sony (45), Bose (32), Apple (28), JBL (21)
  Price: $0-50 (18), $50-100 (42), $100-200 (38), $200+ (28)
  Rating: 4+ stars (72), 3+ stars (98), 2+ stars (115)
```

## Production Use Cases

| Use Case | What Search Adds |
|----------|-----------------|
| **E-commerce product search** | Relevance ranking, facets, suggestions, typo tolerance |
| **Log analytics** | Full-text search across millions of log lines, time-based aggregation |
| **Content search** | Search across articles, docs, support tickets |
| **Autocomplete** | Prefix matching with suggestions |
| **Geo search** | "Restaurants near me" with distance scoring |

## Common Mistakes

1. **Using search DB as primary database** — no ACID transactions, eventual consistency
2. **Not tuning analyzers** — default analyzer may not match your language
3. **Indexing everything** — only index fields you need to search
4. **Not using filters for exact matches** — filters are cached and much faster than queries

## Summary

Search databases are purpose-built for relevance-ranked text retrieval and analytics. They complement your primary database — PostgreSQL stores the source of truth, Elasticsearch provides the search experience. Understanding inverted indexes, analyzers, and relevance scoring is essential for building search features.
