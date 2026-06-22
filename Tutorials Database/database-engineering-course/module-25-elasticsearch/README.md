# Module 25: Elasticsearch Deep Dive

## Introduction

Elasticsearch is a distributed search and analytics engine built on Apache Lucene. It powers search for Wikipedia, GitHub, Stack Overflow, and thousands of applications. It provides full-text search, structured search, analytics, and logging at scale.

## Internal Architecture

```mermaid
graph TD
    subgraph "Elasticsearch Cluster"
        Master[Master Node - Cluster management]
        
        subgraph "Node 1"
            S1P[Shard 1 Primary]
            S3R[Shard 3 Replica]
        end
        
        subgraph "Node 2"
            S2P[Shard 2 Primary]
            S1R[Shard 1 Replica]
        end
        
        subgraph "Node 3"
            S3P[Shard 3 Primary]
            S2R[Shard 2 Replica]
        end
    end
    
    Client[Application] -->|REST API| Master
    Master --> S1P
    Master --> S2P
    Master --> S3P
```

**Key concepts:**
- **Index**: Like a database table — a collection of documents with a schema (mapping)
- **Shard**: A slice of an index distributed across nodes (each shard is a Lucene index)
- **Replica**: Copy of a primary shard for redundancy and read scaling
- **Node**: A single Elasticsearch server
- **Cluster**: A group of nodes

### Document Indexing Flow

```mermaid
sequenceDiagram
    participant App
    participant Coord as Coordinator Node
    participant Primary as Primary Shard
    participant Replica as Replica Shard
    
    App->>Coord: Index document
    Coord->>Coord: Route to shard (hash of _id % num_shards)
    Coord->>Primary: Forward document
    Primary->>Primary: Analyze text, build inverted index
    Primary->>Primary: Write to translog (durability)
    Primary->>Primary: Add to in-memory buffer
    Primary->>Replica: Replicate document
    Replica->>Primary: ACK
    Primary->>Coord: ACK
    Coord->>App: 201 Created
    
    Note over Primary: Every 1 second: refresh (make searchable)
    Note over Primary: Every 30 min: flush (Lucene commit)
```

**Near real-time search**: Documents are searchable ~1 second after indexing (the refresh interval). This is why Elasticsearch is "near real-time" not "real-time."

## Core Concepts

### Mappings (Schema)

```json
PUT /products
{
  "mappings": {
    "properties": {
      "name": { "type": "text", "analyzer": "english" },
      "description": { "type": "text", "analyzer": "english" },
      "category": { "type": "keyword" },
      "brand": { "type": "keyword" },
      "price": { "type": "float" },
      "rating": { "type": "float" },
      "tags": { "type": "keyword" },
      "created_at": { "type": "date" },
      "in_stock": { "type": "boolean" },
      "location": { "type": "geo_point" }
    }
  },
  "settings": {
    "number_of_shards": 3,
    "number_of_replicas": 1
  }
}
```

**Field types:**
- `text`: Full-text search (analyzed, tokenized)
- `keyword`: Exact match, sorting, aggregation (not analyzed)
- Use both for a field: `name` as `text` for search, `name.keyword` as `keyword` for sorting/aggregation

### Indexing Documents (Node.js)

```javascript
const { Client } = require('@elastic/elasticsearch');
const client = new Client({ node: 'http://localhost:9200' });

// Index a single document
await client.index({
  index: 'products',
  id: 'prod_123',
  body: {
    name: 'Sony WH-1000XM5 Wireless Headphones',
    description: 'Industry-leading noise cancellation with premium sound quality',
    category: 'electronics',
    brand: 'Sony',
    price: 349.99,
    rating: 4.7,
    tags: ['wireless', 'noise-cancelling', 'bluetooth', 'over-ear'],
    created_at: '2024-01-15',
    in_stock: true
  }
});

// Bulk indexing (much faster)
const body = products.flatMap(p => [
  { index: { _index: 'products', _id: p.id } },
  p
]);
await client.bulk({ body });
```

### Searching

```javascript
// Full-text search with filters and facets
const result = await client.search({
  index: 'products',
  body: {
    query: {
      bool: {
        must: [
          { match: { name: 'wireless headphones' } }  // full-text search
        ],
        filter: [
          { range: { price: { lte: 200 } } },          // exact filter
          { term: { in_stock: true } }                   // exact filter
        ]
      }
    },
    aggs: {
      brands: { terms: { field: 'brand', size: 10 } },
      price_ranges: {
        range: {
          field: 'price',
          ranges: [
            { to: 50 },
            { from: 50, to: 100 },
            { from: 100, to: 200 },
            { from: 200 }
          ]
        }
      },
      avg_rating: { avg: { field: 'rating' } }
    },
    highlight: {
      fields: { name: {}, description: {} }
    },
    sort: [
      { _score: 'desc' },
      { rating: 'desc' }
    ],
    from: 0,
    size: 20
  }
});

// Results include:
// hits.hits: matched documents with _score and highlights
// aggregations.brands.buckets: [{key:"Sony",doc_count:45}, ...]
// aggregations.price_ranges.buckets: [{key:"50.0-100.0",doc_count:42}, ...]
```

