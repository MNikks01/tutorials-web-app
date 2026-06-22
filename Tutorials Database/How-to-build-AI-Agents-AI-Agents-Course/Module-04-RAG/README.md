# Module 4 -- Retrieval-Augmented Generation (RAG)

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1 (AI Foundations), Module 2 (LLM Fundamentals), Module 3 (Prompt Engineering)
> **Duration:** ~60 hours of study + projects
> **Goal:** Master the complete RAG pipeline -- from document ingestion to production deployment -- and become hireable as an AI engineer. RAG is the #1 skill companies look for when hiring AI engineers in 2026.

---

## Why This Module Matters More Than Any Other

RAG is not just another technique. It is the bridge between "cool demo" and "production AI
system that a company will pay for." Here is the reality of the AI engineering job market:

- 80%+ of enterprise AI applications use RAG in some form
- "RAG Engineer" or "AI Engineer with RAG experience" appears in nearly every AI job posting
- RAG is the most commonly tested topic in AI engineering interviews
- A well-built RAG system can turn a $20/month ChatGPT wrapper into a $50K/month SaaS product

If you learn only one thing from this entire course, make it RAG.

---

## Table of Contents

1. [What is RAG](#1-what-is-rag)
2. [Document Processing](#2-document-processing)
3. [Chunking Strategies](#3-chunking-strategies)
4. [Embeddings for RAG](#4-embeddings-for-rag)
5. [Vector Databases](#5-vector-databases)
6. [Indexing and Retrieval](#6-indexing-and-retrieval)
7. [Hybrid Search](#7-hybrid-search)
8. [Re-ranking](#8-re-ranking)
9. [Query Enhancement](#9-query-enhancement)
10. [Advanced RAG Patterns](#10-advanced-rag-patterns)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. What is RAG

### The Core Problem

LLMs are powerful but fundamentally limited in three ways:

1. **Knowledge cutoff.** GPT-4o's training data stops at a point in time. It does not know
   about your company's internal documentation, your product changelog from last week, or
   the research paper published yesterday.

2. **Hallucination.** When an LLM does not know something, it does not say "I don't know."
   It fabricates a plausible-sounding answer. In production, this is catastrophic -- imagine
   a customer support bot confidently quoting a refund policy that does not exist.

3. **Context window limits.** Even with 128K or 1M token context windows, you cannot stuff
   your entire knowledge base into every prompt. At $2.50/M input tokens (GPT-4o), sending
   100K tokens per query costs $0.25 per request. At 1000 requests/day, that is $250/day
   just in input tokens.

RAG solves all three problems simultaneously.

### The Retrieve-Then-Generate Pattern

RAG follows a deceptively simple two-step pattern:

```
Step 1: RETRIEVE  -- Find the most relevant documents/passages for the user's question
Step 2: GENERATE  -- Feed those passages to the LLM as context, then generate an answer
```

Think of it like a developer using Stack Overflow. When you hit a bug, you do not try to
recall the answer from memory. You search Stack Overflow, find the relevant answer, read it,
then apply that knowledge to your specific situation. RAG makes LLMs work the same way.

```
                        THE RAG PATTERN
                        ==============

  User Question                         Knowledge Base
  "What is our refund policy?"          (Docs, PDFs, wikis, DBs)
        |                                       |
        v                                       v
  +------------------+              +---------------------+
  |  Query Processing |              | Document Processing |
  |  (embed, expand,  |              | (chunk, embed,      |
  |   decompose)      |              |  index -- done once) |
  +--------+---------+              +----------+----------+
           |                                    |
           v                                    v
  +-----------------------------------------------+
  |              VECTOR DATABASE                    |
  |  "Find the 5 most similar chunks to this query"|
  |  Cosine similarity / ANN search                |
  +----------------------+------------------------+
                         |
              Top-K relevant chunks
                         |
                         v
  +-----------------------------------------------+
  |               LLM GENERATION                   |
  |  System: "Answer using ONLY these sources..."  |
  |  Context: [chunk1, chunk2, chunk3, chunk4, chunk5]|
  |  User: "What is our refund policy?"            |
  +----------------------+------------------------+
                         |
                         v
          "Our refund policy allows returns
           within 30 days of purchase [Source: 
           refund-policy.pdf, page 3]..."
```

### RAG vs Fine-Tuning: The Decision Framework

This is one of the most common interview questions. Here is the definitive framework:

```
+-------------------+---------------------------+---------------------------+
| Factor            | RAG                       | Fine-Tuning               |
+-------------------+---------------------------+---------------------------+
| Knowledge update  | Real-time (update docs)   | Requires retraining       |
| Cost              | Low (embedding + retrieval)| High ($$$$ GPU hours)    |
| Accuracy          | High (grounded in sources)| Can hallucinate patterns  |
| Latency           | Higher (retrieval step)   | Lower (no retrieval)      |
| Transparency      | High (cite sources)       | Black box                 |
| Data privacy      | Docs stay in your infra   | Data enters training set  |
| Best for          | Knowledge Q&A, search,    | Style/tone changes,       |
|                   | document analysis         | domain-specific language  |
+-------------------+---------------------------+---------------------------+

DECISION TREE:

Does the knowledge change frequently?
  YES --> RAG
  NO  --> Do you need source citations?
            YES --> RAG
            NO  --> Is it about WHAT the model knows or HOW it responds?
                      WHAT (facts, data) --> RAG
                      HOW (style, format) --> Fine-tuning
                      BOTH --> RAG + Fine-tuning (hybrid)
```

**Web Dev Analogy:** RAG is like adding a search API to your app. Fine-tuning is like
rewriting the app in a different framework. Most of the time, you just need a better search.

### When RAG is NOT the Answer

RAG is not a silver bullet. Do not use it when:

- The task is about reasoning style, not knowledge (use fine-tuning or prompting)
- The answer requires synthesizing 100+ documents simultaneously (use map-reduce)
- Real-time data is needed with sub-second freshness (use live API calls)
- The knowledge base is tiny (< 10 documents) -- just put it in the context window

---

## 2. Document Processing

### The Ingestion Pipeline

Before you can retrieve anything, you need to process your documents. This is the most
underrated part of RAG -- garbage in, garbage out applies here more than anywhere.

```
                    DOCUMENT INGESTION PIPELINE
                    ===========================

  Raw Documents                        Processing Steps
  +----------+                        
  | PDF      |--+                     1. LOAD: Extract raw text
  | HTML     |--+---> [ Loader ] ---> 2. CLEAN: Remove noise
  | Markdown |--+        |           3. EXTRACT METADATA: titles, dates, authors
  | Code     |--+        |           4. CHUNK: Split into passages
  | CSV/JSON |--+        v           5. EMBED: Convert to vectors
  | Docx     |--+   [ Cleaner ]      6. STORE: Index in vector DB
  +----------+        |
                       v
                 [ Metadata 
                   Extractor ]
                       |
                       v
                 [ Chunker ] -----> [ Embedder ] -----> [ Vector DB ]
```

### Loading Documents

Each document type requires a different loading strategy:

**PDFs** -- The most common and most problematic format:
- Simple PDFs: Use `pdf-parse` for text extraction
- Scanned PDFs: Require OCR (Tesseract or cloud OCR APIs)
- Complex PDFs with tables: Use `unstructured` or specialized table extractors
- PDFs with images: Extract images separately, use vision models for descriptions

**HTML** -- Web pages and documentation:
- Strip tags, scripts, styles, and navigation
- Preserve semantic structure (headings, lists, tables)
- Handle encoding issues (UTF-8, entities)
- Consider using `mozilla/readability` for article extraction

**Markdown** -- Common for technical docs:
- Preserve code blocks (they have different semantic meaning)
- Parse frontmatter for metadata (YAML headers)
- Handle nested lists and tables

**Code** -- Source code files:
- Preserve language-specific structure
- Extract function/class signatures as metadata
- Keep docstrings and comments as context
- Consider using AST parsing for intelligent splitting

**Structured Data** (CSV, JSON, databases):
- Convert rows/objects into natural language descriptions
- Include column names and context
- Group related records together

### Cleaning Documents

Raw extracted text is messy. Clean it:

```
Common cleaning steps:
  1. Remove excessive whitespace and newlines
  2. Fix encoding issues (smart quotes, em dashes, etc.)
  3. Remove headers/footers that repeat on every page
  4. Remove page numbers
  5. Merge hyphenated words split across lines
  6. Normalize Unicode characters
  7. Remove or replace special characters that break embeddings
  8. Strip boilerplate (copyright notices, disclaimers)
```

### Metadata Extraction

Metadata is the secret weapon of production RAG. It enables filtering, citation, and
access control:

```typescript
interface DocumentMetadata {
  // Identity
  source: string;          // "company-handbook.pdf"
  sourceType: string;      // "pdf" | "html" | "markdown"
  url?: string;            // Original URL if web-sourced
  
  // Content
  title: string;           // Extracted or inferred title
  author?: string;         // Document author
  section?: string;        // Which section/chapter
  pageNumber?: number;     // For PDFs
  
  // Temporal
  createdAt: Date;         // When the document was created
  updatedAt: Date;         // Last modification date
  ingestedAt: Date;        // When we processed it
  
  // Access Control
  department?: string;     // "engineering" | "sales" | "hr"
  accessLevel?: string;    // "public" | "internal" | "confidential"
  
  // RAG-specific
  chunkIndex: number;      // Position of this chunk in the document
  totalChunks: number;     // Total chunks from this document
  tokenCount: number;      // Tokens in this chunk
}
```

---

## 3. Chunking Strategies

### Why Chunking Matters

Chunking is the process of splitting documents into smaller passages that will be embedded
and stored individually. This is the single most impactful design decision in a RAG pipeline.

Bad chunking = bad retrieval = bad answers, no matter how good your embedding model or LLM is.

```
                     WHY CHUNKING MATTERS
                     ====================

  Too Large Chunks (2000+ tokens):          Too Small Chunks (< 100 tokens):
  +----------------------------------+      +----------+
  | Contains the answer but also     |      | Missing  |
  | lots of irrelevant text that     |      | context  |
  | dilutes the embedding and        |      +----------+
  | confuses the LLM. The embedding  |      
  | represents the "average" of all  |      The chunk "Returns are processed
  | the content, not the specific    |      within 5-7 business days" loses
  | relevant part.                   |      its meaning without "Our refund
  +----------------------------------+      policy states that..."

  Just Right (300-600 tokens):
  +-----------------------------+
  | Contains enough context to  |
  | be self-contained but       |
  | focused enough that the     |
  | embedding accurately        |
  | represents the content.     |
  +-----------------------------+
```

### Strategy 1: Fixed-Size Chunking

The simplest approach. Split every N characters or tokens.

```
Document: "The quick brown fox jumps over the lazy dog. It then runs away quickly."

Fixed-size (chunk_size=30, no overlap):
  Chunk 1: "The quick brown fox jumps over"
  Chunk 2: " the lazy dog. It then runs a"     <-- Breaks mid-word!
  Chunk 3: "way quickly."

Fixed-size (chunk_size=30, overlap=10):
  Chunk 1: "The quick brown fox jumps over"
  Chunk 2: "jumps over the lazy dog. It th"    <-- Overlap preserves context
  Chunk 3: "dog. It then runs away quickly."
```

**Pros:** Dead simple, predictable chunk sizes, fast
**Cons:** Breaks mid-sentence, mid-word, ignores document structure
**When to use:** Quick prototypes, uniform text (like chat logs)

### Strategy 2: Recursive Character Splitting

The most popular strategy in production. Splits on a hierarchy of separators:

```
Separator hierarchy (try each in order):
  1. "\n\n"   -- Split on paragraph breaks first
  2. "\n"     -- Then on line breaks
  3. ". "     -- Then on sentences
  4. " "      -- Then on words
  5. ""       -- Then on characters (last resort)

How it works:
  1. Try splitting on "\n\n" (paragraphs)
  2. If any chunk is still too large, split THAT chunk on "\n"
  3. If still too large, split on ". "
  4. Continue down the hierarchy until all chunks are under the size limit
```

This preserves natural document boundaries while ensuring consistent chunk sizes.

**Pros:** Respects sentence/paragraph boundaries, configurable, good default
**Cons:** Still does not understand semantic meaning
**When to use:** Most general-purpose RAG applications

### Strategy 3: Semantic Chunking

Uses embeddings to determine where to split based on semantic similarity:

```
Process:
  1. Split document into sentences
  2. Embed each sentence
  3. Calculate cosine similarity between consecutive sentence embeddings
  4. When similarity drops below a threshold, insert a chunk boundary

  Sentence embeddings and similarity:
  
  S1: "Our refund policy covers all purchases."     [0.82, 0.15, ...]
  S2: "Returns must be initiated within 30 days."   [0.79, 0.18, ...]
       similarity(S1, S2) = 0.94  <-- HIGH, same topic, keep together
  S3: "Refunds are processed to original payment."  [0.81, 0.12, ...]
       similarity(S2, S3) = 0.91  <-- HIGH, same topic
  S4: "Our shipping rates vary by destination."      [0.23, 0.76, ...]
       similarity(S3, S4) = 0.31  <-- LOW, topic change! SPLIT HERE
  S5: "Express shipping is available for $15."       [0.25, 0.71, ...]
       similarity(S4, S5) = 0.89  <-- HIGH, same topic

  Result:
  Chunk 1: [S1, S2, S3]  -- All about refunds
  Chunk 2: [S4, S5]      -- All about shipping
```

**Pros:** Semantically coherent chunks, topic-aware splits
**Cons:** Slower (requires embedding each sentence), more complex, variable chunk sizes
**When to use:** High-quality RAG where retrieval precision matters most

### Strategy 4: Document-Aware Chunking

Understands document structure and splits on natural boundaries:

```
For Markdown:
  Split on: # Headings, ## Subheadings, --- separators
  Each section becomes a chunk (split further if too large)
  Preserve heading hierarchy as metadata

For Code:
  Split on: function/class boundaries
  Each function becomes a chunk
  Include the class name and imports as context

For HTML:
  Split on: <h1>, <h2>, <article>, <section> boundaries
  Respect semantic HTML structure

For Legal/Academic documents:
  Split on: numbered sections, article boundaries
  Preserve section numbering as metadata
```

**Pros:** Natural, meaningful chunks that respect document intent
**Cons:** Format-specific, requires parsers for each format
**When to use:** Structured documents (docs sites, legal contracts, codebases)

### The Chunk Size Debate (2026 Consensus)

```
                    CHUNK SIZE SELECTION GUIDE
                    ==========================

  Tokens    Use Case                         Trade-off
  ------    --------                         ----------
  128       Fine-grained search (FAQ)        Very precise but lacks context
  256       Code snippets, definitions       Good for exact-match needs
  512       General-purpose (RECOMMENDED)    Best balance of precision/context
  768       Long-form content, narratives    More context, less precision
  1024      Legal documents, research        Lots of context, diluted embeddings
  2048+     Rarely useful                    Embedding becomes too averaged

  The 512-token sweet spot:
  - Large enough to be self-contained
  - Small enough that the embedding is focused
  - Matches well with embedding model training data
  - Good cost/performance ratio

  Rule of thumb:
  - Start with 512 tokens
  - If retrieval misses relevant context --> increase to 768
  - If retrieval returns too much noise --> decrease to 256
  - Always measure with your actual data
```

### The Overlap Debate

```
  Should chunks overlap? It depends.

  WITHOUT OVERLAP:                        WITH OVERLAP (10-20%):
  [=====Chunk 1=====][=====Chunk 2=====]  [=====Chunk 1=======]
                                              [=======Chunk 2=====]
  
  Pro: No redundancy, lower storage       Pro: Context at boundaries preserved
  Con: Information at boundaries lost      Con: More storage, potential duplicates
                                               in results

  2026 consensus:
  - Use 10-15% overlap for recursive character splitting
  - Skip overlap for semantic chunking (boundaries are already meaningful)
  - Skip overlap for document-aware chunking (structure handles it)
  - Always deduplicate retrieval results when using overlap
```

### Chunking Strategies Comparison

```
           CHUNKING STRATEGIES COMPARISON
           ===============================

  Strategy          Quality   Speed    Complexity   Best For
  --------          -------   -----    ----------   --------
  Fixed-size        Low       Fast     Simple       Prototypes
  Recursive Char    Good      Fast     Low          General use
  Semantic          High      Slow     Medium       Quality-critical
  Document-aware    High      Medium   High         Structured docs
  
  Recommended approach for production:
  
  1. Start with recursive character splitting (512 tokens, 50 overlap)
  2. Add document-aware splitting for structured formats
  3. Layer on semantic chunking if precision metrics are not met
  4. Always validate with retrieval quality metrics
```

---

## 4. Embeddings for RAG

### What Are Embeddings

Embeddings convert text into dense numerical vectors that capture semantic meaning.
Similar texts produce similar vectors. This is what makes vector search possible.

```
  Text:    "How do I return a product?"
  Vector:  [0.023, -0.187, 0.442, 0.091, ..., -0.055]   (1536 dimensions)

  Text:    "What is your refund process?"
  Vector:  [0.019, -0.192, 0.438, 0.087, ..., -0.051]   (similar!)

  Text:    "Best restaurants in Tokyo"
  Vector:  [-0.341, 0.567, -0.112, 0.823, ..., 0.291]   (very different)

  cosine_similarity("How do I return a product?", "What is your refund process?") = 0.96
  cosine_similarity("How do I return a product?", "Best restaurants in Tokyo")    = 0.12
```

### Embedding Models Comparison (2026)

```
+---------------------------+--------+----------+--------+----------+----------+
| Model                     | Dims   | Max Tok  | Quality| Cost/1M  | Speed    |
+---------------------------+--------+----------+--------+----------+----------+
| OpenAI text-embedding-3-  | 3072   | 8191     | Best   | $0.13    | Fast     |
|   large                   |        |          |        |          |          |
| OpenAI text-embedding-3-  | 1536   | 8191     | Great  | $0.02    | Fast     |
|   small                   |        |          |        |          |          |
| Cohere embed-v4           | 1024   | 512      | Great  | $0.10    | Fast     |
| Voyage AI voyage-3-large  | 1024   | 32000    | Great  | $0.18    | Medium   |
| Google text-embedding-005 | 768    | 2048     | Good   | $0.00   | Fast     |
|   (free tier)             |        |          |        | (free!)  |          |
| nomic-embed-text          | 768    | 8192     | Good   | Free     | Varies   |
|   (open-source)           |        |          |        | (self)   |          |
| BGE-large-en-v1.5         | 1024   | 512      | Good   | Free     | Varies   |
|   (open-source)           |        |          |        | (self)   |          |
+---------------------------+--------+----------+--------+----------+----------+

Recommended choices:
  - Prototyping:    text-embedding-3-small ($0.02/M tokens -- absurdly cheap)
  - Production:     text-embedding-3-large (best quality, still affordable)
  - Budget/Privacy: nomic-embed-text (run locally, no API costs, no data leaving your infra)
  - Long documents: Voyage AI (32K token input -- embed entire documents)
```

### Dimensionality and Matryoshka Embeddings

OpenAI's text-embedding-3 models support Matryoshka representation learning, which means
you can truncate the embedding dimensions without retraining:

```
  text-embedding-3-large:
    Full:     3072 dimensions  (best quality)
    Reduced:  1536 dimensions  (98% quality, 50% storage)
    Reduced:   256 dimensions  (90% quality, 92% storage savings)

  Why this matters:
  - 3072-dim vector: 12KB per embedding
  - 256-dim vector:  1KB per embedding
  - At 1M documents: 12GB vs 1GB of vector storage
  - Search speed scales with dimensionality

  Production trick:
  - Store full 3072-dim embeddings
  - Use 256-dim for initial coarse search (fast)
  - Re-rank with full 3072-dim (accurate)
  - Two-stage search: fast + accurate
```

### Batch Embedding and Cost Management

```
  EMBEDDING COST CALCULATOR
  =========================

  Assumptions:
  - 10,000 documents
  - Average 2,000 tokens per document
  - 512-token chunks with 50-token overlap
  - ~4 chunks per document = 40,000 chunks
  - 40,000 chunks x 512 tokens = 20.48M tokens

  Using text-embedding-3-small ($0.02/M tokens):
    20.48M tokens x $0.02 = $0.41 total     <-- Yes, less than a dollar

  Using text-embedding-3-large ($0.13/M tokens):
    20.48M tokens x $0.13 = $2.66 total     <-- Still very cheap

  Ongoing query costs:
    1,000 queries/day x 100 tokens/query = 100K tokens/day
    100K x $0.02/M = $0.002/day             <-- Essentially free

  Takeaway: Embedding costs are negligible. Spend your budget on
  the LLM generation step, not embeddings.
```

### Embedding Best Practices

1. **Never mix embedding models.** If you embed documents with model A, you must query
   with model A. The vector spaces are incompatible.

2. **Batch your embeddings.** Most APIs accept batch requests. OpenAI supports up to 2048
   embeddings per request. This is significantly faster than individual requests.

3. **Cache embeddings aggressively.** If a document has not changed, do not re-embed it.
   Store a hash of the content alongside the embedding.

4. **Normalize your vectors.** Some models return unnormalized vectors. Normalize them
   before storing to ensure cosine similarity works correctly.

5. **Watch for token limits.** If a chunk exceeds the model's max token limit, it will be
   silently truncated. Always validate chunk sizes before embedding.

---

## 5. Vector Databases

### What Is a Vector Database

A vector database is a specialized database designed to store, index, and search
high-dimensional vectors efficiently. Unlike traditional databases that search by exact
match or range queries, vector databases find the most similar vectors using approximate
nearest neighbor (ANN) algorithms.

```
  Traditional DB:                   Vector DB:
  SELECT * FROM products            "Find the 5 vectors most similar
  WHERE category = 'electronics'     to this query vector"
  AND price < 100
                                    Returns vectors ranked by
  Exact match on indexed columns    similarity (cosine, dot product)
```

### How Vector Search Works: ANN Algorithms

Finding the exact nearest neighbors in high-dimensional space is computationally expensive
(O(n) for brute force). ANN algorithms trade a small amount of accuracy for massive speed
improvements.

#### HNSW (Hierarchical Navigable Small World)

The most popular ANN algorithm in 2026. Used by Qdrant, Weaviate, Chroma, and pgvector.

```
                    HNSW GRAPH ARCHITECTURE
                    =======================

  Layer 3 (sparse):     A -------- D
  (few nodes,           |
  long-range links)     |
                        |
  Layer 2:              A --- B --- D --- F
                        |    |     |
                        |    |     |
  Layer 1:              A-B-C-D-E-F-G-H
                        | | | | | | | |
                        | | | | | | | |
  Layer 0 (dense):      A-B-C-D-E-F-G-H-I-J-K-L-M-N-O-P
  (all nodes,            |   |   |   |   |   |   |   |
  short-range links)     |   |   |   |   |   |   |   |

  Search process:
  1. Start at a random entry point in the top layer
  2. Greedily move to the neighbor closest to the query
  3. When no closer neighbor exists, drop to the next layer
  4. Repeat until reaching layer 0
  5. Do a more thorough local search in layer 0

  Parameters:
  - M: Max connections per node (higher = better recall, more memory)
  - efConstruction: Beam width during index building (higher = better index, slower build)
  - efSearch: Beam width during search (higher = better recall, slower search)

  Typical values:
  - M=16, efConstruction=200, efSearch=100
  - Recall@10 > 0.95 with these settings
```

#### IVF (Inverted File Index)

Used by FAISS and some configurations of Pinecone.

```
  IVF Concept:
  1. Cluster all vectors into K groups using k-means
  2. Store the centroid of each cluster
  3. During search, find the closest centroids first
  4. Then search only within those clusters

  +---+    +---+    +---+    +---+
  | C1|    | C2|    | C3|    | C4|   <-- Cluster centroids
  +---+    +---+    +---+    +---+
   /|\      /|\      /|\      /|\
  / | \    / | \    / | \    / | \
 v1 v2 v3 v4 v5 v6 v7 v8 v9 v10 v11 v12  <-- Vectors in each cluster

  Search for query Q:
  1. Compare Q to all centroids --> C2 is closest
  2. Search ONLY vectors in C2 (v4, v5, v6)
  3. Optionally also check C3 (nprobe=2)

  nprobe: Number of clusters to search (higher = better recall, slower)
```

### Vector Database Comparison

```
+------------+----------+----------+----------+----------+----------+
| Feature    | Pinecone | Weaviate | Chroma   | Qdrant   | pgvector |
+------------+----------+----------+----------+----------+----------+
| Type       | Managed  | Self/    | Embedded | Self/    | Extension|
|            | cloud    | Managed  | /Server  | Managed  | to PG    |
| Algorithm  | Custom   | HNSW     | HNSW     | HNSW     | HNSW/    |
|            |          |          |          |          | IVFFlat  |
| Max vectors| Billions | Billions | Millions | Billions | Millions |
| Filtering  | Great    | Great    | Basic    | Great    | SQL!     |
| Hybrid     | Yes      | Yes      | No       | Yes      | Manual   |
| search     |          |          |          |          |          |
| Multi-     | Yes      | Yes      | No       | Yes      | Yes(SQL) |
| tenancy    |          |          |          |          |          |
| Pricing    | $$$$     | $$       | Free     | $        | Free     |
|            | (usage)  | (infra)  | (OSS)    | (infra)  | (PG cost)|
| Ease of    | Easiest  | Easy     | Easiest  | Medium   | Easy if  |
| setup      |          |          |          |          | you know |
|            |          |          |          |          | Postgres |
| Best for   | Teams    | Full-    | Proto-   | Perf-    | Already  |
|            | wanting  | featured | types,   | critical | using    |
|            | zero ops | self-    | small    | self-    | Postgres |
|            |          | hosted   | apps     | hosted   |          |
+------------+----------+----------+----------+----------+----------+
```

### When to Use Each

**Pinecone** -- You want a fully managed service and do not want to think about
infrastructure. Best for startups and teams without DevOps. Expensive at scale but
fast to get started.

**Weaviate** -- You want a full-featured vector database with built-in modules for
embedding generation, hybrid search, and multi-modal support. Good for teams that
want a complete platform.

**ChromaDB** -- You are prototyping or building a small application. It runs embedded
in your process (like SQLite for vectors). Zero setup. Not suitable for production
workloads over ~1M vectors.

**Qdrant** -- You want the best performance and are comfortable self-hosting. Written
in Rust, extremely fast. Best filtering capabilities. Great for production at scale.

**pgvector** -- You already use PostgreSQL and want to add vector search without
another database. Great for keeping your stack simple. Performance is good for up to
a few million vectors.

```
  DECISION MATRIX:
  
  "I want zero infrastructure headaches"    --> Pinecone
  "I want everything in one platform"       --> Weaviate
  "I am prototyping / < 1M vectors"         --> ChromaDB
  "I need maximum performance"              --> Qdrant
  "I already use Postgres"                  --> pgvector
  "I need to search images + text"          --> Weaviate
  "I am cost-sensitive at scale"            --> Qdrant (self-hosted)
```

---

## 6. Indexing and Retrieval

### Indexing Strategies

Indexing is how you organize your vectors for efficient retrieval. The right indexing
strategy depends on your data and query patterns.

```
  INDEXING STRATEGIES
  ===================

  1. FLAT INDEX
     Store all vectors in a flat list. Brute-force search.
     Best for: < 10K vectors, maximum accuracy needed
     Speed: O(n) -- scales linearly, too slow for large datasets

  2. HNSW INDEX
     Build a navigable small-world graph.
     Best for: 10K - 100M vectors, general purpose
     Speed: O(log n) -- very fast even at scale
     Trade-off: Uses more memory (graph structure)

  3. IVF INDEX
     Cluster vectors, search within clusters.
     Best for: 1M+ vectors, memory-constrained
     Speed: O(n/K) where K = number of clusters
     Trade-off: Requires training step, recall depends on nprobe

  4. COMPOSITE INDEX
     Combine approaches (e.g., IVF + PQ for compression)
     Best for: Billions of vectors, extreme scale
     Speed: Depends on configuration
     Trade-off: Complex to tune, lower recall
```

### Metadata Filtering

One of the most powerful but underused features. Metadata filtering narrows the search
space BEFORE vector similarity is computed:

```
  Without metadata filtering:
  Search ALL 1M vectors --> return top 5

  With metadata filtering:
  Filter to department="engineering" (50K vectors) --> search 50K --> return top 5

  This is:
  - 20x faster (searching 50K vs 1M)
  - More relevant (only engineering docs)
  - Enables access control (users only see their department's docs)
```

Common metadata filters:

```
  // Filter by document type
  { source_type: "pdf" }

  // Filter by date range
  { created_at: { $gte: "2025-01-01" } }

  // Filter by access level
  { department: { $in: ["engineering", "product"] } }

  // Combine filters
  {
    $and: [
      { source_type: "pdf" },
      { department: "engineering" },
      { created_at: { $gte: "2025-01-01" } }
    ]
  }
```

### Similarity Metrics

```
  THREE SIMILARITY METRICS
  ========================

  1. COSINE SIMILARITY
     Measures the angle between two vectors (ignores magnitude).
     Range: -1 to 1 (1 = identical direction)
     
     Best for: Text embeddings (most common choice)
     Why: Text embedding models normalize vectors, so direction matters
          more than magnitude. "Refund policy" and "REFUND POLICY!!!"
          should have the same similarity.

  2. DOT PRODUCT
     Measures both direction AND magnitude.
     Range: -inf to +inf
     
     Best for: When magnitude carries meaning (e.g., popularity-weighted embeddings)
     Why: A popular document about refunds should rank higher than an obscure one.

  3. EUCLIDEAN DISTANCE
     Measures the straight-line distance between two points.
     Range: 0 to +inf (0 = identical, lower is better)
     
     Best for: Clustering, anomaly detection
     Why: Rarely used for RAG retrieval. Cosine is almost always better for text.

  TL;DR for RAG: Use cosine similarity. It is the default for a reason.
```

### Top-K Selection

How many chunks should you retrieve? This is more nuanced than it seems:

```
  Top-K Selection Guide:
  
  K=3:   Fast, focused. Risk of missing relevant info.
         Good for: Simple factual questions ("What is X?")
  
  K=5:   Good default. Balanced precision and recall.
         Good for: Most RAG applications
  
  K=10:  Comprehensive. More context for complex questions.
         Good for: Multi-faceted questions, research tasks
  
  K=20:  Noisy. Lots of potentially irrelevant chunks.
         Only good if: Using re-ranking to filter down to top 5
  
  The re-ranking pattern:
  Retrieve top-20 with vector search (fast, high recall)
  Re-rank to top-5 with cross-encoder (slow, high precision)
  This gives you both speed AND accuracy (more on this in Section 8)
```

---

## 7. Hybrid Search

### Why Pure Vector Search Is Not Enough

Vector search excels at semantic similarity but fails at exact keyword matching:

```
  Query: "Error code E-4012"
  
  Vector search thinks:
    "Error code E-4012" is semantically similar to:
    - "Common error messages and troubleshooting" (0.82)
    - "Error handling in production systems" (0.79)
    - "Bug report template" (0.71)
    
    The actual document "E-4012: Database connection timeout" scores 0.68
    because the embedding sees "E-4012" as just a random alphanumeric string
    
  Keyword search (BM25) thinks:
    Documents containing "E-4012":
    - "E-4012: Database connection timeout" (exact match!)
    - "See also: E-4012, E-4013, E-4014" (contains term)
    
  HYBRID search combines both:
    Vector finds semantically relevant docs
    BM25 finds exact keyword matches
    Fusion merges both result sets
    --> Best of both worlds
```

### BM25: The Keyword Search Algorithm

BM25 (Best Matching 25) is the standard keyword search algorithm. It is what Elasticsearch
uses under the hood.

```
  BM25 scoring (simplified):
  
  score(query, document) = sum over each query term:
    IDF(term) * (term_freq * (k1 + 1)) / (term_freq + k1 * (1 - b + b * doc_len/avg_doc_len))
  
  Where:
  - IDF(term): How rare the term is across all documents
    (rare terms are more important -- "E-4012" scores higher than "error")
  - term_freq: How often the term appears in this document
  - k1: Term frequency saturation (typically 1.2)
  - b: Length normalization (typically 0.75)
  - doc_len / avg_doc_len: Penalizes very long documents
  
  Key insight: BM25 rewards documents that contain rare query terms.
  "E-4012" appears in very few documents --> high IDF --> high score.
```

### Reciprocal Rank Fusion (RRF)

The standard method for combining results from multiple search systems:

```
                    RECIPROCAL RANK FUSION
                    ======================

  Vector Search Results:          BM25 Results:
  Rank 1: Doc A (score 0.95)     Rank 1: Doc C (score 12.3)
  Rank 2: Doc B (score 0.89)     Rank 2: Doc A (score 10.1)
  Rank 3: Doc D (score 0.85)     Rank 3: Doc E (score 8.7)
  Rank 4: Doc C (score 0.81)     Rank 4: Doc B (score 7.2)
  Rank 5: Doc E (score 0.78)     Rank 5: Doc F (score 5.1)

  RRF Formula: score(doc) = sum( 1 / (k + rank_i) ) for each system i
  (k = 60 is standard)

  RRF Scores:
  Doc A: 1/(60+1) + 1/(60+2)  = 0.01639 + 0.01613 = 0.03252  <-- RANK 1
  Doc B: 1/(60+2) + 1/(60+4)  = 0.01613 + 0.01563 = 0.03176  <-- RANK 2
  Doc C: 1/(60+4) + 1/(60+1)  = 0.01563 + 0.01639 = 0.03202  <-- (close to B)
  Doc D: 1/(60+3) + 0         = 0.01587 + 0        = 0.01587  <-- Only in vector
  Doc E: 1/(60+5) + 1/(60+3)  = 0.01538 + 0.01587 = 0.03125  <-- RANK 3

  Final ranking: A > C > B > E > D

  Key insight: Documents that appear in BOTH result sets get boosted.
  Doc A appeared in both --> highest combined score.
  Doc D only appeared in vector search --> lower final score.
```

```
                    HYBRID SEARCH FUSION DIAGRAM
                    ============================

  User Query: "Error code E-4012 database timeout"
        |
        +----------------------------+
        |                            |
        v                            v
  +-----------+              +-----------+
  | VECTOR    |              | KEYWORD   |
  | SEARCH    |              | SEARCH    |
  | (Semantic)|              | (BM25)    |
  +-----------+              +-----------+
        |                         |
  Ranks by meaning          Ranks by term match
  "database timeout          "E-4012" exact match
   issues" concept            gets top rank
        |                         |
        v                         v
  +--------------------------------------+
  |     RECIPROCAL RANK FUSION (RRF)     |
  |                                      |
  |  For each doc:                       |
  |  score = 1/(k+rank_vector)           |
  |        + 1/(k+rank_keyword)          |
  |                                      |
  |  Docs in both lists get boosted      |
  +--------------------------------------+
                   |
                   v
         Combined ranked results
         (best of both worlds)
                   |
                   v
           [ Re-ranker (optional) ]
                   |
                   v
              Top-K results
```

### Why Hybrid Beats Pure Vector

Research and production experience consistently show:

```
  Retrieval quality comparison (typical benchmarks):
  
  Method              Recall@10    MRR        Notes
  ------              ---------    ---        -----
  BM25 only           0.65         0.58       Good for keyword queries
  Vector only         0.72         0.64       Good for semantic queries
  Hybrid (RRF)        0.82         0.76       Best overall (+14% recall)
  Hybrid + Re-rank    0.88         0.83       Best with compute budget

  When pure vector fails:
  - Exact identifiers: "JIRA-4521", "SKU-A8821", "v2.3.1"
  - Proper nouns the model has not seen: "Nikhil Sharma"
  - Acronyms and abbreviations: "RBAC", "mTLS", "CQRS"
  - Code search: "useEffect cleanup function"

  When BM25 fails:
  - Semantic paraphrasing: "how to send back an item" (means "return")
  - Concept search: "make my app faster" (means "performance optimization")
  - Cross-lingual queries: searching English docs with Spanish questions
```

---

## 8. Re-ranking

### What Is Re-ranking

Re-ranking is a second pass over retrieved results using a more powerful (but slower)
model to improve the ordering. Think of it as a quality filter.

```
  TWO-STAGE RETRIEVAL
  ====================

  Stage 1: RETRIEVAL (fast, approximate)
  - Vector search retrieves top-20 candidates
  - Uses bi-encoder embeddings (pre-computed, fast)
  - High recall but imprecise ranking

  Stage 2: RE-RANKING (slow, precise)
  - Cross-encoder scores each (query, document) pair
  - Considers the interaction between query and document tokens
  - Reorders the top-20 into a better ranking
  - Return top-5 to the LLM

  Why two stages?
  - Cross-encoders are too slow to run on millions of documents
  - But they are much more accurate for a small candidate set
  - Bi-encoder: O(1) per document (pre-computed embeddings)
  - Cross-encoder: O(n*m) per pair (n = query tokens, m = doc tokens)
```

### Bi-Encoders vs Cross-Encoders

```
  BI-ENCODER (used for initial retrieval):
  
  Query:    "refund policy" --> Encoder --> [0.23, -0.41, ...] (query vector)
  Document: "Returns within 30 days" --> Encoder --> [0.21, -0.39, ...] (doc vector)
  
  Score = cosine_similarity(query_vector, doc_vector)
  
  Key: Query and document are encoded INDEPENDENTLY
  Pro: Document vectors can be pre-computed and indexed
  Con: No interaction between query and document tokens


  CROSS-ENCODER (used for re-ranking):
  
  Input: "[CLS] refund policy [SEP] Returns within 30 days [/SEP]"
         |
         v
  Transformer processes BOTH together, attending across all tokens
         |
         v
  Score: 0.94 (relevance probability)
  
  Key: Query and document are processed TOGETHER
  Pro: Can capture fine-grained relevance signals
  Con: Cannot pre-compute, must run for each query-doc pair
```

### Re-ranking with Cohere Rerank

Cohere's Rerank API is the most popular re-ranking solution:

```
  Input:
    query: "How do I get a refund?"
    documents: [top-20 from vector search]
  
  Output:
    [
      { index: 7,  relevance_score: 0.98 },  // Was rank 8, now rank 1
      { index: 0,  relevance_score: 0.95 },  // Was rank 1, stays top
      { index: 12, relevance_score: 0.91 },  // Was rank 13, now rank 3
      { index: 3,  relevance_score: 0.87 },  // Was rank 4, stays near top
      { index: 15, relevance_score: 0.82 },  // Was rank 16, now rank 5
      ...
    ]
  
  Notice: Documents at ranks 8, 13, and 16 were promoted to top 5.
  These were semantically relevant but had weaker embedding similarity.
  The cross-encoder caught them because it reads both query and document together.
```

### Why Re-ranking Improves Precision 10-25%

```
  Without re-ranking:
  - Precision@5: 0.72
  - The 5 retrieved docs contain 3.6 relevant passages on average

  With re-ranking:
  - Precision@5: 0.89 (+23%)
  - The 5 retrieved docs contain 4.5 relevant passages on average

  This translates directly to better LLM answers because:
  - More relevant context = fewer hallucinations
  - Less noise = LLM focuses on the right information
  - Better citation accuracy
  
  Cost of re-ranking:
  - Cohere Rerank: $1.00 per 1000 searches (re-ranking 20 docs each)
  - Latency: +100-200ms per query
  - Worth it in almost every production system
```

---

## 9. Query Enhancement

### Why Raw Queries Are Not Enough

Users write terrible queries. This is a fact of life. Query enhancement transforms
bad queries into good retrieval queries.

```
  User types:               What they actually mean:
  "it's broken"             "The authentication flow returns a 401 error
                             after the OAuth token refresh"
  
  "refund"                  "What is the refund policy for subscription
                             plans, including the timeline and process?"
  
  "that thing from the      "The caching strategy document that the
   meeting"                  engineering team discussed last Thursday"
```

### Query Expansion

Rewrite the query to include synonyms and related terms:

```
  Original: "How to fix slow database queries?"
  
  Expanded: "How to fix slow database queries? 
             Performance optimization SQL query
             indexing execution plan EXPLAIN ANALYZE
             N+1 query problem connection pooling"
  
  The expanded query retrieves documents about:
  - Query optimization
  - Database indexing
  - Execution plans
  - Common performance antipatterns
  
  Without expansion, it might miss documents titled
  "Database Performance Tuning Guide" because they
  do not contain the word "slow" or "fix."
```

### HyDE (Hypothetical Document Embeddings)

One of the most clever techniques in RAG. Instead of embedding the query directly,
generate a hypothetical answer, then embed THAT.

```
  HYDE PROCESS
  ============

  Step 1: User query
    "What is our company's parental leave policy?"

  Step 2: Generate hypothetical answer (using LLM, no retrieval)
    "Our company offers 16 weeks of paid parental leave for all
     full-time employees. Birth parents receive an additional 4 weeks
     of recovery leave. Leave can be taken within the first year
     after birth or adoption. During leave, all benefits including
     health insurance and 401k matching continue unchanged."

  Step 3: Embed the hypothetical answer (NOT the query)
    This embedding is now in the "answer space" rather than
    the "question space" -- it will be more similar to the
    actual policy document.

  Step 4: Use this embedding to search the vector database
    The hypothetical answer's embedding matches the actual
    policy document much better than the question embedding would.

  Why it works:
  - Questions and answers live in different embedding spaces
  - "What is our parental leave policy?" (question)
  - "Employees receive 16 weeks of paid leave..." (answer/document)
  - HyDE bridges this gap by searching with an answer-like embedding
  
  When to use:
  - When queries are short and vague
  - When documents are in "statement" form (policies, manuals)
  - NOT for factual lookups where the query contains the key terms
```

### Multi-Query Retrieval

Generate multiple query variations and combine results:

```
  Original query: "How to handle authentication in microservices?"
  
  Generated variations:
  Q1: "How to handle authentication in microservices?"
  Q2: "Microservice auth patterns JWT OAuth service-to-service"
  Q3: "Security best practices for distributed systems authentication"
  Q4: "API gateway authentication vs service-level auth"
  
  Retrieve top-5 for each query --> up to 20 unique documents
  Deduplicate and re-rank --> final top-5
  
  Why this works:
  - Q1 catches exact matches
  - Q2 catches documents about specific technologies
  - Q3 catches high-level architecture documents
  - Q4 catches comparison/decision documents
  
  Together they cast a much wider net than any single query.
```

### Query Decomposition

Break complex queries into sub-queries, retrieve for each, then synthesize:

```
  Complex query:
  "Compare our authentication approach with what Google and Netflix use,
   and suggest improvements based on our current architecture"
  
  Decomposed into:
  Q1: "Our company's current authentication architecture and approach"
  Q2: "Google's authentication and identity management system design"
  Q3: "Netflix's microservice authentication patterns and practices"
  Q4: "Authentication best practices and improvement recommendations"
  
  Retrieve for each sub-query independently
  Feed all results to the LLM with the original complex query
  
  Why: A single embedding cannot capture all aspects of a complex query.
  Decomposition ensures each aspect gets relevant retrievals.
```

---

## 10. Advanced RAG Patterns

### Agentic RAG

Instead of a single retrieve-and-generate step, an AI agent decides how to search,
evaluates results, and iterates until it finds a good answer.

```
                    AGENTIC RAG ARCHITECTURE
                    ========================

  User Question
       |
       v
  +------------------+
  | AGENT (LLM)      |
  | Decides strategy: |
  | - What to search  |
  | - Which index     |
  | - Needs more info?|
  +--------+---------+
           |
     +-----+------+------+--------+
     |            |               |
     v            v               v
  +--------+ +--------+    +----------+
  | Vector | | Keyword|    | SQL      |
  | Search | | Search |    | Database |
  +---+----+ +---+----+    +----+-----+
      |          |               |
      +-----+----+------+--------+
            |
            v
  +------------------+
  | EVALUATE RESULTS |
  | Are they good    |
  | enough?          |
  +--------+---------+
           |
      +----+----+
      |         |
      v         v
    YES        NO
      |         |
      v         v
  +--------+ +------------------+
  | ANSWER | | REFINE & RETRY   |
  | with   | | - Rephrase query |
  | sources| | - Try different  |
  +--------+ |   index          |
              | - Decompose     |
              |   question      |
              +------------------+
                     |
                     +--> (back to Agent)
```

Key differences from basic RAG:
- Agent chooses which tool/index to use
- Agent evaluates result quality before answering
- Agent can retry with different strategies
- Agent can combine results from multiple sources

### Self-RAG

The LLM critiques its own retrieval and generation, deciding when retrieval is needed
and whether the generated answer is supported by the evidence.

```
  SELF-RAG FLOW
  =============

  Query: "What causes memory leaks in Node.js?"
  
  Step 1: Does this query need retrieval?
    LLM thinks: "This is a factual technical question. Yes, retrieve."
    --> RETRIEVE
  
  Step 2: Are the retrieved passages relevant?
    Retrieved: [passage about Node.js event loop, passage about garbage collection,
                passage about Python memory management]
    LLM thinks: "Passage 3 is about Python, not Node.js. Discard it."
    --> FILTER
  
  Step 3: Generate answer using relevant passages only
    LLM generates answer about closures, event listeners, global variables
  
  Step 4: Is the answer supported by the evidence?
    LLM checks: "My claim about closures is supported by passage 1. 
                  My claim about circular references is NOT in any passage.
                  I should either cite this differently or remove it."
    --> REVISE
  
  Step 5: Is the answer useful/complete?
    LLM thinks: "The answer covers common causes but does not mention
                  how to detect them. Should I retrieve more?"
    --> RETRIEVE MORE or FINALIZE
```

### Corrective RAG (CRAG)

Adds a web search fallback when the knowledge base does not have the answer:

```
  CORRECTIVE RAG
  ==============

  Query --> Retrieve from knowledge base --> Evaluate relevance
                                                    |
                                             +------+------+
                                             |             |
                                          RELEVANT      NOT RELEVANT
                                             |             |
                                             v             v
                                        Generate      Web Search
                                        answer        (fallback)
                                                          |
                                                          v
                                                     Evaluate web
                                                     results
                                                          |
                                                          v
                                                     Generate answer
                                                     (with web context)
  
  Use case: Customer support bot that answers from internal docs
  but falls back to web search for general technical questions.
```

### Knowledge Graphs + RAG (GraphRAG)

Combine structured knowledge graphs with vector search for better reasoning:

```
  GRAPHRAG CONCEPT
  ================

  Traditional RAG: Find similar text chunks
  GraphRAG: Find related entities and their connections

  Knowledge Graph:
  
  [Node.js] --uses--> [V8 Engine] --written_in--> [C++]
      |                    |
      +--has_feature-->  [Event Loop]
      |                    |
      +--has_issue-->    [Memory Leaks]
                           |
                    +------+------+
                    |             |
              [Closures]    [Event Listeners]
                    |             |
              caused_by      caused_by
                    |             |
           [Uncleaned refs] [Missing removeListener]

  Query: "Why does my Node.js app use too much memory?"
  
  Graph traversal finds:
  Node.js --> has_issue --> Memory Leaks --> caused_by --> [Closures, Event Listeners]
  
  This structured path provides REASONING, not just similarity.
  The LLM gets both the relevant chunks AND the relationship graph.
```

### Parent-Child Chunking

Store chunks at two granularities. Search with small chunks (precise) but return
parent chunks (contextual):

```
  PARENT-CHILD CHUNKING
  =====================

  Document: "Database Performance Guide"
  
  Parent chunk (2000 tokens):
  +--------------------------------------------------+
  | Chapter 3: Query Optimization                     |
  |                                                   |
  | 3.1 Understanding Execution Plans                 |
  | When a query is submitted to the database...      |
  | [500 tokens of content]                           |
  |                                                   |
  | 3.2 Index Selection Strategies                    |
  | The query optimizer chooses indexes based on...   |
  | [500 tokens of content]                           |
  |                                                   |
  | 3.3 Common Query Antipatterns                     |
  | The N+1 query problem occurs when...              |
  | [500 tokens of content]                           |
  |                                                   |
  | 3.4 Optimization Techniques                       |
  | To optimize slow queries, start by...             |
  | [500 tokens of content]                           |
  +--------------------------------------------------+

  Child chunks (500 tokens each):
  +----------------+ +----------------+ +----------------+ +----------------+
  | 3.1 Execution  | | 3.2 Index      | | 3.3 Query      | | 3.4 Optimiz.  |
  | Plans          | | Selection      | | Antipatterns   | | Techniques    |
  | [500 tokens]   | | [500 tokens]   | | [500 tokens]   | | [500 tokens]  |
  +----------------+ +----------------+ +----------------+ +----------------+
  
  Search: Query matches child chunk 3.3 (N+1 query problem)
  Return: Parent chunk (entire Chapter 3) for full context
  
  Why: The child chunk provides precise matching.
  The parent chunk gives the LLM the full picture.
```

### Contextual Retrieval (Anthropic's Approach)

Prepend context to each chunk before embedding, so the chunk is self-contained:

```
  CONTEXTUAL RETRIEVAL
  ====================

  Original chunk:
  "Returns must be initiated within 30 days of purchase. Items must be
   in original packaging with all accessories included."
  
  Problem: This chunk lacks context. What product? What company? What kind of returns?
  
  Contextual chunk (LLM adds context prefix):
  "This excerpt is from Acme Corp's Customer Return Policy document,
   specifically the section on Return Eligibility Requirements.
   
   Returns must be initiated within 30 days of purchase. Items must be
   in original packaging with all accessories included."
  
  The context prefix makes the embedding more specific and accurate.
  
  Process:
  1. For each chunk, send the FULL document + the chunk to an LLM
  2. Ask: "Give a short context that situates this chunk within the document"
  3. Prepend the context to the chunk
  4. Embed the contextual chunk
  
  Cost: Requires one LLM call per chunk during ingestion (use a cheap model)
  Benefit: 35-49% improvement in retrieval accuracy (per Anthropic's research)
```

### RAG Evaluation Loop

```
                    RAG EVALUATION LOOP
                    ====================

  +-----------+     +-----------+     +----------+
  | Test      |     | RAG       |     | Evaluate |
  | Questions | --> | Pipeline  | --> | Answers  |
  | (with     |     | (retrieve |     | (metrics)|
  | known     |     |  + gen)   |     |          |
  | answers)  |     +-----------+     +-----+----+
  +-----------+                             |
       ^                                    |
       |         +-------------------+      |
       |         | Tune Parameters   | <----+
       +-------- | - chunk size      |
                 | - top-K           |
                 | - re-ranking      |
                 | - hybrid weights  |
                 +-------------------+
  
  Key Metrics:
  
  RETRIEVAL METRICS:
  - Recall@K: What fraction of relevant docs are in the top-K?
  - Precision@K: What fraction of top-K docs are relevant?
  - MRR (Mean Reciprocal Rank): How high is the first relevant doc?
  - NDCG: Quality of the ranking considering position
  
  GENERATION METRICS:
  - Faithfulness: Does the answer only use info from retrieved docs?
  - Answer relevance: Does the answer address the question?
  - Context relevance: Are the retrieved docs relevant?
  
  RAGAS FRAMEWORK (popular evaluation framework):
  - Combines all above metrics
  - Provides per-question and aggregate scores
  - Helps identify whether issues are in retrieval or generation
```

---

## 11. Code Examples

### Beginner: Basic RAG with OpenAI and ChromaDB

```typescript
// basic-rag.ts
// A complete beginner RAG pipeline: embed documents, store in ChromaDB, query

import OpenAI from "openai";
import { ChromaClient, Collection } from "chromadb";
import { readFileSync } from "fs";

// --- Configuration ---
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const chroma = new ChromaClient({ path: "http://localhost:8000" });

// --- Step 1: Create embeddings ---
async function createEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

async function createEmbeddings(texts: string[]): Promise<number[][]> {
  // Batch embedding -- much faster than one at a time
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return response.data.map((d) => d.embedding);
}

// --- Step 2: Simple recursive character chunking ---
function chunkText(
  text: string,
  chunkSize: number = 500,
  overlap: number = 50
): string[] {
  const chunks: string[] = [];
  const separators = ["\n\n", "\n", ". ", " "];

  function splitRecursive(text: string, sepIndex: number): string[] {
    if (text.length <= chunkSize) return [text];
    if (sepIndex >= separators.length) {
      // Last resort: split by character count
      const result: string[] = [];
      for (let i = 0; i < text.length; i += chunkSize - overlap) {
        result.push(text.slice(i, i + chunkSize));
      }
      return result;
    }

    const sep = separators[sepIndex];
    const parts = text.split(sep);
    const result: string[] = [];
    let current = "";

    for (const part of parts) {
      const candidate = current ? current + sep + part : part;
      if (candidate.length > chunkSize && current) {
        result.push(current.trim());
        // Start new chunk with overlap
        const words = current.split(" ");
        const overlapText = words.slice(-Math.ceil(overlap / 5)).join(" ");
        current = overlapText + sep + part;
      } else {
        current = candidate;
      }
    }
    if (current.trim()) result.push(current.trim());

    // Recursively split any chunks that are still too large
    return result.flatMap((chunk) =>
      chunk.length > chunkSize
        ? splitRecursive(chunk, sepIndex + 1)
        : [chunk]
    );
  }

  return splitRecursive(text, 0);
}

// --- Step 3: Ingest documents into ChromaDB ---
async function ingestDocuments(
  collection: Collection,
  documents: { text: string; source: string }[]
) {
  console.log(`Ingesting ${documents.length} documents...`);

  for (const doc of documents) {
    const chunks = chunkText(doc.text);
    console.log(`  ${doc.source}: ${chunks.length} chunks`);

    // Batch embed all chunks
    const embeddings = await createEmbeddings(chunks);

    // Add to ChromaDB
    await collection.add({
      ids: chunks.map((_, i) => `${doc.source}-chunk-${i}`),
      embeddings: embeddings,
      documents: chunks,
      metadatas: chunks.map((_, i) => ({
        source: doc.source,
        chunkIndex: i,
        totalChunks: chunks.length,
      })),
    });
  }

  console.log("Ingestion complete!");
}

// --- Step 4: Query the RAG pipeline ---
async function queryRAG(
  collection: Collection,
  question: string,
  topK: number = 5
): Promise<string> {
  console.log(`\nQuestion: ${question}`);

  // Step 4a: Embed the query
  const queryEmbedding = await createEmbedding(question);

  // Step 4b: Retrieve relevant chunks
  const results = await collection.query({
    queryEmbeddings: [queryEmbedding],
    nResults: topK,
  });

  const relevantChunks = results.documents?.[0] || [];
  const sources = results.metadatas?.[0] || [];

  console.log(`Retrieved ${relevantChunks.length} chunks`);

  // Step 4c: Generate answer with context
  const context = relevantChunks
    .map((chunk, i) => `[Source: ${sources[i]?.source}]\n${chunk}`)
    .join("\n\n---\n\n");

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are a helpful assistant. Answer the user's question using ONLY 
the provided context. If the context does not contain enough information to answer, 
say "I don't have enough information to answer that question."

Always cite your sources by mentioning which document the information came from.

Context:
${context}`,
      },
      {
        role: "user",
        content: question,
      },
    ],
    temperature: 0,
  });

  return response.choices[0].message.content || "No response generated.";
}

// --- Main ---
async function main() {
  // Create or get collection
  const collection = await chroma.getOrCreateCollection({
    name: "my-knowledge-base",
    metadata: { "hnsw:space": "cosine" },
  });

  // Load and ingest documents
  const documents = [
    {
      text: readFileSync("./docs/refund-policy.txt", "utf-8"),
      source: "refund-policy.txt",
    },
    {
      text: readFileSync("./docs/shipping-guide.txt", "utf-8"),
      source: "shipping-guide.txt",
    },
    {
      text: readFileSync("./docs/product-catalog.txt", "utf-8"),
      source: "product-catalog.txt",
    },
  ];

  await ingestDocuments(collection, documents);

  // Query
  const answer = await queryRAG(
    collection,
    "What is the refund policy for international orders?"
  );
  console.log(`\nAnswer: ${answer}`);
}

main().catch(console.error);
```

### Intermediate: Full RAG Pipeline with Hybrid Search

```typescript
// hybrid-rag-pipeline.ts
// Production-ready RAG with chunking, metadata filtering, hybrid search

import OpenAI from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";
import { CohereClient } from "cohere-ai";
import natural from "natural"; // For BM25

// --- Types ---
interface Document {
  id: string;
  text: string;
  metadata: {
    source: string;
    sourceType: "pdf" | "html" | "markdown";
    title: string;
    section?: string;
    department?: string;
    createdAt: string;
  };
}

interface Chunk {
  id: string;
  text: string;
  embedding?: number[];
  metadata: Document["metadata"] & {
    chunkIndex: number;
    totalChunks: number;
    tokenCount: number;
    parentId: string;
  };
}

interface RetrievalResult {
  chunk: Chunk;
  score: number;
  source: "vector" | "bm25" | "hybrid";
}

// --- Configuration ---
const openai = new OpenAI();
const qdrant = new QdrantClient({ url: "http://localhost:6333" });
const cohere = new CohereClient({ token: process.env.COHERE_API_KEY });

const COLLECTION_NAME = "knowledge-base";
const EMBEDDING_MODEL = "text-embedding-3-large";
const EMBEDDING_DIMS = 3072;
const CHUNK_SIZE = 512;
const CHUNK_OVERLAP = 50;

// --- Chunking with metadata ---
function chunkDocument(doc: Document): Chunk[] {
  const text = doc.text;
  const chunks: string[] = [];

  // Recursive character splitting
  const separators = ["\n\n", "\n", ". ", " "];
  let currentChunk = "";
  const sentences = text.split(/(?<=[.!?])\s+/);

  for (const sentence of sentences) {
    if ((currentChunk + " " + sentence).length > CHUNK_SIZE * 4) {
      // Approximate token count (4 chars ~ 1 token)
      if (currentChunk) chunks.push(currentChunk.trim());
      // Add overlap from the end of the previous chunk
      const words = currentChunk.split(" ");
      const overlapWords = words.slice(
        -Math.ceil(CHUNK_OVERLAP / 4)
      );
      currentChunk = overlapWords.join(" ") + " " + sentence;
    } else {
      currentChunk += (currentChunk ? " " : "") + sentence;
    }
  }
  if (currentChunk.trim()) chunks.push(currentChunk.trim());

  return chunks.map((chunkText, i) => ({
    id: `${doc.id}-chunk-${i}`,
    text: chunkText,
    metadata: {
      ...doc.metadata,
      chunkIndex: i,
      totalChunks: chunks.length,
      tokenCount: Math.ceil(chunkText.length / 4),
      parentId: doc.id,
    },
  }));
}

// --- Embedding ---
async function embedBatch(texts: string[]): Promise<number[][]> {
  const batchSize = 100;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
    });
    allEmbeddings.push(...response.data.map((d) => d.embedding));
    console.log(
      `  Embedded ${Math.min(i + batchSize, texts.length)}/${texts.length}`
    );
  }

  return allEmbeddings;
}

// --- Indexing ---
async function createIndex() {
  try {
    await qdrant.getCollection(COLLECTION_NAME);
    console.log("Collection already exists");
  } catch {
    await qdrant.createCollection(COLLECTION_NAME, {
      vectors: {
        size: EMBEDDING_DIMS,
        distance: "Cosine",
      },
      // Enable payload indexing for metadata filtering
      optimizers_config: {
        default_segment_number: 2,
      },
    });

    // Create payload indexes for fast filtering
    await qdrant.createPayloadIndex(COLLECTION_NAME, {
      field_name: "department",
      field_schema: "keyword",
    });
    await qdrant.createPayloadIndex(COLLECTION_NAME, {
      field_name: "source_type",
      field_schema: "keyword",
    });
    await qdrant.createPayloadIndex(COLLECTION_NAME, {
      field_name: "created_at",
      field_schema: "datetime",
    });

    console.log("Collection created with payload indexes");
  }
}

async function indexChunks(chunks: Chunk[]) {
  // Embed all chunks
  const texts = chunks.map((c) => c.text);
  const embeddings = await embedBatch(texts);

  // Upsert in batches
  const batchSize = 100;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchEmbeddings = embeddings.slice(i, i + batchSize);

    await qdrant.upsert(COLLECTION_NAME, {
      points: batch.map((chunk, j) => ({
        id: chunk.id,
        vector: batchEmbeddings[j],
        payload: {
          text: chunk.text,
          source: chunk.metadata.source,
          source_type: chunk.metadata.sourceType,
          title: chunk.metadata.title,
          section: chunk.metadata.section,
          department: chunk.metadata.department,
          created_at: chunk.metadata.createdAt,
          chunk_index: chunk.metadata.chunkIndex,
          total_chunks: chunk.metadata.totalChunks,
          parent_id: chunk.metadata.parentId,
        },
      })),
    });
  }

  console.log(`Indexed ${chunks.length} chunks`);
}

// --- BM25 Search ---
class BM25Index {
  private tfidf: natural.TfIdf;
  private documents: Chunk[];

  constructor() {
    this.tfidf = new natural.TfIdf();
    this.documents = [];
  }

  addDocuments(chunks: Chunk[]) {
    for (const chunk of chunks) {
      this.tfidf.addDocument(chunk.text);
      this.documents.push(chunk);
    }
  }

  search(query: string, topK: number = 20): RetrievalResult[] {
    const scores: { index: number; score: number }[] = [];

    this.tfidf.tfidfs(query, (i, measure) => {
      scores.push({ index: i, score: measure as number });
    });

    return scores
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((s) => ({
        chunk: this.documents[s.index],
        score: s.score,
        source: "bm25" as const,
      }));
  }
}

// --- Hybrid Search with RRF ---
async function hybridSearch(
  query: string,
  options: {
    topK?: number;
    department?: string;
    sourceType?: string;
    dateAfter?: string;
  } = {}
): Promise<RetrievalResult[]> {
  const { topK = 5, department, sourceType, dateAfter } = options;
  const retrieveK = topK * 4; // Retrieve more for re-ranking

  // Build metadata filter
  const filter: any = { must: [] };
  if (department) {
    filter.must.push({
      key: "department",
      match: { value: department },
    });
  }
  if (sourceType) {
    filter.must.push({
      key: "source_type",
      match: { value: sourceType },
    });
  }
  if (dateAfter) {
    filter.must.push({
      key: "created_at",
      range: { gte: dateAfter },
    });
  }

  // 1. Vector search
  const queryEmbedding = (
    await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: query,
    })
  ).data[0].embedding;

  const vectorResults = await qdrant.search(COLLECTION_NAME, {
    vector: queryEmbedding,
    limit: retrieveK,
    filter: filter.must.length > 0 ? filter : undefined,
    with_payload: true,
  });

  // 2. BM25 search (in production, use Elasticsearch or similar)
  // Here we demonstrate the concept with in-memory BM25
  // In production, Qdrant's built-in full-text search or Elasticsearch handles this

  // 3. Reciprocal Rank Fusion
  const k = 60; // RRF constant
  const rrf_scores = new Map<string, { score: number; chunk: any }>();

  vectorResults.forEach((result, rank) => {
    const id = result.id as string;
    const existing = rrf_scores.get(id) || {
      score: 0,
      chunk: {
        id,
        text: (result.payload as any)?.text,
        metadata: result.payload,
      },
    };
    existing.score += 1 / (k + rank + 1);
    rrf_scores.set(id, existing);
  });

  // Sort by RRF score
  const fusedResults = Array.from(rrf_scores.entries())
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, retrieveK)
    .map(([id, data]) => ({
      chunk: data.chunk as Chunk,
      score: data.score,
      source: "hybrid" as const,
    }));

  return fusedResults;
}

