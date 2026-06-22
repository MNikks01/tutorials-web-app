# Module 58: AI and Vector Search Integration

## Introduction

Modern applications increasingly combine traditional databases with AI capabilities — embedding generation, semantic search, similarity matching, and LLM-powered features. This module covers integrating vector search into your existing database stack.

## Core Concepts

### The AI Data Pipeline

```mermaid
graph LR
    Data[Raw Data] --> Embed[Embedding Model]
    Embed --> Vectors[Vector Database]
    
    Query[User Query] --> QEmbed[Embed Query]
    QEmbed --> Search[Vector Search]
    Vectors --> Search
    Search --> Results[Ranked Results]
    Results --> LLM[LLM for Generation]
    LLM --> Response[Final Response]
```

### Generating Embeddings (Node.js)

```javascript
const OpenAI = require('openai');
const openai = new OpenAI();

// Generate embeddings for text
async function getEmbedding(text) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',  // 1536 dimensions
    input: text
  });
  return response.data[0].embedding;
}

// Batch embedding for efficiency
async function getEmbeddings(texts) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts  // Up to 2048 texts per request
  });
  return response.data.map(d => d.embedding);
}
```

### PostgreSQL with pgvector

```sql
-- Install pgvector extension
CREATE EXTENSION vector;

-- Create table with vector column
CREATE TABLE documents (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    embedding vector(1536),  -- OpenAI text-embedding-3-small dimension
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create HNSW index for fast similarity search
CREATE INDEX idx_documents_embedding ON documents 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Semantic search
SELECT id, title, content,
       1 - (embedding <=> $1::vector) AS similarity
FROM documents
WHERE metadata->>'category' = 'engineering'
ORDER BY embedding <=> $1::vector
LIMIT 10;
```

```javascript
// pgvector with Node.js
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function indexDocument(title, content, metadata) {
  const embedding = await getEmbedding(content);
  
  await pool.query(
    `INSERT INTO documents (title, content, embedding, metadata) 
     VALUES ($1, $2, $3::vector, $4)`,
    [title, content, JSON.stringify(embedding), metadata]
  );
}

async function semanticSearch(query, category = null, limit = 10) {
  const queryEmbedding = await getEmbedding(query);
  
  let sql = `
    SELECT id, title, content,
           1 - (embedding <=> $1::vector) AS similarity
    FROM documents
  `;
  const params = [JSON.stringify(queryEmbedding)];
  
  if (category) {
    sql += ` WHERE metadata->>'category' = $2`;
    params.push(category);
  }
  
  sql += ` ORDER BY embedding <=> $1::vector LIMIT $${params.length + 1}`;
  params.push(limit);
  
  const result = await pool.query(sql, params);
  return result.rows;
}
```

### Hybrid Search (Vector + Full-Text)

```javascript
// Combine semantic similarity with keyword matching
async function hybridSearch(query, limit = 10) {
  const queryEmbedding = await getEmbedding(query);
  
  const result = await pool.query(`
    WITH semantic AS (
      SELECT id, title, content,
             1 - (embedding <=> $1::vector) AS semantic_score
      FROM documents
      ORDER BY embedding <=> $1::vector
      LIMIT 50
    ),
    keyword AS (
      SELECT id,
             ts_rank(to_tsvector('english', content), plainto_tsquery('english', $2)) AS keyword_score
      FROM documents
      WHERE to_tsvector('english', content) @@ plainto_tsquery('english', $2)
    )
    SELECT s.id, s.title, s.content,
           s.semantic_score,
           COALESCE(k.keyword_score, 0) AS keyword_score,
           (0.7 * s.semantic_score + 0.3 * COALESCE(k.keyword_score, 0)) AS combined_score
    FROM semantic s
    LEFT JOIN keyword k ON s.id = k.id
    ORDER BY combined_score DESC
    LIMIT $3
  `, [JSON.stringify(queryEmbedding), query, limit]);
  
  return result.rows;
}
```

### MongoDB Atlas Vector Search

```javascript
// MongoDB Atlas has built-in vector search
const pipeline = [
  {
    $vectorSearch: {
      index: 'vector_index',
      path: 'embedding',
      queryVector: await getEmbedding(query),
      numCandidates: 100,
      limit: 10,
      filter: { category: 'engineering' }
    }
  },
  {
    $project: {
      title: 1,
      content: 1,
      score: { $meta: 'vectorSearchScore' }
    }
  }
];

const results = await db.collection('documents').aggregate(pipeline).toArray();
```

## Production Use Cases

### Semantic Product Search

```javascript
// Replace keyword search with semantic search
app.get('/api/search', async (req, res) => {
  const { q, category, minPrice, maxPrice } = req.query;
  
  // Embed the search query
  const queryEmbedding = await getEmbedding(q);
  
  // Hybrid: vector similarity + metadata filters
  const results = await pool.query(`
    SELECT p.id, p.name, p.description, p.price, p.image_url,
           1 - (p.embedding <=> $1::vector) AS relevance
    FROM products p
    WHERE ($2::text IS NULL OR p.category = $2)
      AND ($3::numeric IS NULL OR p.price >= $3)
      AND ($4::numeric IS NULL OR p.price <= $4)
    ORDER BY p.embedding <=> $1::vector
    LIMIT 20
  `, [JSON.stringify(queryEmbedding), category, minPrice, maxPrice]);
  
  res.json(results.rows);
});
```

## Common Mistakes

1. **Not chunking long documents** — embeddings lose meaning beyond ~512 tokens
2. **Wrong distance metric** — cosine for normalized embeddings, L2 for raw
3. **No metadata filtering** — vector search without filters returns irrelevant results
4. **Embedding at query time without caching** — embeddings are expensive
5. **Using only vector search** — hybrid (vector + keyword) is usually better

## Summary

Vector search adds semantic understanding to your database. pgvector brings it to PostgreSQL (simplest to add to existing stack), MongoDB Atlas has built-in support, and dedicated vector databases (Pinecone, Qdrant) handle billion-scale. Hybrid search (vector + keyword) gives the best results. Always chunk long documents and use metadata filters.
