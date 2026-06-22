# Part 17 — Frontier Research

> The previous parts gave you the established stack. This part covers the *active frontier* — the techniques separating 2024–2025 models from 2022 ones, and where research is heading. By design these are less settled; the goal is to understand each idea well enough to read the latest papers and contribute. (This reflects the field as of early-mid 2025; verify the newest results as you go.)

```mermaid
flowchart TB
    MOE[Mixture of Experts] 
    LC[Long Context]
    TTC[Test-Time Compute]
    RM[Reasoning Models]
    RAG2[Retrieval-Augmented Models]
    SYN[Synthetic Data]
    SI[Self-Improvement]
    MOE & LC & TTC --> SCALE[Scaling beyond dense pretraining]
    RM & SYN & SI --> NEWAXES[New capability axes]
```

---

## 17.1 Mixture of Experts (MoE)

**The idea.** Dense models use *all* parameters for *every* token — expensive. MoE replaces the feed-forward MLP (Part 5) with $N$ parallel "expert" MLPs plus a **router** that sends each token to only the top-$k$ experts (e.g., 2 of 256). You get a model with huge total parameters (knowledge capacity) but small *active* parameters per token (compute cost). This **decouples capacity from compute** — the key to the largest models.

```mermaid
flowchart TB
    TOK[Token] --> R[Router/gating network]
    R -->|top-2| E1[Expert 1]
    R -->|top-2| E5[Expert 5]
    R -.not selected.-> E2[Expert 2]
    R -.not selected.-> EN[Expert N]
    E1 --> COMB[Weighted combine]
    E5 --> COMB
    COMB --> OUT[Output]
```

**Math.** Router produces gate scores $g = \text{softmax}(x W_r)$; pick top-$k$ experts; output $= \sum_{i \in \text{top-}k} g_i \, E_i(x)$.

**Examples.** DeepSeek-V3: 671B total, ~37B active. Mixtral 8×7B: 47B total, ~13B active. GPT-4 and Gemini are widely believed to be MoE.

**Challenges (the research):** **load balancing** (don't let the router collapse onto a few experts — add auxiliary balancing losses or DeepSeek's auxiliary-loss-free balancing), **routing instability**, **all-to-all communication** (tokens must reach their experts across GPUs → expert parallelism, Part 16), and **inference complexity** (all experts must be in memory even if few are active per token). DeepSeek's innovations (fine-grained + shared experts, MLA attention) are the current open reference — study DeepSeek-V3.

---

## 17.2 Long Context Models

Extending context from 2k → 128k → 1M+ tokens. The obstacle: attention is **$O(n^2)$** in sequence length (compute and KV-cache memory). Approaches:

