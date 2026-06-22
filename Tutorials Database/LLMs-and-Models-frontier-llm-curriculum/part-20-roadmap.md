# Part 20 — Realistic Roadmap (30 / 90 / 180 / 365 days)

> A concrete, calendar-driven plan to go from "JS engineer" to "can train, fine-tune, align, and reason about LLMs, with a portfolio." It's demanding but doable part-time (~10–15 hrs/week) or faster full-time. Adjust to your pace — **consistency beats intensity.** Each stage lists topics, projects, papers, courses, books, and repos.

```mermaid
flowchart LR
    D30[30 days<br/>Foundations + first GPT] --> D90[90 days<br/>Fine-tuning + RAG + agents]
    D90 --> D180[180 days<br/>Pretraining + alignment + serving]
    D180 --> D365[365 days<br/>Frontier topics + specialization + contribution]
```

**Guiding principles.** (1) Build > read — every topic ends in code. (2) Ship publicly — GitHub + writeups from day one. (3) Spaced repetition — revisit Parts 3–5 often; they're the foundation. (4) Read papers *with implementation in hand*. (5) Rent GPUs when needed (Lambda/RunPod/Vast, a few $/hr) — don't let hardware block you.

---

## 30-Day Plan — Foundations + Your First GPT

**Goal:** Python+PyTorch fluency, ML/DL fundamentals, and a trained nanoGPT. (Curriculum Parts 2–6.)

**Topics.**
- Week 1: Python for JS devs + NumPy/Pandas/Matplotlib; the math slice (linear algebra, calculus, probability, cross-entropy) at intuition level. (Part 2)
- Week 2: ML fundamentals — gradient descent, backprop *from scratch* (NumPy), build micrograd. (Part 3)
- Week 3: DL — MLP/CNN/RNN/LSTM in PyTorch; why Transformers won. Attention + MHA + positional encodings. (Parts 4–5)
- Week 4: Build & train nanoGPT (char → BPE level); reproduce Shakespeare/TinyStories. (Part 6)

**Projects.** micrograd clone + MNIST-from-scratch (Part 3); **nanoGPT trained on TinyStories** (Capstone 1 v0).

**Papers.** *Attention Is All You Need*; GPT-2 paper; skim the Illustrated Transformer.

**Courses.** Karpathy *Neural Networks: Zero to Hero* (do all of it — perfectly matched to weeks 2–4); fast.ai Part 1 (optional, practical); 3Blue1Brown linear algebra + calculus + neural nets.

**Books.** *Deep Learning* (Goodfellow) ch. 2–9 as reference; ISLR for stats intuition.

**Repos.** `karpathy/nanoGPT`, `karpathy/micrograd`, `karpathy/minbpe`.

**Milestone:** you've trained a working LLM and understand every line.

---

## 90-Day Plan — Applied LLMs: Fine-tuning, RAG, Agents

**Goal:** wield open models — fine-tune them, build RAG, build agents. The most *immediately employable* skills. (Parts 7, 10, 12, 13, plus serving basics.)

**Topics (days 31–90).**
- Tokenization deep dive; build a full BPE tokenizer. (Part 7)
- SFT + LoRA/QLoRA; DPO; chat templates; evaluation. (Part 10)
- RAG: embeddings, vector DBs, chunking, hybrid search, reranking, RAGAS eval. (Part 12)
- Agents: ReAct, tool/function calling, memory, guardrails; one framework (LangGraph). (Part 13)
- Inference basics: serve with vLLM/Ollama; quantization. (Part 15 intro)

**Projects.** **RAG assistant** (Capstone 3); **tool-using assistant** (Capstone 4 v0); a LoRA fine-tune of a 1–3B model on a dataset you care about, evaluated on MT-Bench.

**Papers.** InstructGPT; DPO; LoRA/QLoRA; RAG (Lewis); ReAct; Self-Consistency; CoT.

**Courses.** HuggingFace LLM Course + NLP Course; DeepLearning.AI short courses (RAG, agents, fine-tuning); LangChain/LangGraph docs.

