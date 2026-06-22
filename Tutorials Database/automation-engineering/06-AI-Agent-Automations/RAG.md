# Retrieval Augmented Generation (RAG)

## The Problem RAG Solves

LLMs have a knowledge cutoff. They don't know about your company's internal docs, your product's current pricing, last week's meeting notes, or anything that happened after their training data was collected.

You have two options when an LLM needs specific knowledge:
1. **Fine-tuning**: Retrain/fine-tune the model on your data. Expensive, slow, rigid.
2. **RAG**: At query time, retrieve the relevant information and include it in the prompt. Cheap, fast, updatable.

RAG is almost always the right answer for knowledge-intensive applications.

```
Without RAG:
  User: "What is our refund policy for SaaS subscriptions?"
  LLM: "I don't have access to your specific company policies..." ❌

With RAG:
  User: "What is our refund policy for SaaS subscriptions?"
  System: [Retrieves relevant sections from company policy docs]
  LLM: "Based on your refund policy document, SaaS subscriptions can be
        refunded within 14 days if..." ✓
```

---

## How RAG Works: The Complete Picture

```
┌─────────────────────────────────────────────────────────────────┐
│                         RAG SYSTEM                              │
│                                                                 │
│  INDEXING (one-time, runs when docs are added)                 │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌───────────┐  │
│  │ Documents│──▶│  Chunk   │──▶│  Embed   │──▶│  Vector   │  │
│  │ (PDF,MD, │   │  Text    │   │  Each    │   │   Store   │  │
│  │  HTML)   │   │          │   │  Chunk   │   │ (Pinecone)│  │
│  └──────────┘   └──────────┘   └──────────┘   └───────────┘  │
│                                                                 │
│  QUERYING (runs on every user request)                         │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌───────────┐  │
│  │  User    │──▶│  Embed   │──▶│  Vector  │──▶│  Top-K   │  │
│  │  Query   │   │  Query   │   │  Search  │   │  Chunks  │  │
│  └──────────┘   └──────────┘   └──────────┘   └───────────┘  │
│                                                      │         │
│                                                      ▼         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  PROMPT = System Prompt + Retrieved Chunks + User Query  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                │                               │
│                                ▼                               │
│                         ┌──────────┐                           │
│                         │   LLM    │──▶ Grounded Answer        │
│                         └──────────┘                           │
└─────────────────────────────────────────────────────────────────┘
```

---

## What Are Embeddings?

An embedding is a vector (array of numbers) that represents the semantic meaning of text. The key insight: text with similar meanings gets similar vectors.

```javascript
// These would have very similar vectors (close in vector space):
"How do I cancel my subscription?"
"I want to stop my plan"
"Cancel account"

// These would have very different vectors:
"Cancel subscription"      → [0.23, -0.45, 0.78, ...] (1536 numbers)
"JavaScript async/await"  → [-0.67, 0.12, -0.34, ...] (1536 numbers)
```

Embedding models (text-embedding-3-small, text-embedding-ada-002) convert text to these vectors. The distance between vectors = semantic similarity.

```
Vector Space Visualization (simplified to 2D):
                    cancel subscription ●
                    stop my plan        ●
                    end account         ●

                                              ● javascript promises
                                              ● async programming
                                              ● node.js callbacks

The first three are clustered together. Far from the second cluster.
```

When you search, you embed the query and find the closest stored vectors. Those correspond to the most relevant documents.

---

## Vector Databases: Your Options

### Pinecone (Managed, Production-Ready)
- Fully managed, no infrastructure to run
- Scales to billions of vectors
- Built-in namespacing (separate knowledge bases per user/tenant)
- REST and gRPC APIs
- Cost: Free tier (100K vectors), then usage-based

```javascript
// Pinecone setup in Node.js
import { Pinecone } from '@pinecone-database/pinecone';

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

// Create an index
await pinecone.createIndex({
  name: 'knowledge-base',
  dimension: 1536,  // Match your embedding model's output dimension
  metric: 'cosine', // How similarity is calculated
  spec: {
    serverless: {
      cloud: 'aws',
      region: 'us-east-1'
    }
  }
});

const index = pinecone.index('knowledge-base');

// Upsert vectors
await index.upsert([
  {
    id: 'doc-1-chunk-0',
    values: embeddingVector,  // [0.23, -0.45, ...] from embedding model
    metadata: {
      text: 'The original chunk text',
      source: 'refund-policy.pdf',
      page: 3,
      chunk_index: 0
    }
  }
]);

// Query
const results = await index.query({
  vector: queryEmbedding,
  topK: 5,
  includeMetadata: true
});
```

