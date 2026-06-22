# Part 12 — Memory Systems

> An LLM's "memory" is its weights (frozen knowledge from training) plus its context window (transient working memory). Both are limited: weights are stale and can't store your private data; context is finite and expensive. **Memory systems** add external, updatable, scalable knowledge — via retrieval (RAG), vector databases, and structured episodic/semantic/long-term stores. This is how assistants know your documents, remember past conversations, and stay current.

```mermaid
flowchart TB
    subgraph Model["Inside the model"]
        W[Parametric memory<br/>weights — frozen, stale]
        C[Working memory<br/>context window — finite]
    end
    subgraph External["External memory systems"]
        RAG[RAG over documents]
        VDB[(Vector database)]
        EP[Episodic memory<br/>past interactions]
        SEM[Semantic memory<br/>facts/knowledge graph]
    end
    Q[User query] --> RET[Retrieve relevant memory]
    External --> RET
    RET --> C
    C --> W --> A[Answer]
```

---

## 12.1 Why external memory (intuition)

Three hard limits of a bare LLM:
1. **Knowledge cutoff & staleness** — weights freeze at training time.
2. **No private/personal data** — your docs aren't in the weights.
3. **Finite context** — even 1M tokens can't hold a company's wiki, and filling context is slow and costly.

External memory solves all three by *retrieving* the right information at query time and putting it in context. The model becomes a reasoning engine over fetched knowledge rather than a fixed knowledge store. Bonus: **attribution** (you can cite sources) and **updatability** (change a document, not the model).

---

## 12.2 Embeddings & semantic search (the foundation)

Retrieval by keyword (BM25) misses paraphrases. **Embeddings** map text to vectors where *semantic similarity = geometric closeness* (cosine similarity, Part 2A.1). "How do I reset my password?" lands near "account recovery steps" even with no shared words.

```python
from sentence_transformers import SentenceTransformer
import numpy as np
embed = SentenceTransformer("all-MiniLM-L6-v2")     # or BGE, E5, GTE, OpenAI embeddings
docs = ["Reset your password in Settings.", "Our refund policy is 30 days.",
        "To recover your account, click 'Forgot password'."]
D = embed.encode(docs, normalize_embeddings=True)
q = embed.encode(["I forgot my login"], normalize_embeddings=True)
scores = q @ D.T                                    # cosine sim (vectors normalized)
print(scores.argsort()[0][::-1])                    # ranked doc indices
```

Embedding models are trained contrastively (pull related pairs together, push unrelated apart — same idea as CLIP, Part 14). Choice of embedding model materially affects retrieval quality; benchmark on MTEB.

---

## 12.3 RAG — Retrieval-Augmented Generation

The dominant memory pattern. **Index** your corpus once; at query time **retrieve** the top-k relevant chunks and **augment** the prompt with them, then **generate** a grounded answer.

```mermaid
flowchart LR
    subgraph Index["Indexing (offline)"]
        DOC[Documents] --> CH[Chunk] --> EMB[Embed] --> STORE[(Vector DB)]
    end
    subgraph Query["Query (online)"]
        Q[User query] --> QE[Embed query]
        QE --> SR[Search top-k] --> STORE
        STORE --> CTX[Retrieved chunks]
        CTX --> PR[Prompt: context + query]
        PR --> LLM[LLM] --> ANS[Grounded answer + citations]
    end
```

### Minimal end-to-end RAG
```python
# 1. INDEX
chunks = chunk_documents(corpus, size=512, overlap=64)        # see 12.4
emb = embed.encode(chunks, normalize_embeddings=True)
index = build_vector_index(emb)                               # FAISS, see 12.5

# 2. RETRIEVE
def retrieve(query, k=5):
    qv = embed.encode([query], normalize_embeddings=True)
    idxs = index.search(qv, k)
    return [chunks[i] for i in idxs]

# 3. AUGMENT + GENERATE
def rag_answer(query):
    ctx = "\n\n".join(retrieve(query))
    prompt = f"""Answer using ONLY the context. Cite sources. If not in context, say so.
Context:
{ctx}

Question: {query}
Answer:"""
    return llm.generate(prompt)
```