// --- Re-ranking with Cohere ---
async function rerankResults(
  query: string,
  results: RetrievalResult[],
  topK: number = 5
): Promise<RetrievalResult[]> {
  if (results.length === 0) return [];

  const reranked = await cohere.rerank({
    model: "rerank-v3.5",
    query: query,
    documents: results.map((r) => r.chunk.text),
    topN: topK,
  });

  return reranked.results.map((r) => ({
    chunk: results[r.index].chunk,
    score: r.relevanceScore,
    source: results[r.index].source,
  }));
}

// --- Generate Answer ---
async function generateAnswer(
  question: string,
  results: RetrievalResult[]
): Promise<{ answer: string; sources: string[] }> {
  const context = results
    .map(
      (r, i) =>
        `[${i + 1}] Source: ${r.chunk.metadata.source}, Section: ${
          r.chunk.metadata.section || "N/A"
        }\n${r.chunk.text}`
    )
    .join("\n\n---\n\n");

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are a precise, helpful assistant. Answer the user's question 
using ONLY the provided context. Follow these rules:

1. If the context contains the answer, provide it with citations like [1], [2]
2. If the context does not contain enough information, say so clearly
3. Never make up information not in the context
4. Be concise but thorough
5. If multiple sources agree, cite all of them
6. If sources conflict, note the discrepancy

Context:
${context}`,
      },
      { role: "user", content: question },
    ],
    temperature: 0,
    max_tokens: 1000,
  });

  const answer = response.choices[0].message.content || "";
  const sources = results.map(
    (r) => `${r.chunk.metadata.source} (${r.chunk.metadata.section || "N/A"})`
  );

  return { answer, sources };
}

// --- Full Pipeline ---
async function ragPipeline(
  question: string,
  options: {
    department?: string;
    sourceType?: string;
    topK?: number;
  } = {}
) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`Question: ${question}`);
  console.log(`Filters: ${JSON.stringify(options)}`);

  // Step 1: Hybrid search
  console.log("\n1. Retrieving candidates...");
  const candidates = await hybridSearch(question, {
    topK: (options.topK || 5) * 4,
    department: options.department,
    sourceType: options.sourceType,
  });
  console.log(`   Found ${candidates.length} candidates`);

  // Step 2: Re-rank
  console.log("2. Re-ranking...");
  const reranked = await rerankResults(
    question,
    candidates,
    options.topK || 5
  );
  console.log(`   Top ${reranked.length} after re-ranking`);
  reranked.forEach((r, i) => {
    console.log(
      `   [${i + 1}] score=${r.score.toFixed(3)} source=${r.chunk.metadata.source}`
    );
  });

  // Step 3: Generate
  console.log("3. Generating answer...");
  const { answer, sources } = await generateAnswer(question, reranked);

  console.log(`\nAnswer: ${answer}`);
  console.log(`\nSources: ${sources.join(", ")}`);

  return { answer, sources, candidates: candidates.length };
}

// --- Example Usage ---
async function main() {
  await createIndex();

  // Ingest documents (run once)
  // const docs = loadDocuments("./docs/");
  // const chunks = docs.flatMap(chunkDocument);
  // await indexChunks(chunks);

  // Query with metadata filtering
  await ragPipeline("What is our refund policy for enterprise customers?", {
    department: "sales",
    topK: 5,
  });

  await ragPipeline("How do I set up CI/CD for our Node.js services?", {
    department: "engineering",
    sourceType: "markdown",
  });
}

main().catch(console.error);
```

### Advanced: Production RAG with Query Enhancement and Evaluation

```typescript
// advanced-rag.ts
// Production RAG with HyDE, multi-query, re-ranking, evaluation metrics,
// streaming responses, and caching

import OpenAI from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";
import { CohereClient } from "cohere-ai";
import { createHash } from "crypto";
import { Redis } from "ioredis";

// --- Types ---
interface RAGConfig {
  embeddingModel: string;
  llmModel: string;
  chunkSize: number;
  chunkOverlap: number;
  retrieveTopK: number;
  rerankTopK: number;
  useHyDE: boolean;
  useMultiQuery: boolean;
  useReranking: boolean;
  cacheEnabled: boolean;
  cacheTTL: number;
}

interface RAGResponse {
  answer: string;
  sources: Array<{
    text: string;
    source: string;
    score: number;
  }>;
  metadata: {
    totalCandidates: number;
    retrievalTimeMs: number;
    generationTimeMs: number;
    cacheHit: boolean;
    queryEnhancement: string;
  };
}

interface EvalMetrics {
  faithfulness: number;
  answerRelevance: number;
  contextRelevance: number;
  retrievalPrecision: number;
}

// --- Configuration ---
const DEFAULT_CONFIG: RAGConfig = {
  embeddingModel: "text-embedding-3-large",
  llmModel: "gpt-4o",
  chunkSize: 512,
  chunkOverlap: 50,
  retrieveTopK: 20,
  rerankTopK: 5,
  useHyDE: true,
  useMultiQuery: true,
  useReranking: true,
  cacheEnabled: true,
  cacheTTL: 3600, // 1 hour
};

// --- Query Enhancement ---
class QueryEnhancer {
  private openai: OpenAI;

  constructor(openai: OpenAI) {
    this.openai = openai;
  }

  // HyDE: Generate hypothetical answer, embed that instead
  async generateHyDE(query: string): Promise<string> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini", // Cheaper model for HyDE
      messages: [
        {
          role: "system",
          content: `Generate a hypothetical paragraph that would answer the 
following question. Write it as if it were an excerpt from a document, not as a 
response to a question. Be specific and factual in tone.`,
        },
        { role: "user", content: query },
      ],
      temperature: 0.3,
      max_tokens: 200,
    });
    return response.choices[0].message.content || query;
  }

  // Multi-query: Generate diverse query variations
  async generateMultiQuery(query: string): Promise<string[]> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Generate 3 different versions of the following search query. 
Each version should approach the topic from a different angle or use different 
keywords. Return ONLY the queries, one per line, no numbering or bullet points.`,
        },
        { role: "user", content: query },
      ],
      temperature: 0.7,
      max_tokens: 200,
    });

    const variations =
      response.choices[0].message.content?.split("\n").filter(Boolean) || [];
    return [query, ...variations]; // Include original query
  }

  // Query decomposition for complex questions
  async decomposeQuery(query: string): Promise<string[]> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Determine if this question needs to be broken into sub-questions 