### Qdrant (Self-Hosted or Cloud)
- Open source, run on your own infrastructure
- Full payload filtering (filter by metadata before similarity search)
- Docker deployment in minutes
- Great for on-premise requirements

```bash
# Start Qdrant locally
docker run -p 6333:6333 qdrant/qdrant
```

```javascript
// Qdrant Node.js client
import { QdrantClient } from '@qdrant/js-client-rest';

const client = new QdrantClient({ url: 'http://localhost:6333' });

// Create collection
await client.createCollection('knowledge-base', {
  vectors: {
    size: 1536,
    distance: 'Cosine'
  }
});

// Insert vectors
await client.upsert('knowledge-base', {
  wait: true,
  points: [
    {
      id: 1,
      vector: embeddingVector,
      payload: {
        text: 'chunk text here',
        source: 'document.pdf',
        metadata: { page: 1 }
      }
    }
  ]
});

// Search with filter
const results = await client.search('knowledge-base', {
  vector: queryEmbedding,
  limit: 5,
  filter: {
    must: [{ key: 'source', match: { value: 'refund-policy.pdf' } }]
  },
  with_payload: true
});
```

### Supabase pgvector (PostgreSQL-Based)
- Uses your existing PostgreSQL database
- SQL interface — query with WHERE clauses alongside vector search
- Great if you're already on Supabase
- Hybrid search (combine keyword + vector in one query)

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create a documents table
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  embedding VECTOR(1536),
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create index for fast similarity search
CREATE INDEX ON documents
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Insert a document
INSERT INTO documents (content, embedding, metadata)
VALUES (
  'Refunds are available within 14 days of purchase',
  '[0.23, -0.45, ...]'::vector,
  '{"source": "refund-policy", "section": "saas"}'
);

-- Search (hybrid: keyword + semantic)
SELECT content, metadata,
  1 - (embedding <=> '[query vector]'::vector) AS similarity
FROM documents
WHERE
  content ILIKE '%refund%'  -- keyword filter
  OR embedding <=> '[query vector]'::vector < 0.3  -- semantic similarity
ORDER BY embedding <=> '[query vector]'::vector
LIMIT 5;
```

---

## Chunking Strategies

Chunking is splitting your documents into pieces small enough to embed meaningfully. This is where most RAG systems fail — bad chunking = bad retrieval.

### Strategy 1: Fixed-Size Chunking (Simple, Often Good Enough)

Split every N characters/tokens with overlap:

```javascript
function fixedSizeChunker(text, chunkSize = 512, overlap = 50) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push({
      text: text.slice(start, end),
      startChar: start,
      endChar: end
    });
    start += chunkSize - overlap; // Overlap ensures no context is cut
  }

  return chunks;
}