### Making RAG actually good (the engineering)
Naive RAG is easy; *good* RAG is where the work is:
- **Chunking strategy** (§12.4) — the biggest quality lever.
- **Hybrid search** — combine dense (embeddings) + sparse (BM25/keyword) and fuse (Reciprocal Rank Fusion). Catches exact terms (names, codes) that embeddings miss.
- **Reranking** — retrieve 50 candidates with fast embedding search, then a **cross-encoder reranker** (scores query+doc jointly) picks the best 5. Big precision boost.
- **Query transformation** — rewrite/expand the query, **HyDE** (generate a hypothetical answer, embed *that*), multi-query, step-back prompting.
- **Metadata filtering** — restrict by date/source/permissions before vector search.
- **Contextual retrieval / parent-document** — embed small chunks but feed the larger surrounding context to the LLM.
- **Evaluation** — measure retrieval (recall@k, MRR, nDCG) and generation (faithfulness, answer relevance, groundedness) with tools like RAGAS. *Measure, don't vibe.*

```mermaid
flowchart LR
    Q[Query] --> QT[Query rewrite/HyDE]
    QT --> H1[Dense search]
    QT --> H2[BM25 sparse]
    H1 --> FUSE[RRF fusion]
    H2 --> FUSE
    FUSE --> RR[Cross-encoder rerank]
    RR --> TOPK[Top-k] --> LLM
```

---