for better retrieval. If yes, return the sub-questions (one per line). If the 
question is simple enough, return it as-is. No numbering or bullets.`,
        },
        { role: "user", content: query },
      ],
      temperature: 0,
      max_tokens: 300,
    });

    return (
      response.choices[0].message.content?.split("\n").filter(Boolean) || [
        query,
      ]
    );
  }
}

// --- Caching ---
class RAGCache {
  private redis: Redis;
  private ttl: number;

  constructor(redisUrl: string, ttl: number) {
    this.redis = new Redis(redisUrl);
    this.ttl = ttl;
  }

  private hashQuery(query: string, filters: any): string {
    return createHash("sha256")
      .update(JSON.stringify({ query, filters }))
      .digest("hex");
  }

  async get(query: string, filters: any): Promise<RAGResponse | null> {
    const key = `rag:${this.hashQuery(query, filters)}`;
    const cached = await this.redis.get(key);
    if (cached) {
      const response = JSON.parse(cached) as RAGResponse;
      response.metadata.cacheHit = true;
      return response;
    }
    return null;
  }

  async set(
    query: string,
    filters: any,
    response: RAGResponse
  ): Promise<void> {
    const key = `rag:${this.hashQuery(query, filters)}`;
    await this.redis.setex(key, this.ttl, JSON.stringify(response));
  }
}

// --- Evaluation ---
class RAGEvaluator {
  private openai: OpenAI;

  constructor(openai: OpenAI) {
    this.openai = openai;
  }

  async evaluate(
    question: string,
    answer: string,
    contexts: string[],
    groundTruth?: string
  ): Promise<EvalMetrics> {
    // Faithfulness: Is the answer grounded in the context?
    const faithfulness = await this.scoreFaithfulness(answer, contexts);

    // Answer relevance: Does the answer address the question?
    const answerRelevance = await this.scoreAnswerRelevance(question, answer);

    // Context relevance: Are the retrieved contexts relevant?
    const contextRelevance = await this.scoreContextRelevance(
      question,
      contexts
    );

    // Retrieval precision: Ground truth based (if available)
    const retrievalPrecision = groundTruth
      ? await this.scoreRetrievalPrecision(contexts, groundTruth)
      : -1;

    return {
      faithfulness,
      answerRelevance,
      contextRelevance,
      retrievalPrecision,
    };
  }

  private async scoreFaithfulness(
    answer: string,
    contexts: string[]
  ): Promise<number> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Score the faithfulness of the answer to the provided context. 
A faithful answer ONLY contains information present in the context.
Return a JSON object: { "score": <0.0-1.0>, "reason": "<brief explanation>" }`,
        },
        {
          role: "user",
          content: `Context:\n${contexts.join("\n---\n")}\n\nAnswer:\n${answer}`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(
      response.choices[0].message.content || '{"score": 0}'
    );
    return result.score;
  }

  private async scoreAnswerRelevance(
    question: string,
    answer: string
  ): Promise<number> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Score how well the answer addresses the question. 1.0 = perfectly 
