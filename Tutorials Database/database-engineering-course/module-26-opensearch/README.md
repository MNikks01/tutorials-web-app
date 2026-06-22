# Module 26: OpenSearch

## Introduction

OpenSearch is the open-source fork of Elasticsearch, created by AWS after Elastic changed Elasticsearch's license. It is API-compatible with Elasticsearch 7.x, which means everything you learned in Module 25 applies directly to OpenSearch.

## Why It Exists

In 2021, Elastic changed Elasticsearch's license from Apache 2.0 to SSPL (Server Side Public License), which prevents cloud providers from offering it as a managed service. AWS forked the last Apache-licensed version and created OpenSearch.

## Key Differences from Elasticsearch

| Feature | Elasticsearch | OpenSearch |
|---------|--------------|-----------|
| **License** | SSPL / Elastic License | Apache 2.0 |
| **Managed service** | Elastic Cloud | Amazon OpenSearch Service |
| **Security** | X-Pack (paid features) | Security plugin (free, built-in) |
| **Alerting** | X-Pack | Built-in |
| **API compatibility** | Latest ES API | ES 7.x compatible + extensions |
| **ML features** | Elastic ML | OpenSearch ML (k-NN, anomaly detection) |
| **Vector search** | Dense vector + kNN | k-NN plugin (HNSW, IVF, FAISS, nmslib) |

## When to Choose OpenSearch

- **AWS ecosystem**: OpenSearch is natively integrated with AWS services
- **Cost**: No license fees for security, alerting, and ML features
- **Vector search**: OpenSearch's k-NN plugin supports FAISS and nmslib backends, often outperforming Elasticsearch's vector search
- **Open-source commitment**: Apache 2.0 guarantees no license surprises

## Core Concepts

### OpenSearch with Node.js

```javascript
const { Client } = require('@opensearch-project/opensearch');

const client = new Client({
  node: 'https://search-my-domain.us-east-1.es.amazonaws.com',
  // For AWS: use AWS SDK for authentication
});

// API is identical to Elasticsearch
await client.index({
  index: 'products',
  id: 'prod_123',
  body: { name: 'Laptop', price: 999, category: 'electronics' }
});

const result = await client.search({
  index: 'products',
  body: {
    query: { match: { name: 'laptop' } }
  }
});
```

### k-NN Vector Search (AI-Ready)

```javascript
// Create index with k-NN vector field
await client.indices.create({
  index: 'product-vectors',
  body: {
    settings: { 'index.knn': true },
    mappings: {
      properties: {
        name: { type: 'text' },
        embedding: { type: 'knn_vector', dimension: 768, method: {
          name: 'hnsw', space_type: 'cosinesimil', engine: 'faiss'
        }}
      }
    }
  }
});

// Search by vector similarity
const results = await client.search({
  index: 'product-vectors',
  body: {
    query: {
      knn: { embedding: { vector: queryVector, k: 10 } }
    }
  }
});
```

## OpenSearch Dashboards

OpenSearch Dashboards (forked from Kibana) provides visualization, dashboard creation, and log exploration — functionally equivalent to Kibana for most use cases.

## Common Mistakes

1. **Assuming full ES 8.x compatibility** — OpenSearch is compatible with ES 7.x API
2. **Using Elasticsearch client library** — use the OpenSearch client for proper header handling
3. **Not leveraging built-in security** — OpenSearch includes free security features that require paid licenses in Elasticsearch

## Summary

OpenSearch is a drop-in replacement for Elasticsearch with an open-source license and additional features (free security, alerting, k-NN vector search). If you're on AWS or want an Apache 2.0 license, OpenSearch is the clear choice. If you need the latest Elasticsearch features (ESQL, ES|QL), stay with Elasticsearch.
