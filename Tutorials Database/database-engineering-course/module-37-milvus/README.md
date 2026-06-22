# Module 37: Milvus

## Introduction

Milvus is an open-source vector database designed for billion-scale vector search. Built by Zilliz, it's the most scalable open-source option, with a distributed architecture that separates storage, indexing, and query processing.

## Why Choose Milvus

- **Billion-scale**: Designed for datasets with billions of vectors
- **Multiple index types**: HNSW, IVF_FLAT, IVF_PQ, IVF_SQ8, DiskANN, GPU indexes
- **Distributed architecture**: Scales horizontally with disaggregated storage and compute
- **GPU acceleration**: NVIDIA GPU support for index building and search
- **Mature ecosystem**: Most feature-rich open-source vector database

## Architecture

```mermaid
graph TD
    subgraph "Milvus Distributed"
        Proxy[Proxy - Query Router]
        
        subgraph "Coordinator Services"
            Root[Root Coord]
            Data[Data Coord]
            Query[Query Coord]
            Index[Index Coord]
        end
        
        subgraph "Worker Nodes"
            QN1[Query Node 1]
            QN2[Query Node 2]
            DN1[Data Node 1]
            IN1[Index Node 1]
        end
        
        subgraph "Storage"
            Meta[etcd - Metadata]
            MQ[Pulsar/Kafka - Log]
            S3[MinIO/S3 - Object Storage]
        end
    end
    
    Proxy --> Root
    Root --> Data
    Root --> Query
    Root --> Index
    QN1 --> S3
    DN1 --> S3
```

## Core Concepts

### Using Milvus with Node.js

```javascript
const { MilvusClient } = require('@zilliz/milvus2-sdk-node');

const client = new MilvusClient({ address: 'localhost:19530' });

// Create collection
await client.createCollection({
  collection_name: 'documents',
  fields: [
    { name: 'id', data_type: 'VarChar', is_primary_key: true, max_length: 100 },
    { name: 'embedding', data_type: 'FloatVector', dim: 1536 },
    { name: 'title', data_type: 'VarChar', max_length: 512 },
    { name: 'category', data_type: 'VarChar', max_length: 100 },
    { name: 'date', data_type: 'VarChar', max_length: 30 }
  ]
});

// Create index
await client.createIndex({
  collection_name: 'documents',
  field_name: 'embedding',
  index_type: 'HNSW',
  metric_type: 'COSINE',
  params: { M: 16, efConstruction: 256 }
});

// Load collection into memory
await client.loadCollection({ collection_name: 'documents' });

// Insert
await client.insert({
  collection_name: 'documents',
  data: [{
    id: 'doc_1',
    embedding: vectorData,
    title: 'PostgreSQL Internals',
    category: 'database',
    date: '2024-01-15'
  }]
});

// Search
const results = await client.search({
  collection_name: 'documents',
  vector: queryVector,
  limit: 10,
  output_fields: ['title', 'category', 'date'],
  filter: 'category == "database"'
});
```

### Index Types and When to Use

| Index | Best For | Memory | Speed | Accuracy |
|-------|----------|--------|-------|----------|
| **HNSW** | < 10M vectors, high recall needed | High | Very fast | Highest |
| **IVF_FLAT** | 10M-100M vectors | Medium | Fast | High |
| **IVF_PQ** | > 100M vectors, memory constrained | Low | Fast | Good |
| **DiskANN** | Billion-scale, limited memory | Very low | Medium | Good |
| **GPU_IVF_FLAT** | GPU available, high throughput | GPU VRAM | Very fast | High |

### Milvus Lite (Embedded)

```javascript
// For development and testing — no server needed
const { MilvusClient } = require('@zilliz/milvus2-sdk-node');
const client = new MilvusClient({ address: './milvus_lite.db' });
// Uses SQLite-like embedded mode
```

## Running Milvus

```bash
# Standalone (development)
docker compose -f docker-compose-standalone.yml up -d

# Or use Milvus Lite (embedded, no Docker needed)
pip install pymilvus  # Python
npm install @zilliz/milvus2-sdk-node  # Node.js

# Production: Milvus Distributed with Helm
helm install milvus milvus/milvus --set cluster.enabled=true
```

## Milvus vs Other Vector DBs

| Feature | Milvus | Pinecone | Qdrant | Weaviate |
|---------|--------|----------|--------|----------|
| **Max scale** | Billions | Millions | Millions | Millions |
| **Index types** | 10+ | Proprietary | HNSW | HNSW |
| **GPU support** | Yes | No | No | No |
| **Distributed** | Yes (native) | Managed | Raft | Raft |
| **Disk index** | DiskANN | No | mmap | No |
| **Self-hosted** | Yes | No | Yes | Yes |

## Summary

Milvus is the choice for billion-scale vector search. Its distributed architecture with disaggregated storage and compute, multiple index types, and GPU support make it the most powerful open-source vector database. Use it when Qdrant or Weaviate hit their scaling limits, or when you need GPU-accelerated search.