addresses all aspects. 0.0 = completely irrelevant.
Return a JSON object: { "score": <0.0-1.0>, "reason": "<brief explanation>" }`,
        },
        {
          role: "user",
          content: `Question: ${question}\n\nAnswer: ${answer}`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(
      response.choices[0].message.content || '{"score": 0}'
    );
    return result.score;
  }

  private async scoreContextRelevance(
    question: string,
    contexts: string[]
  ): Promise<number> {
    let relevantCount = 0;

    for (const ctx of contexts) {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `Is this context relevant to answering the question? 
Return JSON: { "relevant": true/false }`,
          },
          {
            role: "user",
            content: `Question: ${question}\n\nContext: ${ctx}`,
          },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(
        response.choices[0].message.content || '{"relevant": false}'
      );
      if (result.relevant) relevantCount++;
    }

    return relevantCount / contexts.length;
  }

  private async scoreRetrievalPrecision(
    contexts: string[],
    groundTruth: string
  ): Promise<number> {
    let containsAnswer = 0;

    for (const ctx of contexts) {
      if (
        ctx.toLowerCase().includes(groundTruth.toLowerCase().slice(0, 50))
      ) {
        containsAnswer++;
      }
    }

    return containsAnswer > 0 ? 1.0 : 0.0;
  }
}

// --- Production RAG Service ---
class ProductionRAGService {
  private openai: OpenAI;
  private qdrant: QdrantClient;
  private cohere: CohereClient;
  private queryEnhancer: QueryEnhancer;
  private cache: RAGCache;
  private evaluator: RAGEvaluator;
  private config: RAGConfig;
  private collectionName: string;

  constructor(
    config: Partial<RAGConfig> = {},
    collectionName: string = "production-kb"
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.collectionName = collectionName;
    this.openai = new OpenAI();
    this.qdrant = new QdrantClient({ url: process.env.QDRANT_URL });
    this.cohere = new CohereClient({
      token: process.env.COHERE_API_KEY,
    });
    this.queryEnhancer = new QueryEnhancer(this.openai);
    this.cache = new RAGCache(
      process.env.REDIS_URL || "redis://localhost:6379",
      this.config.cacheTTL
    );
    this.evaluator = new RAGEvaluator(this.openai);
  }

  async query(
    question: string,
    filters: Record<string, any> = {},
    options: { stream?: boolean; evaluate?: boolean } = {}
  ): Promise<RAGResponse> {
    const startTime = Date.now();

    // Check cache
    if (this.config.cacheEnabled) {
      const cached = await this.cache.get(question, filters);
      if (cached) {
        console.log("Cache hit!");
        return cached;
      }
    }

    // Step 1: Query enhancement
    let searchQueries: string[] = [question];
    let queryMethod = "original";

    if (this.config.useMultiQuery) {
      searchQueries = await this.queryEnhancer.generateMultiQuery(question);
      queryMethod = "multi-query";
    }

    // Step 2: Retrieve candidates (from all query variations)
    const retrievalStart = Date.now();
    const allCandidates = new Map<string, any>();

    for (const sq of searchQueries) {
      let queryForSearch = sq;

      // Apply HyDE to each query variation
      if (this.config.useHyDE) {
        queryForSearch = await this.queryEnhancer.generateHyDE(sq);
        queryMethod += "+hyde";
      }

      const embedding = (
        await this.openai.embeddings.create({
          model: this.config.embeddingModel,
          input: queryForSearch,
        })
      ).data[0].embedding;

      // Build Qdrant filter
      const qdrantFilter: any = { must: [] };
      for (const [key, value] of Object.entries(filters)) {
        qdrantFilter.must.push({ key, match: { value } });
      }

      const results = await this.qdrant.search(this.collectionName, {
        vector: embedding,
        limit: this.config.retrieveTopK,
        filter: qdrantFilter.must.length > 0 ? qdrantFilter : undefined,
        with_payload: true,
      });

      // Deduplicate by chunk ID
      for (const result of results) {
        const id = result.id as string;
        if (
          !allCandidates.has(id) ||
          result.score > allCandidates.get(id).score
        ) {
          allCandidates.set(id, result);
        }
      }
    }

    const candidates = Array.from(allCandidates.values()).sort(
      (a, b) => b.score - a.score
    );
    const retrievalTimeMs = Date.now() - retrievalStart;

    // Step 3: Re-rank
    let finalResults = candidates;
    if (this.config.useReranking && candidates.length > 0) {
      const reranked = await this.cohere.rerank({
        model: "rerank-v3.5",
        query: question,
        documents: candidates.map(
          (c) => (c.payload as any)?.text || ""
        ),
        topN: this.config.rerankTopK,
      });

      finalResults = reranked.results.map((r) => ({
        ...candidates[r.index],
        score: r.relevanceScore,
      }));
    } else {
      finalResults = candidates.slice(0, this.config.rerankTopK);
    }

    // Step 4: Generate answer
    const generationStart = Date.now();
    const context = finalResults
      .map(
        (r, i) =>
          `[${i + 1}] (Source: ${(r.payload as any)?.source || "unknown"})\n${
            (r.payload as any)?.text || ""
          }`
      )
      .join("\n\n---\n\n");

    const response = await this.openai.chat.completions.create({
      model: this.config.llmModel,
      messages: [
        {
          role: "system",
          content: `You are a precise assistant. Answer using ONLY the provided context.
