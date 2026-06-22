# Module 34: Pinecone

## Introduction

Pinecone is a fully managed vector database designed for simplicity. No infrastructure to manage, no index tuning, no capacity planning. It's the fastest way to add vector search to an application.

## Core Concepts

### Architecture

Pinecone is cloud-native and serverless. You create an index, upsert vectors, and query. The infrastructure is fully abstracted.

```javascript
const { Pinecone } = require('@pinecone-database/pinecone');
const pc = new Pinecone({ apiKey: 'your-api-key' });

// Create index
await pc.createIndex({
  name: 'products',
  dimension: 1536,        // must match your embedding model
  metric: 'cosine',       // cosine, euclidean, or dotproduct
  spec: { serverless: { cloud: 'aws', region: 'us-east-1' } }
});

const index = pc.index('products');
```

### Upsert Vectors

```javascript
const { OpenAI } = require('openai');
const openai = new OpenAI();

async function embedText(text) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text
  });
  return response.data[0].embedding;
}

// Upsert product embeddings
const products = [
  { id: 'prod_1', text: 'Wireless noise-cancelling headphones', category: 'electronics', price: 299 },
  { id: 'prod_2', text: 'Ergonomic mechanical keyboard', category: 'electronics', price: 149 },
  { id: 'prod_3', text: 'Organic cotton t-shirt', category: 'clothing', price: 29 }
];

const vectors = await Promise.all(products.map(async p => ({
  id: p.id,
  values: await embedText(p.text),
  metadata: { category: p.category, price: p.price, text: p.text }
})));

await index.upsert(vectors);
```

### Query

```javascript
async function searchProducts(query, filters = {}) {
  const queryVector = await embedText(query);
  
  const results = await index.query({
    vector: queryVector,
    topK: 10,
    includeMetadata: true,
    filter: filters  // metadata filtering
  });
  
  return results.matches.map(m => ({
    id: m.id,
    score: m.score,
    ...m.metadata
  }));
}

// Semantic search
const results = await searchProducts('something to listen to music');
// Returns headphones (semantically similar even without keyword match)

// With metadata filter
const filtered = await searchProducts('tech accessories', {
  category: { $eq: 'electronics' },
  price: { $lte: 200 }
});
```

### Namespaces

```javascript
// Partition data within an index
const nsProducts = index.namespace('products');
const nsArticles = index.namespace('articles');

await nsProducts.upsert(productVectors);
await nsArticles.upsert(articleVectors);

// Queries only search within the specified namespace
const results = await nsProducts.query({ vector: queryVec, topK: 5 });
```

## Building a RAG System with Pinecone

```javascript
async function ragAnswer(question) {
  // 1. Embed the question
  const queryVec = await embedText(question);
  
  // 2. Search for relevant documents
  const searchResults = await index.query({
    vector: queryVec,
    topK: 5,
    includeMetadata: true
  });
  
  // 3. Build context from results
  const context = searchResults.matches
    .map(m => m.metadata.text)
    .join('\n\n');
  
  // 4. Generate answer with context
  const completion = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: `Answer based on this context:\n${context}` },
      { role: 'user', content: question }
    ]
  });
  
  return {
    answer: completion.choices[0].message.content,
    sources: searchResults.matches.map(m => m.id)
  };
}
```

## Pinecone Pricing Considerations

- **Serverless**: Pay per query and storage (cheapest for variable workloads)
- **Pod-based**: Dedicated infrastructure (predictable performance)
- Free tier: 1 index, 100K vectors

## Common Mistakes

1. **Wrong dimension** — must match your embedding model (OpenAI text-embedding-3-small = 1536)
2. **Not using namespaces** — mixing unrelated data in one index hurts relevance
3. **Metadata too large** — keep metadata small; store full documents elsewhere
4. **Not batching upserts** — upsert in batches of 100-1000 for throughput

## Summary

Pinecone is the simplest path to production vector search. Zero infrastructure, clean API, and managed scaling. Ideal for teams that want vector search without managing vector database infrastructure.