### Advanced Queries

```javascript
// Multi-match: search across multiple fields
{ multi_match: { query: 'wireless headphones', fields: ['name^3', 'description', 'tags^2'] } }
// ^3 = boost name matches 3x, ^2 = boost tag matches 2x

// Fuzzy search (typo tolerance)
{ match: { name: { query: 'wireles hedphones', fuzziness: 'AUTO' } } }

// Phrase match (exact phrase in order)
{ match_phrase: { description: 'noise cancellation' } }

// Autocomplete with prefix
{ match_phrase_prefix: { name: 'wire' } }  // matches "wireless", "wired"

// More-like-this (find similar documents)
{ more_like_this: { fields: ['name', 'description'], like: 'wireless bluetooth headphones', min_term_freq: 1 } }
```

### Aggregations (Analytics)

```javascript
// Date histogram: orders per day
{
  aggs: {
    orders_over_time: {
      date_histogram: { field: 'created_at', calendar_interval: 'day' },
      aggs: {
        daily_revenue: { sum: { field: 'total' } }
      }
    }
  }
}

// Cardinality: unique visitors
{ aggs: { unique_users: { cardinality: { field: 'user_id' } } } }

// Percentiles: response time distribution
{ aggs: { response_times: { percentiles: { field: 'latency_ms', percents: [50, 90, 95, 99] } } } }
```

## Production Use Cases

### Syncing Data from PostgreSQL

```javascript
// Pattern 1: Application-level sync
async function createProduct(data) {
  const product = await pg.query('INSERT INTO products ... RETURNING *');
  await esClient.index({ index: 'products', id: product.id, body: product });
}

// Pattern 2: Change Data Capture (CDC) with Debezium
// Debezium reads PostgreSQL WAL → Kafka → Elasticsearch
// No application code changes needed
```

### Log Analytics (ELK Stack)

```mermaid
graph LR
    App1[App Logs] --> Filebeat[Filebeat]
    App2[Nginx Logs] --> Filebeat
    Filebeat --> Logstash[Logstash - Parse & Transform]
    Logstash --> ES[Elasticsearch]
    ES --> Kibana[Kibana - Dashboards]
```

## Performance Considerations

| Factor | Impact |
|--------|--------|
| **Shard count** | Too few = large shards (slow merges). Too many = overhead. Rule: 10-50GB per shard |
| **Mapping** | Use `keyword` for exact match (faster). Use `text` only for full-text search |
| **Bulk indexing** | 10-100x faster than individual inserts |
| **Refresh interval** | Default 1s. Increase to 30s for bulk loading |
| **Replicas during bulk load** | Set to 0, bulk load, then increase replicas |

## Common Mistakes

1. **Using Elasticsearch as primary database** — no ACID, no transactions, eventual consistency
2. **Too many shards** — each shard has overhead; small indices don't need 5 shards
3. **Not using bulk API** — individual indexing is dramatically slower
4. **Searching `text` fields for exact match** — use `keyword` type for exact match
5. **Not setting index lifecycle management** — old indices consume resources

## Best Practices

1. Keep Elasticsearch as a secondary index, not primary storage
2. Use bulk API for indexing
3. Size shards at 10-50GB
4. Use ILM (Index Lifecycle Management) for time-based indices
5. Separate search queries (queries) from exact-match filters (filters)
6. Monitor cluster health: `GET _cluster/health`
7. Use aliases for zero-downtime reindexing

## Interview Questions

1. **Q: How does Elasticsearch achieve full-text search?**
   A: Elasticsearch uses an inverted index — a mapping from terms to the documents containing them. When you index a document, text fields are analyzed (tokenized, lowercased, stemmed) and each term is added to the inverted index. During search, query terms are looked up in the index, matching documents are retrieved, and scored using BM25 (considering term frequency, inverse document frequency, and field length). Results are returned ranked by relevance score.

2. **Q: How do you keep Elasticsearch in sync with your primary database?**
   A: Three approaches: (1) Application-level dual-write — update both DB and ES in application code (simple but risks inconsistency if one fails). (2) CDC with Debezium — reads database WAL and streams changes to ES via Kafka (reliable, decoupled, no app changes). (3) Periodic batch reindex — full or incremental reindex on a schedule (simplest for small datasets).

## Summary

Elasticsearch is the standard for full-text search and log analytics. Understanding inverted indexes, analyzers, relevance scoring, and the cluster architecture lets you build search features that handle millions of queries. Keep it as a secondary index — PostgreSQL or MongoDB remains your source of truth.