Cite sources using [1], [2], etc. If the context is insufficient, say so.

Context:
${context}`,
        },
        { role: "user", content: question },
      ],
      temperature: 0,
      max_tokens: 1500,
      stream: false,
    });

    const answer = response.choices[0].message.content || "";
    const generationTimeMs = Date.now() - generationStart;

    // Build response
    const ragResponse: RAGResponse = {
      answer,
      sources: finalResults.map((r) => ({
        text: ((r.payload as any)?.text || "").slice(0, 200),
        source: (r.payload as any)?.source || "unknown",
        score: r.score,
      })),
      metadata: {
        totalCandidates: allCandidates.size,
        retrievalTimeMs,
        generationTimeMs,
        cacheHit: false,
        queryEnhancement: queryMethod,
      },
    };

    // Step 5: Evaluate (optional)
    if (options.evaluate) {
      const metrics = await this.evaluator.evaluate(
        question,
        answer,
        finalResults.map((r) => (r.payload as any)?.text || "")
      );
      console.log("Evaluation metrics:", metrics);
    }

    // Cache the response
    if (this.config.cacheEnabled) {
      await this.cache.set(question, filters, ragResponse);
    }

    return ragResponse;
  }

  // Streaming response variant
  async *queryStream(
    question: string,
    filters: Record<string, any> = {}
  ): AsyncGenerator<string> {
    // Retrieval steps (same as above, abbreviated for clarity)
    const embedding = (
      await this.openai.embeddings.create({
        model: this.config.embeddingModel,
        input: question,
      })
    ).data[0].embedding;

    const results = await this.qdrant.search(this.collectionName, {
      vector: embedding,
      limit: this.config.retrieveTopK,
      with_payload: true,
    });

    const context = results
      .slice(0, this.config.rerankTopK)
      .map(
        (r, i) =>
          `[${i + 1}] ${(r.payload as any)?.text || ""}`
      )
      .join("\n\n---\n\n");

    // Stream the generation
    const stream = await this.openai.chat.completions.create({
      model: this.config.llmModel,
      messages: [
        {
          role: "system",
          content: `Answer using ONLY the context. Cite with [1], [2], etc.\n\nContext:\n${context}`,
        },
        { role: "user", content: question },
      ],
      temperature: 0,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) yield content;
    }
  }
}

// --- Usage ---
async function main() {
  const rag = new ProductionRAGService({
    useHyDE: true,
    useMultiQuery: true,
    useReranking: true,
    cacheEnabled: true,
  });

  // Standard query
  const result = await rag.query(
    "What is our approach to database migrations in the Node.js services?",
    { department: "engineering" },
    { evaluate: true }
  );

  console.log("\nAnswer:", result.answer);
  console.log("\nSources:", result.sources);
  console.log("\nMetadata:", result.metadata);

  // Streaming query
  console.log("\n--- Streaming Response ---");
  for await (const chunk of rag.queryStream(
    "How should I handle error codes in the API?"
  )) {
    process.stdout.write(chunk);
  }
  console.log("\n");
}

main().catch(console.error);
```

