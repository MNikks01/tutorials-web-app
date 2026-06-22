# Module 36: Weaviate

## Introduction

Weaviate is an open-source vector database with built-in vectorization modules. Unlike Pinecone or Qdrant where you generate embeddings yourself, Weaviate can generate embeddings automatically using configured modules (OpenAI, Cohere, Hugging Face, etc.).

## Why Choose Weaviate

- **Auto-vectorization**: Built-in modules generate embeddings — no separate embedding pipeline
- **Multi-modal**: Supports text, images, and other data types
- **Hybrid search**: Combines vector search (BM25) with keyword search natively
- **GraphQL API**: Schema-aware, typed queries
- **Generative search**: Built-in RAG capabilities with generative modules

## Core Concepts

### Schema Definition

```javascript
const weaviate = require('weaviate-ts-client');

const client = weaviate.client({
  scheme: 'http',
  host: 'localhost:8080',
  headers: { 'X-OpenAI-Api-Key': process.env.OPENAI_API_KEY }
});

// Define class (collection) with auto-vectorization
await client.schema.classCreator().withClass({
  class: 'Document',
  vectorizer: 'text2vec-openai',  // auto-vectorize with OpenAI
  moduleConfig: {
    'text2vec-openai': { model: 'text-embedding-3-small' },
    'generative-openai': { model: 'gpt-4' }  // for RAG
  },
  properties: [
    { name: 'title', dataType: ['text'] },
    { name: 'content', dataType: ['text'] },
    { name: 'category', dataType: ['text'], tokenization: 'field' },
    { name: 'date', dataType: ['date'] }
  ]
}).do();
```

### Adding Data (Auto-Vectorized)

```javascript
// Just add text — Weaviate generates embeddings automatically
await client.data.creator()
  .withClassName('Document')
  .withProperties({
    title: 'PostgreSQL MVCC Explained',
    content: 'Multi-Version Concurrency Control in PostgreSQL works by...',
    category: 'database',
    date: '2024-01-15T00:00:00Z'
  })
  .do();
```

### Hybrid Search

```javascript
// Combines vector (semantic) + keyword (BM25) search
const result = await client.graphql.get()
  .withClassName('Document')
  .withHybrid({
    query: 'database concurrency control',
    alpha: 0.75  // 0 = pure keyword, 1 = pure vector, 0.75 = mostly vector
  })
  .withFields('title content category _additional { score }')
  .withLimit(10)
  .do();
```

### Generative Search (Built-in RAG)

```javascript
// Search + generate an answer in one query
const result = await client.graphql.get()
  .withClassName('Document')
  .withNearText({ concepts: ['how does PostgreSQL handle concurrent writes'] })
  .withGenerate({
    singleResult: 'Summarize this document in 2 sentences: {content}',
    groupedResult: 'Based on these documents, explain PostgreSQL concurrency.'
  })
  .withFields('title content')
  .withLimit(5)
  .do();
// Returns: search results + AI-generated summary
```

## Running Weaviate

```bash
docker run -d -p 8080:8080 -p 50051:50051 \
  -e OPENAI_APIKEY=$OPENAI_API_KEY \
  -e ENABLE_MODULES='text2vec-openai,generative-openai' \
  -e DEFAULT_VECTORIZER_MODULE='text2vec-openai' \
  semitechnologies/weaviate
```

## Weaviate vs Other Vector DBs

| Feature | Weaviate | Pinecone | Qdrant |
|---------|----------|----------|--------|
| **Auto-vectorization** | Yes (modules) | No | No |
| **Hybrid search** | Native | Basic | Manual |
| **Built-in RAG** | Yes (generative modules) | No | No |
| **API** | GraphQL + REST | REST | REST + gRPC |
| **Multi-modal** | Yes | No | Limited |
| **Self-hosted** | Yes | No | Yes |

## Summary

Weaviate's killer feature is auto-vectorization and built-in generative modules. If you want RAG without managing an embedding pipeline, Weaviate is the most integrated option. Its hybrid search combining BM25 with vector similarity often produces better results than pure vector search.