**Books.** *Natural Language Processing with Transformers* (Tunstall et al.); *Hands-On Large Language Models* (Alammar & Grootendorst).

**Repos.** `huggingface/transformers`, `trl`, `peft`, `unslothai/unsloth`, `vllm-project/vllm`, `langchain-ai/langgraph`, a vector DB (`qdrant`/`chroma`).

**Milestone:** you can take any open model and fine-tune, augment, and deploy it — a hireable skill set.

---

## 180-Day Plan — Building Real Models: Pretraining, Alignment, Serving, Scaling

**Goal:** go deeper than "use the API" into how models are *made* — data pipelines, scaling laws, full alignment, distributed training, production serving. (Parts 8, 9, 11, 14, 15, 16.)

**Topics (days 91–180).**
- Data pipelines: collection, cleaning, dedup (MinHash), quality scoring, sharding/packing. (Part 8)
- Scaling laws: Chinchilla, compute-optimal, reproduce a mini scaling law. (Part 9)
- Reasoning: CoT/self-consistency/reflection/ToT; **mini-RLVR with GRPO**; distill a reasoner. (Part 11)
- Multimodal: ViT/CLIP, build mini-LLaVA; diffusion from scratch on MNIST. (Part 14)
- Inference engineering: KV cache, PagedAttention, speculative decoding, quantization. (Part 15)
- Distributed training: DDP → FSDP on rented multi-GPU; read DeepSpeed/Megatron. (Part 16)

**Projects.** **Coding assistant** (Capstone 2); **multi-agent system** (Capstone 5); a real multi-GPU FSDP training run; a distilled reasoning model; a from-scratch diffusion model.

**Papers.** Chinchilla; FineWeb report; Constitutional AI; DeepSeek-R1; ZeRO; Megatron-LM; vLLM/PagedAttention; CLIP; DDPM/Stable Diffusion; FlashAttention.

**Courses.** Stanford CS336 *Language Modeling from Scratch* (the single best advanced course — builds an LLM end to end; do this); Stanford CS224N (NLP); CS231n (vision); HF *Deep RL* course.

**Books.** *Build a Large Language Model (From Scratch)* (Sebastian Raschka — excellent, hands-on); *Designing Machine Learning Systems* (Huyen) for production.

**Repos.** `EleutherAI/lm-evaluation-harness`, `microsoft/DeepSpeed`, `NVIDIA/Megatron-LM`, `pytorch/torchtitan`, `OpenAccess-AI-Collective/axolotl`, `huggingface/diffusers`, `haotian-liu/LLaVA`, `huggingface/datatrove`.

**Milestone:** you understand and have hands-on experience with the *full* model-creation pipeline at small scale.

---

## 1-Year Plan — Frontier Topics, Specialization, Contribution

**Goal:** reach the research frontier, pick a specialization, and start contributing — the on-ramp to a lab or serious independent work. (Part 17 + depth + community.)

**Topics (days 181–365).**
- Frontier research: MoE (build a mini-MoE), long context (YaRN, ring/flash, Mamba), test-time compute, RLVR, synthetic data + collapse, retrieval-augmented pretraining, interpretability. (Part 17)
- **Pick a specialization** and go deep (see below).
- Reproduce a recent paper end to end.
- Train a **domain-specific model** with a real eval showing improvement. (Capstone 6)
- Read 2–3 papers/week in your specialization; write summaries.

**Specialization tracks (choose 1–2):**

| Track | Focus | Why |
|---|---|---|
| **Pretraining & scaling** | data, architectures, scaling laws, efficiency, distributed | core model-building; closest to "build frontier models" |
| **Post-training & reasoning** | RLHF/RLAIF, RLVR, reasoning, evals | hottest area; high leverage; reproducible solo |
| **Inference & systems** | serving, kernels (Triton/CUDA), quantization, MoE inference | high industry demand; concrete wins |
| **Multimodal** | vision/audio/video, diffusion, unified models | fast-growing frontier |
| **Agents** | tool use, multi-agent, computer use, agent evals | breakout product area |
| **Alignment & interpretability** | safety, oversight, SAEs, evals | mission-critical; lab-aligned |

