# Module 59: RAG Systems (Retrieval-Augmented Generation)

## Introduction

RAG combines vector databases with LLMs to build AI applications that answer questions using your own data — not the LLM's training data. It's the most practical way to build AI-powered features like chatbots, knowledge bases, and document Q&A.

## Why It Exists

LLMs have knowledge cutoffs and hallucinate. RAG solves both: retrieve relevant context from your database, feed it to the LLM, and get accurate answers grounded in your data.

## Core Concepts

### RAG Architecture

```mermaid
graph TD
    subgraph "Ingestion Pipeline"
        Docs[Documents] --> Chunk[Chunk Text]
        Chunk --> Embed1[Generate Embeddings]
        Embed1 --> Store[Store in Vector DB]
    end
    
    subgraph "Query Pipeline"
        Query[User Question] --> Embed2[Embed Question]
        Embed2 --> Search[Vector Search]
        Store --> Search
        Search --> Context[Top-K Documents]
        Context --> Prompt[Build Prompt]
        Query --> Prompt
        Prompt --> LLM[LLM Generation]
        LLM --> Answer[Answer with Citations]
    end
```

### Complete RAG Implementation (Node.js)

```javascript
const OpenAI = require('openai');
const { Pool } = require('pg');
const { RecursiveCharacterTextSplitter } = require('langchain/text_splitter');

const openai = new OpenAI();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// --- INGESTION ---

// 1. Chunk documents
function chunkDocument(text, metadata) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,          // ~500 characters per chunk
    chunkOverlap: 50,        // 50 char overlap between chunks
    separators: ['\n\n', '\n', '. ', ' ']
  });
  
  const chunks = splitter.splitText(text);
  return chunks.map((chunk, i) => ({
    content: chunk,
    metadata: { ...metadata, chunkIndex: i }
  }));
}

// 2. Embed and store
async function ingestDocument(title, content, source) {
  const chunks = chunkDocument(content, { title, source });
  
  // Batch embed
  const embeddings = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: chunks.map(c => c.content)
  });
  
  // Store in PostgreSQL with pgvector
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (let i = 0; i < chunks.length; i++) {
      await client.query(
        `INSERT INTO document_chunks (content, embedding, metadata)
         VALUES ($1, $2::vector, $3)`,
        [chunks[i].content, JSON.stringify(embeddings.data[i].embedding), chunks[i].metadata]
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// --- RETRIEVAL ---

async function retrieveContext(query, limit = 5) {
  const queryEmbedding = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: query
  });
  
  const result = await pool.query(`
    SELECT content, metadata,
           1 - (embedding <=> $1::vector) AS similarity
    FROM document_chunks
    ORDER BY embedding <=> $1::vector
    LIMIT $2
  `, [JSON.stringify(queryEmbedding.data[0].embedding), limit]);
  
  return result.rows;
}

// --- GENERATION ---

async function ragQuery(question) {
  // 1. Retrieve relevant chunks
  const context = await retrieveContext(question);
  
  // 2. Build prompt with context
  const contextText = context
    .map((c, i) => `[${i + 1}] (${c.metadata.title}): ${c.content}`)
    .join('\n\n');
  
  // 3. Generate answer
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: `You are a helpful assistant. Answer questions based ONLY on the provided context.
If the context doesn't contain enough information, say so. Cite sources using [1], [2], etc.`
      },
      {
        role: 'user',
        content: `Context:\n${contextText}\n\nQuestion: ${question}`
      }
    ],
    temperature: 0.1  // Low temperature for factual answers
  });
  
  return {
    answer: response.choices[0].message.content,
    sources: context.map(c => ({
      title: c.metadata.title,
      source: c.metadata.source,
      similarity: c.similarity
    }))
  };
}
```

### RAG API Endpoint

```javascript
// Express.js API
app.post('/api/ask', async (req, res) => {
  const { question } = req.body;
  
  if (!question || question.length > 500) {
    return res.status(400).json({ error: 'Invalid question' });
  }
  
  try {
    const result = await ragQuery(question);
    res.json(result);
  } catch (error) {
    console.error('RAG query failed:', error);
    res.status(500).json({ error: 'Failed to process question' });
  }
});

// Streaming response for better UX
app.post('/api/ask/stream', async (req, res) => {
  const { question } = req.body;
  const context = await retrieveContext(question);
  
  const contextText = context
    .map((c, i) => `[${i + 1}] (${c.metadata.title}): ${c.content}`)
    .join('\n\n');
  
  res.setHeader('Content-Type', 'text/event-stream');
  
  const stream = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: 'Answer based only on the provided context. Cite sources.' },
      { role: 'user', content: `Context:\n${contextText}\n\nQuestion: ${question}` }
    ],
    stream: true
  });
  
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) {
      res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }
  }
  
  // Send sources at the end
  res.write(`data: ${JSON.stringify({ sources: context.map(c => c.metadata) })}\n\n`);
  res.write('data: [DONE]\n\n');
  res.end();
});
```

### Advanced RAG Patterns

#### 1. Contextual Compression

```javascript
// Re-rank retrieved chunks to improve relevance
async function rerankChunks(query, chunks) {
  // Use the LLM to score relevance (or use a dedicated reranker like Cohere)
  const scored = await Promise.all(chunks.map(async (chunk) => {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{
        role: 'user',
        content: `Rate 0-10 how relevant this text is to the question.
Question: ${query}
Text: ${chunk.content}
Reply with just the number.`
      }],
      max_tokens: 5
    });
    return { ...chunk, relevanceScore: parseInt(response.choices[0].message.content) };
  }));
  
  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore).slice(0, 3);
}
```

#### 2. Multi-Query RAG

```javascript
// Generate multiple search queries to improve recall
async function multiQueryRetrieve(question) {
  // Generate alternative queries
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{
      role: 'user',
      content: `Generate 3 different search queries for: "${question}"
Return as JSON array of strings.`
    }],
    response_format: { type: 'json_object' }
  });
  
  const queries = JSON.parse(response.choices[0].message.content).queries;
  queries.push(question); // Include original
  
  // Retrieve for all queries and deduplicate
  const allChunks = new Map();
  for (const q of queries) {
    const chunks = await retrieveContext(q, 3);
    for (const chunk of chunks) {
      const key = chunk.content.substring(0, 100);
      if (!allChunks.has(key) || chunk.similarity > allChunks.get(key).similarity) {
        allChunks.set(key, chunk);
      }
    }
  }
  
  return Array.from(allChunks.values())
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);
}
```

## Common Mistakes

1. **Chunks too large** — LLM context gets diluted with irrelevant text
2. **Chunks too small** — loses context needed for understanding
3. **No overlap between chunks** — information at chunk boundaries gets lost
4. **Not including metadata** — can't filter or cite sources
5. **Using RAG for everything** — some questions are better answered by the LLM directly

## Best Practices

1. Chunk size 300-500 tokens with 50-100 token overlap
2. Include metadata (source, title, page, date) with every chunk
3. Use hybrid search (vector + keyword) for better recall
4. Re-rank results before sending to LLM
5. Include "I don't know" instruction in system prompt
6. Stream responses for better UX
7. Cache embeddings for repeated queries
8. Monitor retrieval quality (relevance of retrieved chunks)

## Summary

RAG = retrieve relevant context from your database + feed it to an LLM for generation. The pipeline: ingest (chunk → embed → store), retrieve (embed query → vector search → top-K), generate (context + question → LLM → answer with citations). Use pgvector for simplicity, dedicated vector DBs for scale. Chunk wisely, search hybrid, and always include source citations.