// Usage
const chunks = fixedSizeChunker(documentText, 500, 50);
// Chunk 0: chars 0-500
// Chunk 1: chars 450-950  (50 char overlap with chunk 0)
// Chunk 2: chars 900-1400
// etc.
```

**Pros**: Simple, fast, predictable
**Cons**: Splits mid-sentence, mid-paragraph; loses context at boundaries

### Strategy 2: Recursive Character Chunking (LangChain's Default)

Try to split on natural boundaries (paragraphs, then sentences, then words):

```javascript
function recursiveChunker(text, maxSize = 500, overlap = 50) {
  // Try these separators in order
  const separators = ['\n\n', '\n', '. ', ', ', ' ', ''];

  function splitText(text, separatorIndex = 0) {
    if (text.length <= maxSize) return [text];
    if (separatorIndex >= separators.length) {
      // Last resort: hard split
      return [text.slice(0, maxSize)].concat(splitText(text.slice(maxSize - overlap), 0));
    }

    const sep = separators[separatorIndex];
    const parts = text.split(sep);

    const chunks = [];
    let current = '';

    for (const part of parts) {
      const candidate = current ? current + sep + part : part;
      if (candidate.length <= maxSize) {
        current = candidate;
      } else {
        if (current) chunks.push(current);
        if (part.length > maxSize) {
          // Part itself is too big — recurse
          chunks.push(...splitText(part, separatorIndex + 1));
          current = '';
        } else {
          current = part;
        }
      }
    }
    if (current) chunks.push(current);

    return chunks;
  }

  return splitText(text);
}
```

**Pros**: Respects natural text boundaries, produces semantically coherent chunks
**Cons**: Variable chunk sizes (harder to predict embedding costs)

### Strategy 3: Semantic Chunking (Best Quality, Slowest)

Embed every sentence, then group sentences with similar embeddings into chunks:

```javascript
async function semanticChunker(text, threshold = 0.8) {
  // Split into sentences first
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

  // Embed every sentence
  const embeddings = await Promise.all(
    sentences.map(s => embed(s))
  );

  // Group sentences where consecutive similarity > threshold
  const chunks = [];
  let currentChunk = [sentences[0]];

  for (let i = 1; i < sentences.length; i++) {
    const similarity = cosineSimilarity(embeddings[i-1], embeddings[i]);

    if (similarity >= threshold) {
      currentChunk.push(sentences[i]);
    } else {
      // Semantic break detected — start new chunk
      chunks.push(currentChunk.join(' '));
      currentChunk = [sentences[i]];
    }
  }
  if (currentChunk.length) chunks.push(currentChunk.join(' '));

  return chunks;
}
```

**Pros**: Chunks are semantically coherent — retrieval accuracy is significantly better
**Cons**: Expensive (N embedding calls just to chunk), complex to implement

---

## Retrieval Strategies

### Similarity Search (Basic)
Find the K most similar vectors to your query vector. Most vector DBs do this by default.

```javascript
const results = await vectorStore.similaritySearch(queryText, 5);
// Returns the 5 chunks most similar to the query
```

### MMR (Maximal Marginal Relevance)
Avoid returning 5 chunks that all say the same thing. MMR balances relevance with diversity:

```javascript
// MMR selects results that are both relevant AND different from each other
const results = await vectorStore.maxMarginalRelevanceSearch(queryText, {
  k: 5,          // Return 5 results
  fetchK: 20,    // Consider top 20 by similarity
  lambda: 0.5    // 0 = max diversity, 1 = max relevance
});
```

### Hybrid Search (Keyword + Semantic)
Combine BM25 keyword search with vector similarity. Best of both worlds:

```javascript
// With pgvector in Supabase:
const { data } = await supabase.rpc('hybrid_search', {
  query_text: userQuery,
  query_embedding: await embed(userQuery),
  match_count: 5,
  full_text_weight: 1.0,
  semantic_weight: 1.0,
  rrf_k: 50  // Reciprocal rank fusion parameter
});
```

Hybrid search significantly outperforms either approach alone, especially for:
- Short queries (keywords help when there's not much semantic signal)
- Technical terms that appear verbatim in documents
- Proper nouns (product names, person names)

---

## Implementation: Knowledge Base Q&A in n8n

Here's a complete RAG system in n8n. We'll build a customer support bot that answers questions using your documentation.

### Part 1: Indexing Pipeline (runs when docs are added)

```
[Google Drive Trigger: New File] 
  → [Download File]
  → [Extract Text]
  → [Chunk Text (Code Node)]
  → [Embed Chunks (OpenAI Embeddings)]
  → [Upsert to Pinecone]
  → [Log to Database]
```

**Code Node: Chunk Text**
```javascript
const text = $input.first().json.text;
const sourceFile = $input.first().json.fileName;

