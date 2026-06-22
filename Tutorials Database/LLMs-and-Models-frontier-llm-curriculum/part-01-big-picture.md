# Part 1 — The Big Picture: What Is a Frontier Model?

> Goal of this part: build an accurate, end-to-end mental model of what frontier LLMs *are*, how they're trained, what makes them powerful, and what actually separates a frontier model from an open-source one. Everything later in the curriculum is a zoom-in on a box in the diagrams here.

---

## 1.1 Intuition: what a language model fundamentally does

Strip away all the marketing and a large language model is one thing: **a function that, given a sequence of tokens, predicts a probability distribution over the next token.**

$$ P(x_t \mid x_1, x_2, \dots, x_{t-1}) $$

That's it. A 2-trillion-parameter frontier model and a 2-million-parameter toy you'll build in Part 6 are *the same kind of object*. The difference is scale, data, and a lot of post-training. Text generation is just sampling from this distribution repeatedly (autoregression):

```mermaid
flowchart LR
    A["The cat sat on the"] --> M[(LLM)]
    M --> B["P(next): mat 0.31, floor 0.12, chair 0.07, ..."]
    B --> C[sample → 'mat']
    C --> D["The cat sat on the mat"]
    D --> M
```

Everything impressive — reasoning, coding, following instructions, tool use — **emerges** from training a big enough version of this next-token predictor on enough high-quality data, then *post-training* it to be helpful, honest, and harmless. The shocking empirical fact of the 2020s is that "predict the next token really well" turns out to require learning grammar, facts, arithmetic, theory of mind, and reasoning, because all of those things help reduce prediction error on human text.

---

## 1.2 The anatomy of a frontier system

A "model" you talk to (Claude, ChatGPT, Gemini) is not just a neural network. It's a *system*. Here's the full stack, top to bottom:

```mermaid
flowchart TB
    subgraph Product["Product / Serving layer"]
        UI[Chat UI / API]
        SAFETY[Safety filters / classifiers]
        TOOLS[Tool use: web, code, retrieval]
        ROUTER[Request routing / caching]
    end
    subgraph Inference["Inference engine"]
        KV[KV cache]
        BATCH[Continuous batching]
        QUANT[Quantization]
        SPEC[Speculative decoding]
    end
    subgraph Model["The neural network"]
        EMB[Token + positional embeddings]
        BLOCKS[N × Transformer blocks<br/>attention + MLP/MoE]
        HEAD[Unembedding / LM head]
    end
    subgraph Training["Training pipeline (offline)"]
        PRE[Pretraining: trillions of tokens]
        MID[Mid-training / continued pretraining]
        SFT[Supervised fine-tuning]
        RL[RLHF / RLAIF / RLVR]
    end
    subgraph Data["Data + Infra"]
        CORPUS[Web, code, books, synthetic]
        CLUSTER[1000s of GPUs/TPUs + interconnect]
    end

    Data --> Training --> Model --> Inference --> Product
```

Most people think "the model" = the middle box. In reality the *product quality* you experience is roughly equal parts: pretraining (raw intelligence), post-training (alignment + reasoning + style), data quality, and inference/serving engineering. This curriculum covers all five.

---

## 1.3 How frontier models are trained (the three-to-four stage pipeline)

Every modern frontier model follows roughly this recipe:

```mermaid
flowchart LR
    A[Stage 0<br/>Tokenizer training] --> B[Stage 1<br/>Pretraining]
    B --> C[Stage 2<br/>SFT / Instruction tuning]
    C --> D[Stage 3<br/>Preference optimization<br/>RLHF / DPO / RLAIF]
    D --> E[Stage 4<br/>Reasoning RL<br/>RLVR / verifiable rewards]
    E --> F[Eval + red-team + deploy]
```

**Stage 0 — Tokenizer (Part 7).** Train a subword tokenizer (usually BPE) on a sample of the corpus. Vocab ~32k–256k. This fixes the model's "alphabet."

