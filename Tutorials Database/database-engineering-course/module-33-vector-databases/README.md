# Module 33: Vector Databases

## Introduction

Vector databases store and search high-dimensional vectors — numerical representations of data (text, images, audio) called **embeddings**. They power AI applications: semantic search, recommendation systems, RAG (Retrieval-Augmented Generation), and AI agent memory.

## Why It Exists

Traditional databases search by exact match or pattern match. But "find documents similar to this query" requires understanding meaning, not just keywords. Embeddings capture semantic meaning as vectors, and vector databases find the nearest vectors efficiently.

## Problem It Solves

```
Traditional search: "How to fix Node.js memory leak"
→ Keyword match: finds documents containing these exact words

Semantic search: "How to fix Node.js memory leak"
→ Vector similarity: also finds documents about:
  - "Debugging heap exhaustion in Express applications"
  - "Preventing buffer overflow in V8"
  - "Memory profiling with Chrome DevTools"
```

## Internal Architecture

```mermaid
graph TD
    subgraph "Vector Database Pipeline"
        Doc[Document/Text] --> Embed[Embedding Model - OpenAI, Cohere, etc.]
        Embed --> Vec["Vector [0.12, -0.34, 0.56, ..., 0.78] (768-1536 dims)"]
        Vec --> Index[Vector Index - HNSW, IVF, etc.]
        Index --> Storage[Vector Storage + Metadata]
    end
    
    subgraph "Query Pipeline"
        Query[Search Query] --> QEmbed[Same Embedding Model]
        QEmbed --> QVec[Query Vector]
        QVec --> ANN[ANN Search in Index]
        ANN --> Results[Top-K Nearest Vectors]
    end
```

## Core Concepts

### Embeddings

An embedding is a dense vector that captures the semantic meaning of data:

```javascript
const { OpenAI } = require('openai');
const openai = new OpenAI();

// Generate embedding for text
const response = await openai.embeddings.create({
  model: 'text-embedding-3-small',
  input: 'How to fix a Node.js memory leak'
});

const embedding = response.data[0].embedding;
// [0.0123, -0.0456, 0.0789, ..., -0.0234]  (1536 dimensions)
```

**Key property**: Semantically similar texts produce vectors that are close together in the vector space.

### Distance Metrics

| Metric | Formula | Range | Use Case |
|--------|---------|-------|----------|
| **Cosine Similarity** | cos(θ) = A·B / (‖A‖×‖B‖) | [-1, 1] | Text similarity (most common) |
| **Euclidean (L2)** | √Σ(a_i - b_i)² | [0, ∞) | When magnitude matters |
| **Dot Product** | Σ(a_i × b_i) | (-∞, ∞) | Normalized vectors (equivalent to cosine) |

### ANN (Approximate Nearest Neighbor) Algorithms

Exact nearest neighbor search is O(n) — scan every vector. ANN algorithms trade accuracy for speed:

#### HNSW (Hierarchical Navigable Small World)

```mermaid
graph TD
    subgraph "HNSW Layers"
        L2["Layer 2 (sparse): Few nodes, long-range connections"]
        L1["Layer 1 (medium): More nodes, medium connections"]
        L0["Layer 0 (dense): All nodes, short-range connections"]
    end
    
    L2 --> L1
    L1 --> L0
```

**How it works:**
1. Start at the top layer (sparse, few nodes)
2. Greedily navigate to the nearest node at each layer
3. Drop down to the next layer and refine
4. At the bottom layer (all nodes), find the k nearest neighbors

**Trade-offs:**
- Build time: O(n log n)
- Query time: O(log n)
- Memory: High (stores graph structure)
- Accuracy: 95-99% recall typically

#### IVF (Inverted File Index)

```mermaid
graph TD
    Vectors["All Vectors"] --> Cluster["K-means Clustering"]
    Cluster --> C1["Cluster 1: Vectors about code"]
    Cluster --> C2["Cluster 2: Vectors about food"]
    Cluster --> C3["Cluster 3: Vectors about sports"]
    
    Query["Query Vector"] --> Probe["Probe nearest clusters"]
    Probe --> C1
    Probe --> C3
```