- **Positional extension:** RoPE scaling — **position interpolation**, **NTK-aware** scaling, **YaRN** — lets a model trained at 4k generalize to 128k+ by rescaling rotary frequencies, with light fine-tuning.
- **Efficient attention:** **FlashAttention** (IO-aware, exact); **sparse/local/sliding-window** attention (Longformer, Mistral's sliding window); **ring attention** (distribute the sequence across GPUs for million-token context).
- **Sub-quadratic architectures:** **state-space models (Mamba/S4)** and **linear attention (RWKV, RetNet)** — $O(n)$ recurrent-style models reviving recurrence (Part 4.7) for long sequences; **hybrid** models interleave them with attention.
- **KV-cache compression:** quantization, eviction (keep important tokens), and MLA (DeepSeek's latent KV compression).

**Caveat:** long context ≠ effective use of it. "Lost in the middle" (Part 12) and needle-in-haystack evals show models often ignore mid-context info. Effective long-context reasoning is an open problem, and long context complements rather than replaces RAG.

```mermaid
flowchart LR
    Q[Quadratic attention O(n²)] --> SOL{Solutions}
    SOL --> A1[RoPE scaling: YaRN/NTK]
    SOL --> A2[Sparse/sliding attention]
    SOL --> A3[Ring attention: distribute sequence]
    SOL --> A4[SSM/linear: Mamba, RWKV — O(n)]
    SOL --> A5[KV compression: MLA, eviction]
```

---

## 17.3 Test-Time Compute (the new scaling axis)

Classic scaling (Part 9) spends compute at *training* time. The 2024 insight: spend more compute at *inference* time — let the model think longer — and accuracy rises **predictably**, a *second* scaling law. A small model that thinks longer can beat a large model that answers instantly. Mechanisms: long chains of thought (Part 11), self-consistency/sampling-and-voting, search (ToT/MCTS), and verifier-guided selection (best-of-N with a reward model). Labs now report **test-time scaling curves** (accuracy vs thinking tokens). The strategic implication: capability is no longer fixed at deployment — you can dial it up per query. This reframes the train-vs-serve compute tradeoff and is the basis of "reasoning effort" product controls.

```mermaid
flowchart LR
    TRAIN[More training compute] --> CAP[Capability]
    TEST[More test-time compute<br/>longer thinking, search, voting] --> CAP
```

---

## 17.4 Reasoning Models (the training side)

Covered deeply in Part 11; as a *research frontier*: **RL with verifiable rewards (RLVR)** + **GRPO** (DeepSeek-R1) made long-CoT reasoning reproducible and showed emergent self-correction from pure reward. Open frontiers: extending RLVR beyond math/code (where verifiers are cheap) to open-ended domains; **process reward models** vs outcome rewards; avoiding "reward hacking" of the chain of thought; the relationship between reasoning and **faithfulness** (does the CoT reflect the real computation?); and efficiency (reasoning is token-expensive). This is arguably the hottest area in the field right now.

---

## 17.5 Retrieval-Augmented Models (beyond bolt-on RAG)

Part 12's RAG is mostly a *pipeline* around a frozen model. The research frontier **builds retrieval into the model**: **RETRO** (retrieve at pretraining time, attend to retrieved chunks via chunked cross-attention) and **Atlas** (retrieval-augmented pretraining + fine-tuning) train the model to *use* a retrieval store natively, achieving strong performance with far fewer parameters (knowledge lives in the datastore, not the weights). Open directions: end-to-end training of retriever + generator, updatable knowledge without retraining, and retrieval for *reasoning* (retrieve relevant lemmas/code), reducing hallucination and enabling smaller, cheaper, always-current models.

---

## 17.6 Synthetic Data

With the **data wall** approaching (Part 9 — finite high-quality human text), models increasingly train on **model-generated data**:
- **Distillation:** a strong model generates training data (responses, reasoning traces) for a smaller one (e.g., R1-distilled models, Alpaca, Orca). Hugely effective and accessible to you.
- **Self-generated + filtered:** generate candidate solutions, **keep only verified-correct ones** (STaR, Rejection sampling / RFT), train on them — bootstrapping capability where you can check answers.
- **Targeted/textbook synthesis:** generate high-quality curated data for specific skills (Phi's "textbooks").
- **RLAIF/AI feedback** (Part 10) as synthetic preference data.

**The risk: model collapse** — training repeatedly on AI-generated data without enough fresh real data degrades diversity and quality (the distribution narrows). Mitigations: mix synthetic with real data, strong filtering/verification, and grounding generation in real sources. The balance of synthetic vs human data is a defining question for the field's trajectory.

```mermaid
flowchart LR
    STRONG[Strong model / verifier] --> GEN[Generate candidates]
    GEN --> FILT[Filter: verify / reward / dedup]
    FILT --> TRAIN[Train next model]
    TRAIN -.guard against.-> COLLAPSE[Model collapse]
```

---

## 17.7 Self-Improving Systems

The ambitious frontier: systems that improve themselves with decreasing human input. Ingredients you've now met: **self-critique/revision** (Constitutional AI), **self-generated + verified data** (STaR/RFT), **RLVR** (learn from automatic verifiers), **self-play/debate**, and **agents that write/test their own tools and skills** (Voyager). The loop: generate → verify → learn → repeat. The hard limits: you need a **reliable verifier/reward** (trivial for math/code, hard for open-ended quality), and avoiding collapse/reward-hacking. Genuinely open-ended self-improvement without human grounding remains unsolved — and is tied to the biggest safety questions. This is where "the research path to frontier models" ultimately points.

---

## 17.8 Other live threads (awareness)
- **New architectures:** Mamba/SSM hybrids, mixture-of-depths (dynamic compute per token), Byte/tokenizer-free models (e.g., BLT), diffusion *language* models.
- **Efficiency:** FP8/FP4 training, better optimizers (Muon, Shampoo/SOAP, Sophia), µP (maximal-update parameterization) for hyperparameter transfer across scales.
- **Interpretability:** sparse autoencoders / dictionary learning to find interpretable features (Anthropic) — both science and a safety tool.
- **Agents at scale & computer use;** multimodal-native unified models; **world models** for video/embodiment.
- **Alignment/safety research:** scalable oversight, weak-to-strong generalization, eval science.

---

## 17.9 Industry, mistakes, papers, exercises

**Industry usage.** Frontier models combine *most* of these: MoE for capacity-efficient scale, long context via RoPE scaling + efficient attention, RLVR-trained reasoning with test-time compute knobs, heavy synthetic data + RLAIF post-training, and (increasingly) retrieval and agentic capabilities. The competitive edge has shifted from "bigger dense pretraining" toward post-training, reasoning, data quality, and efficiency.

**Common mistakes / misconceptions.**
- Thinking MoE is "free" — it trades memory and routing complexity for compute savings.
- Assuming long context window = long context *capability*.
- Believing test-time compute replaces training — they're complementary axes.
- Over-relying on synthetic data → collapse; always keep real data + verification.
- Treating RLVR as general — it needs cheap, reliable verifiers.
- Chasing every new architecture; the Transformer + these refinements still dominate.

**Research papers (frontier reading list).**
- Shazeer et al. (2017) *Outrageously Large Neural Networks (MoE)*; Fedus et al. (2021) *Switch Transformer*; **DeepSeek-V3** (2024).
- *YaRN* (Peng et al., 2023); *Ring Attention* (Liu et al., 2023); *Mamba* (Gu & Dao, 2023); *RWKV*.
- *Scaling LLM Test-Time Compute* (Snell et al., 2024); **DeepSeek-R1** (2025); OpenAI o1 report.
- *RETRO* (Borgeaud et al., 2022); *Atlas* (Izacard et al., 2022).
- *STaR* (Zelikman et al., 2022); *The Curse of Recursion / model collapse* (Shumailov et al., 2023); *Textbooks Are All You Need* (Phi).
- Anthropic interpretability (*Towards Monosemanticity*, *Scaling Monosemanticity*); *Weak-to-Strong Generalization* (OpenAI, 2023).

**Exercises.**
1. Implement a tiny MoE layer (router + top-2 experts + load-balancing loss); train it; inspect expert utilization.
2. Extend a small RoPE model's context with position interpolation/YaRN; test needle-in-haystack at 4×.
3. Reproduce a test-time scaling curve: accuracy vs samples (self-consistency) and vs reasoning length.
4. STaR loop: generate solutions, keep verified-correct ones, fine-tune, measure improvement.
5. Demonstrate model collapse: iteratively train a small generator on its own outputs; quantify diversity loss.

**Mini projects.**
1. **Mini-MoE LM.** Convert your nanoGPT MLP into an MoE; compare loss/params/active-params vs the dense baseline at matched compute.
2. **Distill a reasoner.** Generate reasoning traces from an open reasoning model, SFT a 1–3B model, measure the reasoning gain (very on-trend, fully solo-able).
3. **Long-context retrieval hybrid.** Combine RAG + a long-context model; show when each wins on a long-document QA set.

**Interview questions.**
- "How does MoE decouple capacity from compute? What are its costs?"
- "Why is attention $O(n^2)$ and what are three ways to get long context?"
- "What is test-time compute scaling and how does it relate to training scaling?"
- "How are reasoning models trained, and why are verifiable rewards key?"
- "What is model collapse and how do you avoid it with synthetic data?"
- "What would a genuinely self-improving system require, and what's the bottleneck?"
- "Why might retrieval-augmented pretraining beat a larger dense model?"

**Next:** [Part 18 — Capstone Projects](./part-18-capstones.md). Six builds that turn all of this into a portfolio.
