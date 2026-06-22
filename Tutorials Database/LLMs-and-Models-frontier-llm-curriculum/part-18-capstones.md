# Part 18 — Capstone Projects

> Six projects that integrate everything and become your portfolio. They're ordered by difficulty and build on each other. For each: the spec, the architecture, the key challenges, the stack, and concrete success criteria. **Ship each one publicly** (GitHub + a short writeup/demo) — a portfolio of working systems is what actually gets you into labs and roles. Quality of writeup matters as much as the code: explain *why*, show metrics, document failures.

```mermaid
flowchart LR
    P1[1. Tiny GPT] --> P2[2. Coding assistant]
    P2 --> P3[3. RAG assistant]
    P3 --> P4[4. Tool-using assistant]
    P4 --> P5[5. Multi-agent system]
    P5 --> P6[6. Domain-specific model]
```

---

## Project 1 — Build a Tiny GPT (Parts 5–9)

**Goal.** Train a working language model from scratch and reproduce a mini scaling law. The foundational project — proves you understand the core.

**Spec.** A decoder-only Transformer (RoPE, RMSNorm, SwiGLU, GQA — the modern recipe) trained on a real dataset (TinyStories or a FineWeb slice). Target 10–100M params on a single GPU/Colab.

**Architecture.** Your Part 6 GPT, upgraded: byte-level BPE tokenizer (built in Part 7), packed/sharded memmap data (Part 8), bf16 + gradient accumulation + cosine LR + `torch.compile`, checkpointing, W&B logging.

**Key challenges.** Getting a stable training loop; hitting good MFU; avoiding NaNs; proper train/val discipline; comparing across tokenizers via bits-per-byte.

**Success criteria.**
- Val perplexity beats a documented baseline for the model size.
- Coherent generations (for TinyStories: grammatical short stories).
- A **scaling-law plot**: train 4+ sizes, fit $L(N)=E+A/N^\alpha$, show the compute-optimal frontier on your hardware.
- A writeup with loss curves, MFU, samples, and what you learned.

**Stack.** PyTorch, your tokenizer, W&B. Reference: nanoGPT.

---

## Project 2 — Build a Coding Assistant (Parts 10, 13, 15)

**Goal.** A capable code assistant via fine-tuning + retrieval + agentic execution. Pick a realistic scope (e.g., a Python helper for a specific library/codebase).

**Spec.** Fine-tune an open code model (e.g., a 1–7B Qwen-Coder/Llama) with LoRA on instruction+code data; wrap it in an agent that can read files, write code, **run it, read errors, and iterate**; add repo-aware RAG.

**Architecture.**
```mermaid
flowchart LR
    U[User request] --> AG[Agent loop]
    AG --> RET[Repo RAG: code-aware chunking]
    AG --> GEN[Fine-tuned code LLM]
    GEN --> EXE[Sandboxed code execution]
    EXE -->|errors/tests| AG
    AG --> ANS[Working, tested code]
```

**Key challenges.** Code-aware chunking (by function/class); sandboxing execution safely; the act→observe→fix loop; evaluating with real tasks (a few held-out issues / unit tests); serving the fine-tuned model with vLLM.

**Success criteria.** Solves a set of held-out coding tasks with passing tests; iterates from errors; cites repo files. Bonus: measure pass@1 before/after fine-tuning.

**Stack.** TRL/PEFT (LoRA), vLLM (serving), a sandbox (Docker/`exec` jail), your Part 13 agent loop, tree-sitter for code chunking.

---

## Project 3 — Build a RAG Assistant (Part 12)

**Goal.** A production-quality "chat with your documents" system — the most commercially useful pattern.

**Spec.** Ingest a document corpus (your choice: a wiki, papers, a book series, company docs); answer questions with citations; hybrid retrieval + reranking; an eval harness.

**Architecture.** Part 12's full pipeline: chunk → embed → vector DB → hybrid (dense+BM25+RRF) retrieval → cross-encoder rerank → grounded generation with citations → RAGAS eval.

```mermaid
flowchart LR
    DOCS[Docs] --> ING[Chunk + embed + index]
    ING --> VDB[(Vector DB)]
    Q[Query] --> HY[Hybrid retrieve] --> RR[Rerank] --> LLM[Grounded answer + citations]
    VDB --> HY
    LLM --> EVAL[RAGAS: faithfulness, relevance, recall@k]
```

**Key challenges.** Chunking strategy (measure it!); hybrid fusion; reranking; preventing hallucination ("answer only from context"); the **eval harness** (this is what separates a toy from a real system); handling "not in the docs."

**Success criteria.** High retrieval recall@5 and generation faithfulness on a labeled QA set; correct citations; gracefully says "I don't know" when appropriate; a dashboard comparing config choices.

**Stack.** sentence-transformers/BGE embeddings, Qdrant/FAISS, a cross-encoder reranker, RAGAS, a small web UI.

---

## Project 4 — Build a Claude-style Tool-Using Assistant (Parts 11, 13)

**Goal.** An assistant that reasons, uses multiple tools, and handles multi-step tasks safely — the agentic core of a modern assistant.

**Spec.** A single robust agent with calculator, web search, code execution, and retrieval tools; reasoning (CoT/reflection); memory across turns; guardrails (sandboxing, step/cost limits, approval gates for dangerous actions).