## 12.4 Chunking
How you split documents dictates what can be retrieved. Options: fixed-size (e.g., 512 tokens) with **overlap** (so ideas spanning a boundary aren't lost); **semantic chunking** (split on topic shifts); **structural** (by headings/markdown/code functions); **recursive** (paragraph → sentence). Too large → diluted relevance, wasted context; too small → lost context, fragmented meaning. Always overlap; respect document structure; keep metadata (source, title, position) with each chunk.

---

## 12.5 Vector databases
Store millions–billions of embeddings and search them in milliseconds. Exact nearest-neighbor is $O(N)$ per query — too slow at scale, so they use **Approximate Nearest Neighbor (ANN)** indexes:
- **HNSW** (Hierarchical Navigable Small World) — graph-based, fast, high recall, memory-heavy. Most common.
- **IVF** (inverted file / clustering) + **PQ** (product quantization) — compress vectors, scale to billions.

| Tool | Type | Notes |
|---|---|---|
| **FAISS** | library | Meta's, in-process, great for learning/medium scale |
| **Chroma** | embedded DB | simplest dev experience |
| **Qdrant / Weaviate / Milvus** | servers | production, filtering, hybrid, scale |
| **pgvector** | Postgres extension | keep vectors next to your SQL data |
| **Pinecone** | managed | hosted, zero-ops |

```python
import faiss, numpy as np
d = 384
index = faiss.IndexHNSWFlat(d, 32)        # HNSW, M=32
index.add(emb.astype('float32'))          # add document vectors
Dists, Ids = index.search(qv.astype('float32'), k=5)
```

Key tradeoff: ANN trades a little recall for massive speed; tune `efSearch`/`nprobe` for the recall/latency point you need.

---

## 12.6 Episodic, semantic, and long-term memory (agent memory)

Borrowing from cognitive science, persistent agents (Part 13) layer memory types:

```mermaid
flowchart TB
    WM[Working memory<br/>current context window]
    EP[Episodic memory<br/>specific past events/conversations<br/>'what happened on Tuesday']
    SEM[Semantic memory<br/>distilled facts/knowledge<br/>'user prefers Python']
    PROC[Procedural memory<br/>learned skills/workflows]
    WM <--> EP
    WM <--> SEM
    EP -->|consolidation/summarization| SEM
```

- **Working memory:** the context window — fast, finite, transient.
- **Episodic memory:** a log of past interactions (raw or summarized), stored in a vector DB and retrieved by relevance/recency. "Remember what we discussed last week."
- **Semantic memory:** facts *distilled* from episodes — user preferences, stable knowledge — stored as text or in a **knowledge graph**. Retrieved as durable context.
- **Procedural memory:** reusable skills/tool-routines the agent has learned.
- **Consolidation:** periodically summarize episodic logs into semantic facts (like sleep consolidating memories) to keep storage bounded and signal high. Patterns: rolling summaries, hierarchical summarization (MemGPT-style virtual memory / paging), reflection that writes durable memories (Generative Agents).

```python
class AgentMemory:
    def __init__(self, embedder, vdb):
        self.embedder, self.vdb = embedder, vdb       # episodic store
        self.semantic = []                             # distilled facts (text/graph)
    def remember(self, text, kind="episodic"):
        v = self.embedder.encode([text])[0]
        self.vdb.add(v, {"text": text, "kind": kind, "ts": now()})
    def recall(self, query, k=5):
        return self.vdb.search(self.embedder.encode([query])[0], k)
    def consolidate(self, llm):
        recent = self.vdb.recent(n=100)
        facts = llm.generate(f"Extract durable user facts/preferences:\n{recent}")
        self.semantic.append(facts)                    # promote episode → semantic
```

A practical assistant memory = working context + episodic vector store + a small distilled semantic profile, with consolidation. This is roughly how "memory" features in consumer assistants are built.

---

## 12.7 RAG vs long context vs fine-tuning (when to use what)
- **RAG:** large/changing/private knowledge, need citations, can't fit in context. The default for knowledge.
- **Long context (Part 17):** the relevant info is moderate-sized and you want the model to reason over all of it at once. Complements RAG (retrieve into a long window).
- **Fine-tuning (Part 10):** teach *behavior/format/style* or deeply internalize a fixed domain — *not* for frequently-changing facts. "Fine-tune for skills, RAG for knowledge."
Often you combine: a fine-tuned model + RAG + memory.

---

## 12.8 Industry, mistakes, papers, exercises

**Industry usage.** RAG is the single most deployed LLM pattern in enterprise (support bots, internal search, doc Q&A, coding assistants over codebases). Production systems use hybrid search + reranking + metadata permissions + careful chunking + eval pipelines + observability. Agent memory powers personalization in consumer assistants.

**Common mistakes.**
- Bad chunking — the #1 cause of poor RAG.
- Pure dense search, no hybrid/rerank → misses exact terms, low precision.
- Stuffing too many chunks into context → "lost in the middle" (models attend poorly to mid-context); retrieve fewer, better chunks.
- No evaluation → can't improve; instrument retrieval *and* generation metrics.
- Ignoring permissions/freshness/dedup in the index.
- Letting episodic memory grow unbounded with no consolidation → cost + noise.
- Treating embeddings as interchangeable — pick and benchmark for your domain.

**Research papers.**
- Lewis et al. (2020), *Retrieval-Augmented Generation*; Karpukhin et al. (2020), *Dense Passage Retrieval*.
- Borgeaud et al. (2022), *RETRO*; Izacard et al. (2022), *Atlas*.
- Gao et al. (2022), *HyDE*; Malkov & Yashunin (2018), *HNSW*.
- Liu et al. (2023), *Lost in the Middle*; Es et al. (2023), *RAGAS*.
- Packer et al. (2023), *MemGPT*; Park et al. (2023), *Generative Agents*.

**Exercises.**
1. Build the §12.3 RAG over a folder of your own docs; ask questions and check citations.
2. Add hybrid search (BM25 + dense + RRF) and a cross-encoder reranker; measure recall@5 before/after.
3. Compare 3 chunking strategies on the same corpus with a labeled QA set; report nDCG.
4. Implement HyDE and measure its effect on hard paraphrase queries.
5. Build agent memory with episodic store + consolidation; show it recalls a fact across "sessions."

**Mini projects.**
1. **Production-grade RAG.** Docs → hybrid retrieval → rerank → grounded generation with citations → RAGAS eval dashboard. (This is Capstone Project 3, Part 18.)
2. **"Chat with your codebase."** RAG over a Git repo with code-aware chunking (by function/class); answer architecture questions with file:line citations.
3. **Memory-augmented assistant.** An assistant that remembers preferences across sessions via episodic→semantic consolidation; demonstrate personalization over time.

**Interview questions.**
- "What problems does RAG solve that fine-tuning and long context don't?"
- "Walk through a production RAG pipeline. Where does quality usually break?"
- "Dense vs sparse vs hybrid retrieval — when each?"
- "What is a reranker and why add one after vector search?"
- "How does HNSW achieve fast approximate search? What's the recall/latency tradeoff?"
- "Design a memory system for a personal assistant: episodic vs semantic, and consolidation."
- "What is 'lost in the middle' and how do you mitigate it?"
- "RAG vs fine-tuning vs long context — decision criteria?"

**Next:** [Part 13 — Agent Systems](./part-13-agents.md). Wiring reasoning + tools + memory into autonomous systems.