// Recursive chunker
function chunkText(text, maxChars = 500, overlap = 50) {
  const separators = ['\n\n', '\n', '. ', ' '];
  const chunks = [];
  let start = 0;

  // Simple sliding window with paragraph awareness
  const paragraphs = text.split('\n\n').filter(p => p.trim());
  let currentChunk = '';

  for (const para of paragraphs) {
    if ((currentChunk + '\n\n' + para).length <= maxChars) {
      currentChunk = currentChunk ? currentChunk + '\n\n' + para : para;
    } else {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = para;
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());

  return chunks.map((text, index) => ({
    text,
    chunk_index: index,
    source: sourceFile,
    char_count: text.length
  }));
}

const chunks = chunkText(text);
console.log(`Created ${chunks.length} chunks from ${sourceFile}`);

return chunks.map(chunk => ({ json: chunk }));
```

**The Pinecone Upsert step** uses n8n's built-in Pinecone node or an HTTP Request node hitting the Pinecone API. Each chunk becomes one vector with the metadata containing the original text (so you can retrieve it later).

### Part 2: Query Pipeline (runs on every user question)

```
[Chat Trigger / Webhook]
  → [Embed Query (OpenAI)]
  → [Query Pinecone (top 5)]
  → [Build RAG Prompt (Code Node)]
  → [LLM Call (OpenAI)]
  → [Return Answer]
```

**Code Node: Build RAG Prompt**
```javascript
const userQuery = $input.first().json.query;
const retrievedChunks = $input.first().json.matches; // From Pinecone

// Sort by similarity score
const sortedChunks = retrievedChunks
  .sort((a, b) => b.score - a.score)
  .filter(chunk => chunk.score > 0.75); // Only use high-confidence chunks

// Build context string
const context = sortedChunks
  .map((chunk, i) => `[Source ${i+1}: ${chunk.metadata.source}]\n${chunk.metadata.text}`)
  .join('\n\n---\n\n');

const systemPrompt = `You are a helpful customer support assistant.
Answer questions using ONLY the information in the provided context.
If the answer isn't in the context, say "I don't have information about that in my knowledge base."
Never make up information.

CONTEXT:
${context}`;

return [{
  json: {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userQuery }
    ],
    sources: sortedChunks.map(c => c.metadata.source),
    chunk_count: sortedChunks.length
  }
}];
```

In n8n, connect this to an OpenAI node in "Chat Completion" mode, passing `messages` as the input.

---

## RAG Quality Checklist

Before deploying a RAG system, verify:

**Indexing quality:**
- [ ] Chunks are semantically coherent (not cut mid-sentence)
- [ ] Chunk size is appropriate for your content (250-750 tokens is typical)
- [ ] Overlap is set (typically 10-20% of chunk size)
- [ ] Metadata includes source info for citations
- [ ] Re-indexing strategy is defined (what happens when docs are updated?)

**Retrieval quality:**
- [ ] Similarity threshold is calibrated (don't return low-confidence chunks)
- [ ] K is appropriate (3-7 is typical; too many = context overflow)
- [ ] Test with real user queries before deploying
- [ ] Measure retrieval precision (are the right chunks being returned?)

**Generation quality:**
- [ ] System prompt instructs the LLM to stay grounded in context
- [ ] LLM is told what to do when information is missing
- [ ] Citations/sources are included in responses
- [ ] Hallucination detection or human review for high-stakes answers

---

## Common Mistakes

### Mistake 1: Chunks too large or too small
- Too large (>1000 tokens): Dilutes the relevant signal with irrelevant content
- Too small (<100 tokens): Loses context, fragments ideas
- Sweet spot: 300-600 tokens with 10-15% overlap

### Mistake 2: Not enough context metadata
Always store: source document name, page/section number, creation date, and the original text. You need this to cite sources and to filter by document type/date.

### Mistake 3: Ignoring the similarity threshold
Returning chunks with 0.6 similarity when your best match is 0.95 means you're adding noise. Set a minimum similarity threshold.

### Mistake 4: Re-indexing strategy is afterthought
Documents change. You need a plan for updating vectors when source documents are modified or deleted.

---

## Further Reading

- [Pinecone Learning Center](https://www.pinecone.io/learn/) — excellent RAG tutorials
- [Qdrant Documentation](https://qdrant.tech/documentation/) — vector search concepts
- [Supabase pgvector Guide](https://supabase.com/docs/guides/database/extensions/pgvector) — SQL-based vectors
- [RAG Survey Paper](https://arxiv.org/abs/2312.10997) — comprehensive academic overview
- [n8n Vector Store Nodes](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.vectorstoreqrant/) — official n8n docs