**Architecture.** Part 13's agent loop + Part 11 reasoning + Part 12 memory: structured tool calling, validate→sandbox→execute, feed errors back for self-correction, persistent episodic+semantic memory.

```mermaid
flowchart TB
    U[Task] --> AG[Reasoning agent: plan → act → reflect]
    AG --> T1[Calculator]
    AG --> T2[Web search]
    AG --> T3[Code exec - sandboxed]
    AG --> T4[Retrieval]
    AG --> MEM[(Memory: episodic + semantic)]
    AG --> GR[Guardrails: limits + approvals]
    AG --> OUT[Answer + trace]
```

**Key challenges.** Reliable tool selection (good schemas); robust error recovery; guardrails and sandboxing; observability (log the full reasoning+action trace); knowing when to stop; cost control.

**Success criteria.** Completes multi-step tasks (e.g., "research X, compute Y, produce a cited report") reliably; recovers from tool errors; respects limits and approval gates; full traces for every run. Evaluate on a task suite (GAIA-style).

**Stack.** Your own loop (then optionally port to LangGraph/Claude Agent SDK), a tool registry, a sandbox, a tracing tool.

---

## Project 5 — Build a Multi-Agent System (Part 13)

**Goal.** Coordinate specialized agents to solve a complex task one agent struggles with.

**Spec.** Pick a real workflow — e.g., a "software team" (PM → engineer → reviewer) that turns a spec into tested code, or a research team (researcher → analyst → writer → critic) producing a cited report.

**Architecture.** Orchestrator + workers (Part 13.5), shared memory/blackboard, a critic loop, handoffs.

```mermaid
flowchart TB
    SPEC[Spec/goal] --> ORCH[Orchestrator]
    ORCH --> A1[Planner/PM]
    ORCH --> A2[Worker: engineer/researcher]
    ORCH --> A3[Critic/reviewer]
    A2 --> A3
    A3 -->|revisions| A2
    A3 --> ORCH --> OUT[Reviewed deliverable]
```

**Key challenges.** Role/prompt design; coordination without infinite loops; error propagation; cost (many LLM calls); proving multi-agent actually *beats* a single strong agent (run the ablation — sometimes it doesn't!).

**Success criteria.** Produces higher-quality deliverables than a single-agent baseline on a defined task set, *with* the cost/latency tradeoff documented. Clear traces of inter-agent communication.

**Stack.** AutoGen or CrewAI or LangGraph (compare at least one framework vs your hand-rolled version).

---

## Project 6 — Train a Domain-Specific Model (Parts 8, 10, 17)

**Goal.** Produce a model genuinely better than the base on a chosen domain (medical, legal, a programming language, a game, finance) — the full applied pipeline.

**Spec.** Continued pretraining and/or fine-tuning of an open base model on domain data; align it (SFT + DPO); optionally add domain RAG; evaluate against the base on domain benchmarks.

**Architecture.**
```mermaid
flowchart LR
    DATA[Domain corpus<br/>collect + clean + dedup] --> CPT[Continued pretraining - optional]
    CPT --> SFT[SFT on domain instructions]
    SFT --> DPO[DPO/preference alignment]
    DPO --> EVAL[Domain eval vs base]
    DPO --> RAG[+ domain RAG - optional]
```

**Key challenges.** Domain data pipeline (Part 8) and **decontamination**; choosing continued-pretraining vs fine-tuning vs RAG (Part 12.7 decision); generating synthetic domain instruction data (Part 17); avoiding catastrophic forgetting of general ability; building a fair domain eval; possibly distilling reasoning for the domain.

**Success criteria.** Statistically significant improvement over the base on a held-out domain benchmark *without* large general-capability regression (measure both!); a clear writeup of the data, recipe, and ablations.

**Stack.** datatrove/datasets (data), Axolotl/Unsloth or TRL (training), LoRA/QLoRA, vLLM (eval serving), a custom eval harness.

---

## How to approach the capstones

```mermaid
flowchart LR
    S[Scope small] --> B[Build end-to-end first]
    B --> M[Measure with real evals]
    M --> I[Iterate on the bottleneck]
    I --> SHIP[Ship: repo + writeup + demo]
```

- **Scope ruthlessly.** A working narrow system beats an ambitious broken one. Get an end-to-end v0 working in days, then improve the weakest link.
- **Measure everything.** Each project's value is in its evaluation. "It seems to work" is not a result; "recall@5 improved from 0.61→0.84" is.
- **Document failures.** Labs/employers want to see how you debug and reason, not just successes.
- **Reuse across projects.** Your tokenizer (P1), agent loop (P4/P5), RAG (P3/P2/P6), and serving stack compose.
- **Publish.** Each capstone = a GitHub repo + README + short blog/thread with metrics and diagrams. This *is* your credential.

**Suggested order & timing:** P1 (2–3 wks) → P3 (1–2 wks) → P4 (2 wks) → P2 (2–3 wks) → P5 (1–2 wks) → P6 (3–4 wks). Maps onto Part 20's roadmap.

**Next:** [Part 19 — Open-Source Ecosystem](./part-19-open-source-ecosystem.md). The tools you'll use to build all of this.