### Production: Scalable Multi-Tenant RAG Service

```typescript
// production-rag-service.ts
// Express API wrapping the RAG service with multi-tenancy, rate limiting,
// monitoring, and A/B testing for retrieval strategies

import express, { Request, Response, NextFunction } from "express";
import { ProductionRAGService } from "./advanced-rag";
import { createHash } from "crypto";

// --- Multi-Tenant RAG Manager ---
class MultiTenantRAGManager {
  private tenants: Map<string, ProductionRAGService> = new Map();

  getOrCreateTenant(tenantId: string): ProductionRAGService {
    if (!this.tenants.has(tenantId)) {
      this.tenants.set(
        tenantId,
        new ProductionRAGService(
          { cacheEnabled: true },
          `kb-${tenantId}` // Separate collection per tenant
        )
      );
    }
    return this.tenants.get(tenantId)!;
  }
}

// --- A/B Testing for Retrieval Strategies ---
interface ABTestConfig {
  name: string;
  variants: {
    name: string;
    weight: number; // 0.0 to 1.0
    config: Partial<{
      useHyDE: boolean;
      useMultiQuery: boolean;
      useReranking: boolean;
      retrieveTopK: number;
      rerankTopK: number;
    }>;
  }[];
}

class RetrievalABTest {
  private config: ABTestConfig;
  private results: Map<
    string,
    { queries: number; avgLatency: number; avgFaithfulness: number }
  > = new Map();

  constructor(config: ABTestConfig) {
    this.config = config;
    for (const variant of config.variants) {
      this.results.set(variant.name, {
        queries: 0,
        avgLatency: 0,
        avgFaithfulness: 0,
      });
    }
  }

  selectVariant(userId: string): (typeof this.config.variants)[0] {
    // Deterministic assignment based on user ID
    const hash = createHash("md5").update(userId).digest("hex");
    const value = parseInt(hash.slice(0, 8), 16) / 0xffffffff;

    let cumWeight = 0;
    for (const variant of this.config.variants) {
      cumWeight += variant.weight;
      if (value < cumWeight) return variant;
    }
    return this.config.variants[this.config.variants.length - 1];
  }

  recordResult(
    variantName: string,
    latencyMs: number,
    faithfulness: number
  ) {
    const current = this.results.get(variantName)!;
    const n = current.queries;
    this.results.set(variantName, {
      queries: n + 1,
      avgLatency: (current.avgLatency * n + latencyMs) / (n + 1),
      avgFaithfulness:
        (current.avgFaithfulness * n + faithfulness) / (n + 1),
    });
  }

  getReport(): Record<string, any> {
    return Object.fromEntries(this.results);
  }
}

// --- Monitoring ---
class RAGMonitor {
  private metrics: {
    totalQueries: number;
    cacheHits: number;
    avgRetrievalMs: number;
    avgGenerationMs: number;
    avgTotalMs: number;
    errors: number;
    queriesPerMinute: number[];
  };

  constructor() {
    this.metrics = {
      totalQueries: 0,
      cacheHits: 0,
      avgRetrievalMs: 0,
      avgGenerationMs: 0,
      avgTotalMs: 0,
      errors: 0,
      queriesPerMinute: [],
    };
  }

  recordQuery(metadata: {
    retrievalTimeMs: number;
    generationTimeMs: number;
    cacheHit: boolean;
    error?: boolean;
  }) {
    const n = this.metrics.totalQueries;
    this.metrics.totalQueries = n + 1;
    if (metadata.cacheHit) this.metrics.cacheHits++;
    if (metadata.error) this.metrics.errors++;

    const total = metadata.retrievalTimeMs + metadata.generationTimeMs;
    this.metrics.avgRetrievalMs =
      (this.metrics.avgRetrievalMs * n + metadata.retrievalTimeMs) / (n + 1);
    this.metrics.avgGenerationMs =
      (this.metrics.avgGenerationMs * n + metadata.generationTimeMs) / (n + 1);
    this.metrics.avgTotalMs =
      (this.metrics.avgTotalMs * n + total) / (n + 1);
  }

  getMetrics() {
    return {
      ...this.metrics,
      cacheHitRate:
        this.metrics.totalQueries > 0
          ? this.metrics.cacheHits / this.metrics.totalQueries
          : 0,
      errorRate:
        this.metrics.totalQueries > 0
          ? this.metrics.errors / this.metrics.totalQueries
          : 0,
    };
  }
}

// --- Express API ---
const app = express();
app.use(express.json());

const tenantManager = new MultiTenantRAGManager();
const monitor = new RAGMonitor();
const abTest = new RetrievalABTest({
  name: "hyde-vs-multiquery",
  variants: [
    {
      name: "control",
      weight: 0.33,
      config: { useHyDE: false, useMultiQuery: false, useReranking: true },
    },
    {
      name: "hyde",
      weight: 0.33,
      config: { useHyDE: true, useMultiQuery: false, useReranking: true },
    },
    {
      name: "multiquery",
      weight: 0.34,
      config: { useHyDE: false, useMultiQuery: true, useReranking: true },
    },
  ],
});

// Auth middleware (simplified)
function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers["x-api-key"] as string;
  if (!apiKey) {
    return res.status(401).json({ error: "API key required" });
  }
  // In production: validate API key, extract tenant ID
  (req as any).tenantId = apiKey.slice(0, 8); // Simplified
  (req as any).userId = apiKey;
  next();
}

// Rate limiting middleware (simplified)
const rateLimits = new Map<string, { count: number; resetAt: number }>();

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const tenantId = (req as any).tenantId;
  const now = Date.now();
  const limit = rateLimits.get(tenantId);

  if (!limit || now > limit.resetAt) {
    rateLimits.set(tenantId, { count: 1, resetAt: now + 60000 });
    next();
  } else if (limit.count < 100) {
    // 100 req/min
    limit.count++;
    next();
  } else {
    res.status(429).json({ error: "Rate limit exceeded. Max 100 req/min." });
  }
}

// Query endpoint
app.post(
  "/api/v1/query",
  authMiddleware,
  rateLimitMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { question, filters = {}, stream = false } = req.body;
      const tenantId = (req as any).tenantId;
      const userId = (req as any).userId;

      if (!question || typeof question !== "string") {
        return res
          .status(400)
          .json({ error: "question is required and must be a string" });
      }

      const rag = tenantManager.getOrCreateTenant(tenantId);

      if (stream) {
        // Server-Sent Events for streaming
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        for await (const chunk of rag.queryStream(question, filters)) {
          res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
        }
        res.write("data: [DONE]\n\n");
        res.end();
      } else {
        const result = await rag.query(question, filters);

        monitor.recordQuery({
          retrievalTimeMs: result.metadata.retrievalTimeMs,
          generationTimeMs: result.metadata.generationTimeMs,
          cacheHit: result.metadata.cacheHit,
        });

        res.json({
          answer: result.answer,
          sources: result.sources,
          metadata: result.metadata,
        });
      }
    } catch (error: any) {
      monitor.recordQuery({
        retrievalTimeMs: 0,
        generationTimeMs: 0,
        cacheHit: false,
        error: true,
      });
      console.error("Query error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Document ingestion endpoint
app.post(
  "/api/v1/ingest",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { documents } = req.body;
      const tenantId = (req as any).tenantId;

      if (!Array.isArray(documents) || documents.length === 0) {
        return res
          .status(400)
          .json({ error: "documents array is required" });
      }

      // In production: queue this as a background job
      // For now: process synchronously
      const rag = tenantManager.getOrCreateTenant(tenantId);

      // Process documents...
      res.json({
        status: "ingesting",
        documentCount: documents.length,
        message: "Documents are being processed. Check /api/v1/ingest/status",
      });
    } catch (error: any) {
      console.error("Ingestion error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Monitoring endpoints
app.get("/api/v1/metrics", authMiddleware, (req, res) => {
  res.json(monitor.getMetrics());
});

app.get("/api/v1/ab-test/report", authMiddleware, (req, res) => {
  res.json(abTest.getReport());
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`RAG API server running on port ${PORT}`);
});

export { app };
```