**Projects.** Capstone 6 (domain model); a paper reproduction; a mini-MoE LM; **an open-source contribution** (vLLM, TRL, transformers, Axolotl — fix issues, add features); a public writeup/blog series. Optionally: a small original experiment + a workshop paper.

**Papers.** Your specialization's canon + the latest (follow arXiv cs.CL/cs.LG, lab blogs, the papers in Parts 11/16/17). DeepSeek-V3/R1, Llama 3, Qwen, and the newest reasoning/efficiency work.

**Courses.** CS336 (if not done); MIT 6.5940 *TinyML & Efficient Deep Learning* (efficiency track); CUDA/Triton tutorials (systems track); advanced RL (for reasoning track).

**Books.** Specialization-specific; plus stay current via papers (textbooks lag the frontier here).

**Repos.** Contribute to: `vllm-project/vllm`, `huggingface/trl` & `transformers`, `axolotl`, `deepspeed`, `sgl-project/sglang`. Study: `deepseek-ai/*`, `meta-llama/*`, `Dao-AILab/flash-attention`, `state-spaces/mamba`.

**Community.** EleutherAI / HuggingFace / relevant Discords; publish on GitHub + X/blog; engage with paper authors; consider Kaggle/competitions; apply for compute grants (e.g., research credits). This is how you get *noticed* by labs.

**Milestone:** you have a portfolio of working systems, a paper reproduction, an open-source contribution, and depth in a specialization — the realistic profile for joining an AI lab/research team where you'd get frontier-scale compute.

---

## The honest path to "frontier" (revisited)

```mermaid
flowchart LR
    A[Master reproducible 95%<br/>this curriculum] --> B[Build portfolio<br/>capstones + writeups]
    B --> C[Contribute to open source<br/>+ reproduce papers]
    C --> D[Specialize deeply<br/>1-2 tracks]
    D --> E[Join a lab / team / grant<br/>= access to compute + data + collaborators]
    E --> F[Contribute to frontier models]
```

You cannot build a GPT-5-class model alone — that requires an organization's compute ($), data, and team (Part 1.6). But this roadmap gets you everything *except* the capital: the knowledge, the skills, and a portfolio that proves them. The last step — frontier-scale compute and data — comes through a lab, a well-funded startup, or a research grant, and the way in is exactly the portfolio and specialization this plan builds. Many current frontier researchers started precisely here.

**Keep a learning log.** Track what you build, papers you read, and metrics you hit. In a year it's both a portfolio and proof of the trajectory.

---

## Quick-reference: the whole curriculum as a checklist

- [ ] Part 2: Python+PyTorch+math foundations
- [ ] Part 3: backprop from scratch (micrograd, MNIST)
- [ ] Parts 4–5: DL history + Transformers (attention, MHA, RoPE)
- [ ] Part 6: nanoGPT trained (char + BPE)
- [ ] Part 7: BPE tokenizer from scratch
- [ ] Parts 8–9: data pipeline + mini scaling law
- [ ] Part 10: SFT + DPO (+ mini RLHF/Constitutional AI)
- [ ] Part 11: reasoning harness + mini-RLVR/GRPO
- [ ] Part 12: production RAG (Capstone 3)
- [ ] Part 13: tool-using + multi-agent (Capstones 4, 5)
- [ ] Part 14: mini-LLaVA + diffusion from scratch
- [ ] Part 15: KV cache + vLLM + quantization
- [ ] Part 16: FSDP multi-GPU run
- [ ] Part 17: mini-MoE + distilled reasoner
- [ ] Part 18: all 6 capstones shipped
- [ ] Part 19: full open-stack pipeline
- [ ] Specialization chosen + 1 paper reproduced + 1 OSS contribution

You started knowing JS/React. If you work through this, you'll understand and be able to build every component of a modern LLM system — and know exactly what it takes to push toward the frontier. Start with [Part 1](./part-01-big-picture.md), and build something this week.