**Stage 1 — Pretraining (Parts 6, 8, 9, 16).** The expensive part. Take trillions of tokens of text/code, and train the network to predict the next token with cross-entropy loss. This is where 90%+ of the compute goes and where raw capability comes from. Cost: this is the $10M–$500M line item. Runs for weeks on thousands of accelerators.

**Stage 2 — Supervised Fine-Tuning / Instruction Tuning (Part 10).** The pretrained model is a brilliant autocomplete, but it doesn't *answer questions* — it continues text. SFT trains it on (prompt, ideal-response) pairs so it learns the assistant format and to follow instructions. Tens of thousands to millions of examples. Cheap relative to pretraining.

**Stage 3 — Preference optimization (Part 10).** Humans (RLHF) or AIs (RLAIF / Constitutional AI) rank responses; you train a reward model and optimize the policy with PPO, or skip the reward model with DPO. This is where "helpful, harmless, honest," tone, refusal behavior, and a lot of perceived quality come from.

**Stage 4 — Reasoning RL (Parts 11, 17).** The 2024–2025 breakthrough (o1, R1, Claude's extended thinking): use RL with *verifiable rewards* (math/code where you can check the answer) to teach the model to produce long chains of thought and "think before answering." This is what created the "reasoning model" category.

> **Key insight to carry forward:** capability is mostly bought in Stage 1 (scale + data). Usefulness, safety, style, and reasoning are mostly bought in Stages 2–4 (post-training). Open-source models are often *behind on post-training*, not architecture.

---

## 1.4 Why they are powerful — the three multipliers

1. **Scale + the bitter lesson.** Richard Sutton's "bitter lesson": general methods that leverage computation (search + learning) beat hand-engineered cleverness. Transformers scale predictably — see scaling laws (Part 9). More params + more data + more compute ⇒ smoothly lower loss ⇒ emergent capabilities.

2. **Self-supervision.** Next-token prediction needs *no labels*. The entire internet becomes training data for free. This unlocked data at a scale supervised learning never could.

3. **Transfer + post-training.** A single pretrained model transfers to thousands of tasks with no architecture change — just prompting or light fine-tuning. Post-training then cheaply steers this general capability toward being a useful, safe assistant.

---

## 1.5 The frontier models, compared

The architectures are *more similar than different* — almost all are decoder-only Transformers. The differences are in scale, mixture-of-experts usage, data, post-training, context length, and multimodality.

| Model family | Org | Architecture (public knowledge) | Distinctive traits |
|---|---|---|---|
| **GPT** (GPT-4/4o/o-series) | OpenAI | Decoder-only Transformer; GPT-4 widely reported as MoE; o-series adds reasoning RL | Pioneered RLHF-at-scale (InstructGPT); strong tool use; reasoning models (o1/o3) via test-time compute |
| **Claude** (3.x, 4.x, Opus) | Anthropic | Decoder-only Transformer | **Constitutional AI / RLAIF**; strong on long-context, coding, agentic tool use, safety; "extended thinking" reasoning mode |
| **Gemini** | Google DeepMind | Decoder-only, **natively multimodal** from pretraining; MoE | Trained on **TPUs**; very long context (1M+ tokens); text+image+audio+video in one model |
| **DeepSeek** (V3, R1) | DeepSeek | **MoE** (V3: 671B total, ~37B active), Multi-head Latent Attention (MLA), MTP | Open weights; extreme training efficiency; **R1** showed reasoning RL (GRPO) reproducibly and published it |
| **Grok** | xAI | Decoder-only Transformer; MoE in later versions | Trained on large GPU clusters; real-time data access; rapid iteration |
| **Llama** | Meta | Decoder-only, dense (RoPE, RMSNorm, SwiGLU, GQA) | **Open weights** — the foundation of the open ecosystem; the de-facto reference architecture you'll study |

> **Crucial caveat:** exact architectures, parameter counts, and data mixes for closed models (GPT/Claude/Gemini/Grok) are **not public**. The table reflects credible public reporting and papers. The *open* models — Llama, DeepSeek, Qwen, Mistral — publish enough that they are your real teachers. When this curriculum says "how frontier models do X," it's grounded in open-model papers + published research from the closed labs, and flagged as inference where appropriate.

### The shared "modern Transformer" recipe (what Llama/DeepSeek/Qwen converged on)

```mermaid
flowchart TB
    IN[Token IDs] --> EMB[Embedding table]
    EMB --> B1
    subgraph B1["Transformer block × N"]
        RMS1[RMSNorm] --> ATT["Self-attention<br/>RoPE + GQA"]
        ATT --> ADD1[+ residual]
        ADD1 --> RMS2[RMSNorm]
        RMS2 --> MLP["SwiGLU MLP<br/>(or MoE)"]
        MLP --> ADD2[+ residual]
    end
    B1 --> RMSF[Final RMSNorm]
    RMSF --> LM[LM head → logits]
    LM --> SM[softmax → next-token prob]
```

The modern defaults you'll see everywhere (and implement in Parts 5–6): **pre-norm RMSNorm**, **RoPE** positions, **SwiGLU** feed-forward, **grouped-query attention (GQA)** for cheaper inference, no bias terms, and **MoE** for the largest models. Memorize this block — it's 90% of every frontier LM.

---

## 1.6 What actually separates frontier from open-source models

This is the question that matters for your ambitions, so let's be precise. It is **not** mainly architecture. The gaps, in rough order of importance:

1. **Compute scale (the #1 moat).** Frontier pretraining uses $10^{25}$–$10^{26}$ FLOPs on clusters of 10k–100k+ accelerators with custom interconnect. A solo researcher has 6–10 orders of magnitude less compute. This single factor sets the capability ceiling.

2. **Data — scale *and* quality.** Frontier labs have curated, deduplicated, quality-filtered, license-navigated corpora of 10T–30T+ tokens, plus enormous proprietary **synthetic** and human-annotated post-training data. Data quality work is unglamorous and decisive.

3. **Post-training depth.** Massive human preference datasets, sophisticated reward modeling, multi-stage RL, and reasoning RL with verifiable rewards. Much of the "feel" gap between a raw Llama and Claude is here.

4. **Inference + systems engineering.** Serving these models cheaply and fast (Part 15) is itself a frontier capability — speculative decoding, MoE routing, KV-cache optimization, custom kernels.

5. **Evaluation + safety infrastructure.** Huge internal eval suites, red-teaming, and alignment research that catch regressions and steer behavior.

6. **Talent density + iteration speed.** Hundreds of researchers running thousands of ablations.

What is **not** a real moat: the core Transformer math, attention, RoPE, basic RLHF — all published and reproducible. You will implement all of it in this curriculum. The moat is *scale and the operational machine around it*, which is why the realistic path (Part 20) is: master the reproducible 95%, build a portfolio, then get access to compute via a lab/company/grant.

```mermaid
flowchart LR
    subgraph Reproducible["Reproducible solo (this curriculum)"]
        A[Architecture]
        B[Attention/RoPE/MoE math]
        C[Training algorithms]
        D[RLHF/DPO/GRPO]
        E[Inference techniques]
    end
    subgraph Moat["The real moat (needs an org)"]
        F[10k+ GPU clusters]
        G[10T+ token curated data]
        H[Massive preference data]
        I[Eval + safety machine]
    end
    Reproducible -->|+ compute & data| Moat
```

---

## 1.7 Common misconceptions (clear these now)

- *"There's a secret architecture."* No. The architectures are largely public and similar. Scale and data dominate.
- *"Bigger is always better."* Compute-optimal (Chinchilla, Part 9) says for a fixed budget you trade off params vs tokens. Many "small" models beat older big ones via better data + more tokens + post-training.
- *"RLHF makes the model smarter."* Mostly it makes it *more useful and aligned*. Raw capability comes from pretraining. (Reasoning RL in Stage 4 is a partial exception — it elicits latent capability.)
- *"Prompt engineering ≈ understanding LLMs."* Useful, but it's the surface. This curriculum is about the machine underneath.
- *"Open models are architecturally inferior."* Often they're architecturally *equal or ahead* (DeepSeek's MLA/MoE), but behind on compute/post-training scale.

---

## 1.8 Industry usage notes

- **Decoder-only won.** Encoder-decoder (T5) and encoder-only (BERT) still matter for specific tasks (embeddings, classification), but generative assistants are decoder-only. Part 5 explains why.
- **MoE is the frontier default for the largest models** because it decouples parameter count (knowledge capacity) from per-token compute. DeepSeek-V3 and (reportedly) GPT-4/Gemini use it.
- **TPUs vs GPUs:** Google trains on TPUs; almost everyone else on NVIDIA GPUs. The math is identical; the systems differ (Part 16).
- **The product is the system, not the weights.** Tool use, retrieval, safety, and serving are where a lot of real engineering happens (Parts 12–15).

---

## 1.9 Research papers (the canon — read these over the curriculum, not now)

Foundational, in rough reading order. You'll revisit each in the relevant Part.

1. *Attention Is All You Need* (Vaswani et al., 2017) — the Transformer. → Part 5.
2. *Language Models are Few-Shot Learners* (GPT-3, Brown et al., 2020) — scale + in-context learning. → Part 9.
3. *Training Compute-Optimal LLMs* (Chinchilla, Hoffmann et al., 2022). → Part 9.
4. *Training LMs to follow instructions with human feedback* (InstructGPT, Ouyang et al., 2022) — RLHF. → Part 10.
5. *Constitutional AI* (Bai et al., 2022) — RLAIF, the Claude approach. → Part 10.
6. *LLaMA / Llama 2 / Llama 3* (Meta) — the open reference architecture + training report. → Parts 5, 8.
7. *DeepSeek-V3* and *DeepSeek-R1* (2024–2025) — open MoE at scale + reasoning RL. → Parts 17, 11.
8. *Direct Preference Optimization* (Rafailov et al., 2023) — RLHF without RL. → Part 10.

> How to read a paper: (1) abstract + figures first, (2) skim intro/conclusion, (3) read the method, (4) only then the experiments, (5) ask "could I implement the core idea in 100 lines?" If yes, do it.

---

## 1.10 Exercises

1. **Token prediction by hand.** Write the sentence "The capital of France is". List 5 plausible next tokens and assign rough probabilities. Now do the same for "import numpy as". Notice how context collapses the distribution — that's the model's job.
2. **Stack mapping.** For ChatGPT/Claude answering "Write and run a Python script to fetch today's weather," label which boxes in §1.2 are involved.
3. **Moat analysis.** In 200 words, argue why architecture is *not* the main moat, citing two specific facts from §1.6.
4. **Compare.** Make your own version of the §1.5 table for any two models, listing only facts you can find in published papers/cards; mark everything else "not public."

## 1.11 Mini project

**"Frontier model dossier."** Pick one open model (Llama 3 or DeepSeek-V3). Read its technical report. Produce a 1-page doc filling in every box of the §1.2 stack diagram with that model's *actual* numbers: params, tokens trained, vocab size, context length, hardware, post-training stages. You'll reuse this template to understand every model you meet.

---

## 1.12 Interview questions

- "Explain in one sentence what an LLM computes, then explain how chat/reasoning emerges from that."
- "Walk me through the stages of training a modern assistant model."
- "What actually differentiates a frontier model from Llama 3? Rank the factors."
- "Why did decoder-only architectures win over encoder-decoder for chat?"
- "What does RLHF buy you that pretraining doesn't, and vice versa?"
- "Why is MoE attractive for very large models?"

**Next:** [Part 2 — Foundations](./part-02-foundations.md). We build the math + Python + PyTorch base everything stands on.