---

## 12. Projects

### Mini Project: Chat with a PDF

**Goal:** Upload a PDF, chunk it, embed it, and ask questions.

```
Requirements:
1. Accept a PDF file upload via Express endpoint
2. Extract text using pdf-parse
3. Chunk into 512-token passages with 50-token overlap
4. Embed with text-embedding-3-small
5. Store in ChromaDB
6. Expose a /ask endpoint that retrieves + generates
7. Return the answer with page number citations

Architecture:
  [Upload PDF] --> [Extract Text] --> [Chunk] --> [Embed] --> [ChromaDB]
                                                                  |
  [User Question] --> [Embed Query] --> [Search ChromaDB] --> [Top-5 Chunks]
                                                                  |
                                                          [GPT-4o Generate]
                                                                  |
                                                          [Answer + Citations]

Stretch goals:
- Support multiple PDFs
- Show which page the answer came from
- Highlight relevant passages
- Add a simple React frontend with a chat interface
```

**Key files to create:**
- `server.ts` -- Express server with upload and query endpoints
- `pdf-processor.ts` -- PDF loading, cleaning, chunking
- `embedder.ts` -- Embedding wrapper with batching
- `retriever.ts` -- ChromaDB search logic
- `generator.ts` -- LLM answer generation with citations

### Medium Project: Knowledge Base with Hybrid Search

**Goal:** Build a knowledge base that ingests multiple document types, supports
metadata filtering, hybrid search, and returns answers with citations.

```
Requirements:
1. Ingest PDFs, Markdown files, and HTML pages
2. Extract metadata (title, author, date, section)
3. Chunk with document-aware strategy (headers for MD, sections for PDF)
4. Implement hybrid search (vector + BM25 with RRF)
5. Metadata filtering (by source type, date range, department)
6. Citation in answers (source, page/section, relevance score)
7. Basic evaluation dashboard showing retrieval metrics

Architecture:
  +------------------+
  | Document Loader  |
  | (PDF, MD, HTML)  |
  +--------+---------+
           |
  +--------+---------+
  | Metadata Extract |
  | + Cleaning       |
  +--------+---------+
           |
  +--------+---------+     +---------+
  | Chunker          | --> | BM25    |
  | (doc-aware)      |     | Index   |
  +--------+---------+     +---------+
           |                    |
  +--------+---------+         |
  | Embedder         |         |
  | (batch, cache)   |         |
  +--------+---------+         |
           |                   |
  +--------+---------+        |
  | Qdrant           |        |
  | (vector index)   |        |
  +--------+---------+        |
           |                   |
  +--------+-------------------+
  | Hybrid Search (RRF)        |
  +--------+-------------------+
           |
  +--------+---------+
  | Re-ranker        |
  | (Cohere)         |
  +--------+---------+
           |
  +--------+---------+
  | Answer Generator |
  | (GPT-4o)         |
  +------------------+

Evaluation Dashboard:
  - Per-query metrics (faithfulness, relevance)
  - Aggregate metrics over time
  - Failed query analysis
  - Source coverage analysis
```

### Advanced Project: Production RAG API

**Goal:** Build a production-ready, multi-tenant RAG API service.

```
Requirements:
1. Multi-tenant: Each API key maps to isolated document collections
2. Document ingestion pipeline with background processing (Bull queue)
3. Hybrid search with configurable strategies per tenant
4. Re-ranking with Cohere
5. Query enhancement (HyDE + multi-query)
6. Redis caching with intelligent invalidation
7. Streaming responses via SSE
8. A/B testing framework for retrieval strategies
9. Comprehensive monitoring and observability
10. Evaluation pipeline with RAGAS metrics

Architecture:
  +---+---+---+---+---+
  | API Gateway       |
  | (Rate limit, auth)|
  +--------+----------+
           |
  +--------+----------+
  | RAG Router        |
  | (A/B test assign) |
  +--------+----------+
           |
  +---+----+----+---+
  |   |         |   |
  v   v         v   v
 [Strategy A] [Strategy B] [Strategy C]
  (baseline)  (HyDE)       (multi-query)
       \        |          /
        \       |         /
  +------+------+--------+
  | Result Aggregator     |
  | + Re-ranker           |
  +--------+--------------+
           |
  +--------+---------+    +--------+
  | LLM Generation   |--->| Redis  |
  | (stream/batch)   |    | Cache  |
  +--------+---------+    +--------+
           |
  +--------+---------+
  | Evaluation       |
  | + Monitoring      |
  +-------------------+

Tech stack:
  - Express + TypeScript
  - Qdrant (vector DB)
  - Redis (caching + rate limiting)
  - Bull (job queue for ingestion)
  - OpenAI (embeddings + generation)
  - Cohere (re-ranking)
  - Prometheus + Grafana (monitoring)
  
Evaluation:
  - Automated nightly eval runs against test question set
  - A/B test dashboard comparing retrieval strategies
  - Alert on quality degradation
  - Weekly report on cache hit rates, latency P50/P95/P99
```

---

## 13. Interview Questions

### Q1: What is RAG and why is it preferred over fine-tuning for most use cases?

**Answer:** RAG (Retrieval-Augmented Generation) is a pattern where you retrieve relevant
documents from an external knowledge base and provide them as context to an LLM for answer
generation. It is preferred over fine-tuning because: (1) Knowledge can be updated in
real-time by updating documents, not retraining. (2) Answers are grounded in retrieved
sources, reducing hallucination. (3) It is dramatically cheaper -- no GPU training costs.
(4) It provides transparency through source citations. Fine-tuning is only preferred when
you need to change HOW the model responds (style, tone, format) rather than WHAT it knows.

### Q2: Explain the difference between bi-encoders and cross-encoders. When do you use each?

**Answer:** Bi-encoders encode the query and document independently into separate vectors,
then compare them with cosine similarity. They are fast because document embeddings can be
pre-computed and indexed. Cross-encoders process the query and document together as a single
input, allowing cross-attention between all tokens. They are more accurate but much slower
because they cannot pre-compute. In practice, you use bi-encoders for initial retrieval
(searching millions of documents quickly) and cross-encoders for re-ranking (re-scoring the
top 20-50 candidates for better precision).

### Q3: What is the optimal chunk size and why?

**Answer:** The 2026 consensus is approximately 512 tokens for general-purpose RAG. This
balances two competing forces: larger chunks provide more context but dilute the embedding
(the vector represents the "average" meaning), while smaller chunks are more precise but
may lack sufficient context to be self-contained. 512 tokens is large enough to contain a
complete thought or paragraph, but small enough that the embedding accurately represents the
specific content. However, the optimal size depends on your data and use case -- you should
always measure retrieval quality and adjust. FAQ-style content may work better at 256 tokens,
while legal documents may need 768-1024.

### Q4: How does HNSW work? Why is it the dominant ANN algorithm?

**Answer:** HNSW (Hierarchical Navigable Small World) builds a multi-layer graph where each
layer has progressively fewer nodes. The top layer has few nodes with long-range connections
for coarse search. Lower layers have more nodes with shorter connections for fine-grained
search. To find nearest neighbors, you start at the top layer, greedily navigate to the
closest node, then drop to the next layer and repeat. This gives O(log n) search complexity.
HNSW dominates because it offers the best trade-off between recall (accuracy), speed, and
memory usage. It does not require a training step (unlike IVF), and its performance is
consistent and tunable via the M, efConstruction, and efSearch parameters.

### Q5: What is hybrid search and why does it outperform pure vector search?

**Answer:** Hybrid search combines vector (semantic) search with keyword (BM25) search and
merges results using a fusion algorithm like Reciprocal Rank Fusion (RRF). It outperforms
pure vector search because vector embeddings are weak at exact keyword matching -- they
treat identifiers like "E-4012," proper nouns, and technical acronyms as generic tokens.
BM25 excels at these exact matches because it scores based on term frequency and inverse
document frequency. By combining both, you get semantic understanding from vectors and
exact matching from BM25. Research consistently shows hybrid search improves recall by
10-15% over either method alone.

### Q6: Explain Reciprocal Rank Fusion (RRF). Why k=60?

**Answer:** RRF combines ranked results from multiple retrieval systems using the formula:
score(d) = sum(1 / (k + rank_i)) for each system i. Each document gets a score based on its
rank in each system, and documents appearing in multiple systems get boosted. The constant
k=60 controls how much weight is given to lower-ranked documents -- higher k means more
uniform weighting, lower k amplifies differences between ranks. k=60 was empirically found
to work well across diverse datasets in the original paper. It ensures that a document
ranked #1 in one system (score 1/61 = 0.0164) does not overwhelmingly dominate a document
ranked #5 (score 1/65 = 0.0154).

### Q7: What is HyDE and when should you use it?

**Answer:** HyDE (Hypothetical Document Embeddings) generates a hypothetical answer to the
query using an LLM, then embeds that hypothetical answer instead of the original query for
retrieval. It works because queries and documents live in different embedding spaces --
"What is our refund policy?" (question-space) vs "Customers may return items within 30
days..." (answer-space). By embedding a hypothetical answer, HyDE bridges this gap. Use
HyDE when queries are short or vague, when documents are in statement form (policies,
manuals), or when you see a gap between query semantics and document semantics. Do not use
HyDE for factual keyword lookups or when the query already contains the exact terms that
appear in the target documents.

### Q8: How do you evaluate a RAG pipeline? What metrics do you use?

**Answer:** RAG evaluation has two dimensions: retrieval quality and generation quality.
For retrieval: Recall@K (fraction of relevant docs in top-K), Precision@K (fraction of
top-K that are relevant), MRR (reciprocal rank of first relevant doc), NDCG (ranking
quality weighted by position). For generation: Faithfulness (does the answer only use
information from retrieved context?), Answer Relevance (does it address the question?),
Context Relevance (are the retrieved docs relevant?). The RAGAS framework combines these
into a unified evaluation. In practice, you need a test set of question-answer pairs with
known relevant documents to compute these metrics automatically.

### Q9: What is contextual retrieval and how does it improve RAG?

**Answer:** Contextual retrieval, introduced by Anthropic, prepends a context description
to each chunk before embedding. For example, a chunk saying "Returns must be within 30
days" gets a prefix like "This is from Acme Corp's Return Policy, section on eligibility."
This makes the embedding more specific and improves retrieval accuracy by 35-49% according
to Anthropic's benchmarks. The process requires one LLM call per chunk during ingestion to
generate the context prefix, but this is a one-time cost using a cheap model. The benefit
is that chunks become self-contained, eliminating the problem of chunks that are
individually meaningless without their surrounding document context.

### Q10: Describe the agentic RAG pattern and when you would use it over basic RAG.

**Answer:** Agentic RAG wraps the retrieval process in an AI agent loop. Instead of a
single retrieve-then-generate step, an LLM agent decides which retrieval strategy to use,
evaluates result quality, and iterates if needed. The agent can choose between multiple
indexes, rephrase queries, decompose complex questions, and fall back to web search. Use
agentic RAG when: questions are complex and may require multiple retrieval strategies,
the knowledge base spans multiple domains or indexes, answer quality is critical and worth
the extra latency, or users ask multi-hop questions that require combining information from
different sources. Basic RAG is sufficient for simple Q&A over a single knowledge base.

### Q11: How do you handle document updates in a production RAG system?

**Answer:** Document updates require careful handling: (1) Track document versions using
content hashes. When a document changes, detect the change and re-process only the changed
document. (2) Delete old chunks for that document from the vector DB. (3) Re-chunk and
re-embed the updated document. (4) Upsert new chunks. (5) Invalidate any cached query
results that cited the updated document. For large-scale systems, use a change detection
pipeline (file watchers, webhook triggers, or polling) and process updates through a job
queue. Never re-embed your entire knowledge base just because one document changed.

### Q12: What is parent-child chunking and when is it useful?

**Answer:** Parent-child chunking stores documents at two granularity levels. Small "child"
chunks (e.g., 256 tokens) are used for search -- their focused embeddings match queries
precisely. When a child chunk matches, you return its "parent" chunk (e.g., 2000 tokens)
to the LLM for context. This gives you both precise retrieval and rich context. It is
useful for long-form documents where a small passage matches the query but the LLM needs
surrounding paragraphs to generate a good answer. For example, a child chunk about a
specific API parameter matches the query, but the parent chunk provides the full API
endpoint description, authentication requirements, and example request/response.

### Q13: How do you handle multi-modal documents (text + tables + images)?

**Answer:** Multi-modal documents require specialized processing: (1) Tables: Extract
tables separately, convert to markdown or natural language descriptions, embed these as
separate chunks with metadata indicating they are tables. (2) Images: Use a vision model
(GPT-4o, Claude) to generate text descriptions of each image, embed the descriptions.
Store the original image reference in metadata for display. (3) Code blocks: Extract code
with language tags, embed separately with metadata. Consider embedding both the code and
a natural language summary. (4) Charts/graphs: Use vision models to describe the data
and trends shown. The key principle is that everything must become text for embedding,
but preserve the original format reference in metadata for the LLM and end user.

### Q14: What are the tradeoffs between Qdrant, Pinecone, and pgvector?

**Answer:** Qdrant (self-hosted, Rust-based): Best raw performance, excellent filtering,
open-source with a managed cloud option, but requires infrastructure management. Good for
teams comfortable with DevOps. Pinecone (fully managed): Zero infrastructure overhead,
excellent developer experience, but expensive at scale and creates vendor lock-in. Good
for startups wanting to move fast. pgvector (Postgres extension): Keeps the stack simple
by adding vectors to an existing database, supports SQL-based filtering, but performance
degrades past a few million vectors and lacks advanced features like built-in hybrid
search. Good for teams already using Postgres who want simplicity. The right choice depends
on scale requirements, team expertise, and budget.

