# Module 35: Qdrant

## Introduction

Qdrant is an open-source vector database written in Rust, designed for high performance and rich filtering capabilities. It can run locally, in Docker, or as a managed cloud service.

## Why Choose Qdrant

- **Open-source**: Run it yourself, no vendor lock-in
- **Rich filtering**: Advanced payload (metadata) filtering with boolean logic
- **Performance**: Written in Rust, highly optimized HNSW implementation
- **Quantization**: Built-in scalar and product quantization for memory efficiency
- **Multi-tenancy**: Payload-based filtering for multi-tenant applications

## Architecture

```mermaid
graph TD
    subgraph "Qdrant Cluster"
        Node1["Node 1"]
        Node2["Node 2"]
        Node3["Node 3"]
        
        Node1 -->|Raft| Node2
        Node2 -->|Raft| Node3
    end
    
    subgraph "Each Node"
        HNSW[HNSW Index]
        Payload[Payload Index]
        Storage[Vector Storage - mmap or in-memory]
    end
```

## Core Concepts

### Setup and Usage (Node.js)

```javascript
const { QdrantClient } = require('@qdrant/js-client-rest');
const client = new QdrantClient({ url: 'http://localhost:6333' });

// Create collection
await client.createCollection('documents', {
  vectors: { size: 1536, distance: 'Cosine' },
  optimizers_config: { default_segment_number: 2 },
  quantization_config: { scalar: { type: 'int8', quantile: 0.99 } }
});

// Create payload index for filtering
await client.createPayloadIndex('documents', {
  field_name: 'category',
  field_schema: 'keyword'
});

// Upsert vectors with payload
await client.upsert('documents', {
  points: [
    {
      id: 'doc_1',
      vector: embedding1,
      payload: {
        title: 'Database Indexing Guide',
        category: 'engineering',
        author: 'Nikhil',
        date: '2024-01-15',
        tags: ['database', 'performance', 'indexing']
      }
    }
  ]
});

// Search with rich filtering
const results = await client.search('documents', {
  vector: queryEmbedding,
  limit: 10,
  filter: {
    must: [
      { key: 'category', match: { value: 'engineering' } }
    ],
    should: [
      { key: 'tags', match: { value: 'database' } },
      { key: 'tags', match: { value: 'performance' } }
    ],
    must_not: [
      { key: 'date', range: { lt: '2023-01-01' } }
    ]
  },
  with_payload: true
});
```

### Named Vectors (Multi-Vector)

```javascript
// Store multiple vectors per point (e.g., title + content + image)
await client.createCollection('products', {
  vectors: {
    title: { size: 384, distance: 'Cosine' },
    description: { size: 1536, distance: 'Cosine' },
    image: { size: 512, distance: 'Cosine' }
  }
});

// Search by specific vector
const results = await client.search('products', {
  vector: { name: 'description', vector: queryVec },
  limit: 10
});
```

### Recommendations

```javascript
// "Find items similar to these, but not like those"
const results = await client.recommend('products', {
  positive: ['prod_1', 'prod_3'],   // items user liked
  negative: ['prod_5'],              // items user disliked
  limit: 10
});
```

## Running Qdrant

```bash
# Docker
docker run -p 6333:6333 -p 6334:6334 -v qdrant_data:/qdrant/storage qdrant/qdrant

# Docker Compose with persistence
# docker-compose.yml:
# services:
#   qdrant:
#     image: qdrant/qdrant
#     ports: ["6333:6333", "6334:6334"]
#     volumes: [qdrant_data:/qdrant/storage]
```

## Common Mistakes

1. **Not creating payload indexes** — filtering without indexes is slow
2. **Not using quantization** — 4x memory reduction with minimal accuracy loss
3. **Storing large payloads** — keep payloads small; store full content in PostgreSQL/MongoDB

## Summary

Qdrant is the best open-source option when you need rich metadata filtering, multi-vector support, and the ability to self-host. Its Rust implementation provides excellent performance, and the API is clean and well-designed.