Only search the nearest clusters instead of all vectors. `nprobe` controls how many clusters to search (more = more accurate, slower).

#### Product Quantization (PQ)

Compress vectors from 1536 × 4 bytes = 6KB to ~64 bytes per vector. Trades accuracy for memory and speed. Often combined with IVF: IVF-PQ.

### Metadata Filtering

Vector databases support filtering alongside similarity search:

```javascript
// Find vectors similar to the query AND matching metadata filters
const results = await vectorDB.query({
  vector: queryEmbedding,
  topK: 10,
  filter: {
    category: 'engineering',
    date: { $gte: '2024-01-01' },
    language: 'en'
  }
});
```

### Hybrid Search

Combine vector similarity with keyword search:

```
Score = α × vector_similarity + (1-α) × keyword_relevance
```

## Vector Database Landscape

| Database | Type | Index | Hosting | Notable Feature |
|----------|------|-------|---------|----------------|
| **Pinecone** | Cloud-native | Proprietary | Managed only | Simplest API |
| **Qdrant** | Open-source | HNSW | Self-hosted or cloud | Rich filtering |
| **Weaviate** | Open-source | HNSW | Self-hosted or cloud | Multi-modal, modules |
| **Milvus** | Open-source | IVF, HNSW, DiskANN | Self-hosted or Zilliz | Billion-scale |
| **Chroma** | Open-source | HNSW | Embedded/self-hosted | Simplest for prototyping |
| **pgvector** | PostgreSQL extension | IVF, HNSW | Any PostgreSQL host | No separate database |

## Production Use Cases

### RAG (Retrieval-Augmented Generation)

```mermaid
graph LR
    Query[User Question] --> Embed[Embed Question]
    Embed --> Search[Vector Search]
    Search --> Context[Relevant Documents]
    Context --> LLM[LLM + Context + Question]
    LLM --> Answer[Grounded Answer]
```

### AI Agent Memory

```javascript
// Store conversation history as vectors
await vectorDB.upsert({
  id: `memory_${Date.now()}`,
  vector: await embed(conversation.summary),
  metadata: {
    userId: 'user_123',
    topic: 'database_design',
    timestamp: Date.now(),
    content: conversation.summary
  }
});

// Retrieve relevant past conversations
const memories = await vectorDB.query({
  vector: await embed(currentQuestion),
  topK: 5,
  filter: { userId: 'user_123' }
});
```

## Common Mistakes

1. **Wrong embedding model** — using a general model for domain-specific content
2. **Not chunking documents** — embedding entire documents loses detail; chunk into 200-500 token segments
3. **Ignoring metadata filtering** — vector search alone returns semantically similar but irrelevant results
4. **Not evaluating recall** — ANN is approximate; measure how many true nearest neighbors you find

## Best Practices

1. Choose the embedding model based on your data type and domain
2. Chunk documents into 200-500 tokens with overlap
3. Store metadata alongside vectors for filtering
4. Use hybrid search (vector + keyword) for better relevance
5. Start with pgvector if you already use PostgreSQL
6. Evaluate recall vs latency for your ANN index parameters

## Interview Questions

1. **Q: What is a vector database and how does it differ from a traditional database?**
   A: A vector database stores high-dimensional vectors (embeddings) and provides efficient similarity search using ANN algorithms like HNSW or IVF. Traditional databases search by exact match or pattern; vector databases find the nearest vectors by distance (cosine, euclidean). This enables semantic search — finding results by meaning rather than keywords.

2. **Q: Explain HNSW and why it's used for vector search.**
   A: HNSW (Hierarchical Navigable Small World) is a graph-based ANN algorithm. It builds a multi-layer graph where upper layers have sparse, long-range connections and lower layers have dense, short-range connections. Search starts at the top and greedily navigates down. It achieves O(log n) query time with 95-99% recall. The trade-off is high memory usage for storing the graph structure.

## Summary

Vector databases are the data infrastructure layer for AI applications. They bridge the gap between embedding models (which convert data to vectors) and applications (which need to find similar data quickly). Understanding embeddings, distance metrics, ANN algorithms, and chunking strategies is essential for building RAG systems, semantic search, and AI agent memory.