### Q15: How do you reduce hallucination in a RAG system?

**Answer:** Multiple complementary strategies: (1) Strong system prompts that instruct the
LLM to answer ONLY from provided context and say "I don't know" when context is
insufficient. (2) Re-ranking to ensure the most relevant chunks are in the context. (3)
Contextual retrieval to make chunks self-contained. (4) Evaluation pipeline that measures
faithfulness (whether claims are grounded in sources) and alerts on low scores. (5)
Citation requirements -- forcing the LLM to cite specific sources for each claim makes
hallucination easier to detect. (6) Temperature=0 for factual queries. (7) Asking the LLM
to first extract relevant quotes from the context, then answer based on those quotes (a
form of chain-of-thought for RAG). (8) Post-generation validation that checks if the
answer contains claims not supported by any retrieved chunk.

### Q16: Explain the tradeoffs in choosing embedding dimensionality.

**Answer:** Higher dimensions (e.g., 3072) capture more nuanced semantic differences but
require more storage, memory, and search time. Lower dimensions (e.g., 256) are faster
and cheaper but may conflate semantically different concepts. With Matryoshka embeddings
(like OpenAI's text-embedding-3), you can truncate dimensions post-hoc: 3072-dim for
maximum quality, 1536 for a good balance, 256 for fast approximate search. A production
pattern is two-stage search: use 256-dim for fast initial retrieval (narrowing millions
to hundreds), then re-score with full 3072-dim for final ranking. At 1M vectors, 3072-dim
requires ~12GB vs ~1GB for 256-dim.

---

## 14. Common Mistakes

### Mistake 1: Not Cleaning Documents Before Chunking

**The problem:** Raw text from PDFs includes headers, footers, page numbers, watermarks,
and formatting artifacts on every page. These repeat across every chunk and pollute the
embeddings.

**The fix:** Build a cleaning pipeline that strips repeated headers/footers, removes page
numbers, normalizes whitespace, and fixes encoding issues. Test your cleaner on 10 sample
documents and manually inspect the output.

### Mistake 2: Using One Chunk Size for All Document Types

**The problem:** FAQs need small chunks (128-256 tokens) for precise matching. Legal
contracts need larger chunks (768-1024) for context. Using 512 for everything loses quality
on both extremes.

**The fix:** Analyze your document types and create chunking strategies per type. Short-form
content (FAQs, API docs) gets smaller chunks. Long-form narrative content gets larger chunks.
Use document-aware chunking that respects natural boundaries.

### Mistake 3: Ignoring Metadata

**The problem:** Without metadata, you cannot filter results by department, date, or
document type. Every query searches the entire corpus, returning potentially outdated or
irrelevant results from the wrong department.

**The fix:** Extract rich metadata during ingestion. Index metadata fields in your vector
database for fast filtering. Always include source, date, department, and document type
at minimum.

### Mistake 4: Not Using Re-ranking

**The problem:** Vector search returns the "most similar" chunks, but similarity does not
equal relevance. A chunk that uses the same words as the query may not actually answer the
question, while a chunk that uses different words may be the perfect answer.

**The fix:** Always re-rank your top-20 results down to top-5 using a cross-encoder. Cohere
Rerank costs $1/1000 searches -- it is almost always worth it. Re-ranking typically improves
precision by 10-25%.

### Mistake 5: Embedding Queries and Documents with Different Models

**The problem:** You embedded your documents with text-embedding-3-large but your query
pipeline uses text-embedding-3-small. The vector spaces are different, and similarity scores
are meaningless across models.

**The fix:** Use the same embedding model for both documents and queries. Always. Store the
model name as metadata in your vector database so you can verify consistency.

### Mistake 6: Not Evaluating Your RAG Pipeline

**The problem:** You built a RAG system, it "seems to work" on a few test questions, and you
deploy it. Then users report bad answers, but you have no way to measure quality or identify
the root cause.

**The fix:** Build an evaluation pipeline from day one. Create a test set of 50-100
question-answer pairs. Measure retrieval metrics (recall, precision, MRR) and generation
metrics (faithfulness, relevance). Run evaluations automatically on every pipeline change.
Set up alerts for quality degradation.

### Mistake 7: Stuffing Too Much Context into the LLM

**The problem:** You retrieve 20 chunks and stuff all of them into the prompt. The LLM
gets confused by the noise, the cost is high, and latency increases. Research shows that
LLMs perform worse with more context if much of it is irrelevant ("lost in the middle"
phenomenon).

**The fix:** Retrieve many, re-rank, and use only the top 3-5 most relevant chunks. Less
is more with LLM context. If you need more context, use parent-child chunking to get
focused context rather than dumping everything.

### Mistake 8: Not Handling the "No Answer" Case

**The problem:** When the knowledge base does not contain the answer, the LLM either
hallucates or gives a vague response. Users cannot tell the difference between a real
answer and a fabricated one.

**The fix:** Implement explicit "I don't know" handling. Set a minimum similarity threshold
for retrieved chunks. If no chunks exceed the threshold, return "I don't have information
about that" instead of attempting generation. Train users to expect and trust this response.

### Mistake 9: Re-embedding the Entire Corpus for Updates

**The problem:** When one document changes, you re-embed everything. This is slow, expensive,
and unnecessary.

**The fix:** Track document content hashes. On update, delete only the old chunks for that
document and insert new ones. Use upsert operations. Your ingestion pipeline should be
incremental, not batch-only.

### Mistake 10: Ignoring Query Enhancement

**The problem:** Users type vague, short queries. "auth broken" is a real query that
your system will receive. Pure vector search on "auth broken" retrieves generic
authentication documents, not the specific troubleshooting guide the user needs.

**The fix:** Implement at least one query enhancement technique. Multi-query retrieval
(generating query variations) is the easiest to implement and provides consistent
improvement. HyDE is powerful for question-answering use cases. Query decomposition
handles complex multi-part questions.

---

## 15. Production Considerations

### Chunking Tuning

```
  Start here and iterate:
  
  1. Begin with recursive character splitting, 512 tokens, 50-token overlap
  2. Run evaluation on your test set
  3. If recall is low (relevant docs not retrieved):
     - Try smaller chunks (256 tokens) for more precise matching
     - Add query expansion / multi-query
  4. If the LLM answers are missing context:
     - Try larger chunks (768 tokens)
     - Implement parent-child chunking
  5. If quality varies by document type:
     - Use document-aware chunking per format
  6. Re-run evaluation after each change
  7. Document what worked and what did not
```

### Embedding Cost Management

```
  Cost optimization strategies:
  
  1. BATCH EMBEDDINGS
     Never embed one chunk at a time. Batch up to 2048 per request.
     Reduces API overhead significantly.
  
  2. CACHE EMBEDDINGS
     Store content hash alongside embedding. If document has not
     changed, skip re-embedding. Hash check is nearly free.
  
  3. USE THE RIGHT MODEL
     text-embedding-3-small is 6.5x cheaper than large.
     For many applications, small is sufficient.
     Test with small first, upgrade to large only if metrics demand it.
  
  4. DIMENSION REDUCTION
     Use Matryoshka embeddings at 256-dim for initial search.
     Re-rank with full dimensions. Saves storage and search cost.
  
  5. MONITOR USAGE
     Track token consumption per tenant/endpoint.
     Set alerts for unusual spikes (possible ingestion loops).
```

### Index Management

```
  Production index management:
  
  1. COLLECTION NAMING
     Use tenant-prefixed names: "kb-{tenantId}"
     Enables isolation and independent scaling
  
  2. INDEX TUNING
     HNSW parameters:
     - M=16 for balanced recall/speed (increase to 32 for higher recall)
     - efConstruction=200 (higher = better index, slower build)
     - efSearch=100 (tune per query latency budget)
  
  3. PAYLOAD INDEXES
     Create indexes on frequently filtered fields:
     - department (keyword index)
     - source_type (keyword index)
     - created_at (datetime index)
     Without payload indexes, every filter requires a full scan.
  
  4. COMPACTION
     Periodically trigger collection compaction to reclaim space
     from deleted vectors. Qdrant: optimize collection endpoint.
  
  5. BACKUP
     Snapshot collections regularly. Test restoration procedure.
     Vector databases are hard to rebuild from scratch.
```

### Cache Strategies

```
  Multi-layer caching:
  
  Layer 1: QUERY CACHE (Redis, TTL=1h)
  - Cache exact query -> response mappings
  - Hash: SHA256(query + filters)
  - Invalidate when source documents change
  - Hit rate: typically 15-30% for internal tools
  
  Layer 2: EMBEDDING CACHE (Redis, TTL=24h)
  - Cache query text -> embedding vector
  - Saves embedding API calls for repeated queries
  - Hit rate: higher than query cache (similar queries)
  
  Layer 3: DOCUMENT HASH CACHE (persistent)
  - Cache document content hash -> chunk IDs
  - Prevents re-embedding unchanged documents
  - Essential for incremental ingestion
  
  Invalidation strategy:
  - On document update: invalidate Layer 3 for that document,
    invalidate Layer 1 for queries that cited that document
  - On config change (chunk size, model): invalidate everything
  - TTL-based expiration as a safety net
```

### Evaluation Pipeline

```
  Automated evaluation pipeline:
  
  1. MAINTAIN A GOLDEN TEST SET
     50-100 question-answer pairs with known relevant documents.
     Update quarterly as your knowledge base evolves.
     Include edge cases: multi-hop, no-answer, ambiguous queries.
  
  2. RUN EVALS ON EVERY PIPELINE CHANGE
     Before deploying a new chunking strategy or model change,
     run the full evaluation suite. Compare metrics.
  
  3. NIGHTLY REGRESSION RUNS
     Even without code changes, model behavior can drift.
     Run evaluations nightly and alert on degradation.
  
  4. PER-QUERY LOGGING
     Log every production query with:
     - Query text
     - Retrieved chunk IDs and scores
     - Generated answer
     - Latency breakdown (retrieval, re-ranking, generation)
     - User feedback (thumbs up/down if available)
  
  5. WEEKLY REVIEW
     Review the lowest-scored queries from the past week.
     Identify patterns: Are certain document types underperforming?
     Are certain query types failing?
  
  6. CONTINUOUS IMPROVEMENT LOOP
     Low faithfulness --> improve system prompt, add re-ranking
     Low recall --> improve chunking, add query enhancement
     Low precision --> add metadata filtering, re-ranking
     High latency --> add caching, reduce top-K
```

### Scaling Considerations

```
  Scaling a RAG system:
  
  10K documents / 100 queries/day:
  - ChromaDB (embedded), no cache needed
  - Single server is fine
  - Total cost: ~$5/month (embeddings + LLM)
  
  100K documents / 1K queries/day:
  - Qdrant or pgvector, Redis cache
  - Single server with decent RAM
  - Total cost: ~$50-100/month
  
  1M documents / 10K queries/day:
  - Qdrant cluster or Pinecone, Redis cluster
  - Load-balanced API servers
  - Background ingestion workers
  - Total cost: ~$500-1000/month
  
  10M+ documents / 100K+ queries/day:
  - Qdrant cluster with sharding
  - Kubernetes for API and worker scaling
  - CDN for static responses
  - Multiple cache layers
  - Dedicated monitoring and alerting
  - Total cost: $2000-5000+/month
```

---

## 16. Further Reading

### Papers
- "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (Lewis et al., 2020) -- The original RAG paper
- "Self-RAG: Learning to Retrieve, Generate, and Critique" (Asai et al., 2023) -- Self-reflective RAG
- "Corrective Retrieval Augmented Generation" (Yan et al., 2024) -- CRAG with web search fallback
- "From Local to Global: A Graph RAG Approach" (Microsoft, 2024) -- GraphRAG
- "Contextual Retrieval" (Anthropic, 2024) -- Context-prepended chunks for better retrieval
- "Precise Zero-Shot Dense Retrieval without Relevance Labels" (Gao et al., 2022) -- HyDE paper

### Tools and Libraries
- LangChain / LlamaIndex -- RAG frameworks (understand concepts before using these)
- Unstructured.io -- Document parsing library for all file types
- RAGAS -- RAG evaluation framework
- Instructor -- Structured output extraction from LLMs

### Vector Database Documentation
- Qdrant: https://qdrant.tech/documentation/
- Pinecone: https://docs.pinecone.io/
- ChromaDB: https://docs.trychroma.com/
- Weaviate: https://weaviate.io/developers/weaviate
- pgvector: https://github.com/pgvector/pgvector

### Embedding Model Leaderboards
- MTEB Leaderboard (Hugging Face): https://huggingface.co/spaces/mteb/leaderboard

---

## Summary

```
  WHAT YOU LEARNED IN MODULE 4
  ============================

  FOUNDATIONS:
  [x] What RAG is and why it matters (the #1 AI engineering skill)
  [x] RAG vs fine-tuning decision framework
  [x] The complete ingest-to-answer pipeline

  DOCUMENT PROCESSING:
  [x] Loading PDFs, HTML, Markdown, code, and structured data
  [x] Cleaning, metadata extraction, and access control

  CHUNKING:
  [x] Fixed-size, recursive character, semantic, and document-aware chunking
  [x] The 512-token sweet spot and the overlap debate
  [x] Parent-child chunking for context-rich retrieval

  EMBEDDINGS:
  [x] Embedding model comparison and selection
  [x] Matryoshka embeddings and dimension reduction
  [x] Batch embedding and cost management

  VECTOR DATABASES:
  [x] How HNSW and IVF algorithms work
  [x] Pinecone vs Weaviate vs ChromaDB vs Qdrant vs pgvector
  [x] When to use each database

  RETRIEVAL:
  [x] Indexing strategies and metadata filtering
  [x] Similarity metrics (cosine, dot product, euclidean)
  [x] Top-K selection strategies

  HYBRID SEARCH:
  [x] Why pure vector search is not enough
  [x] BM25 keyword search and how it complements vectors
  [x] Reciprocal Rank Fusion (RRF) for combining results

  RE-RANKING:
  [x] Bi-encoders vs cross-encoders
  [x] Two-stage retrieval for precision
  [x] Cohere Rerank and the 10-25% precision improvement

  QUERY ENHANCEMENT:
  [x] Query expansion, HyDE, multi-query, decomposition
  [x] When to use each technique

  ADVANCED PATTERNS:
  [x] Agentic RAG, Self-RAG, Corrective RAG
  [x] Knowledge graphs + RAG (GraphRAG)
  [x] Contextual retrieval

  PRODUCTION:
  [x] Multi-tenant architecture
  [x] Caching, monitoring, evaluation
  [x] A/B testing retrieval strategies
  [x] Scaling from 10K to 10M+ documents
```

---

**Next Module:** [Module 5 -- AI Agents and Tool Use](../Module-05-Agents/README.md)
