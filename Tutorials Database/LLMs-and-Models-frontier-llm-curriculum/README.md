# Building Frontier AI: A Complete University-Level Curriculum

**From software engineer → LLM engineer → frontier AI researcher.**

This curriculum teaches you to understand and build large language models in the spirit of Claude / GPT / Gemini / DeepSeek / Grok — starting from "I know JS/React/Node" and ending at "I can train, align, scale, and reason about frontier models, and contribute to research."

It does **not** pretend you can clone GPT-5 in your bedroom. Frontier models cost $10M–$1B+ in compute and require petabyte-scale data pipelines and thousands of GPUs. What you *can* do — and what this curriculum delivers — is build every component yourself at small scale, understand exactly how the big ones work, and acquire the engineering + research skills that the labs actually hire for.

---

## How to read this curriculum

Each Part is a standalone Markdown file. They are ordered as a dependency chain — later parts assume earlier ones — but you can jump around once you have the foundations (Parts 2–5).

Every topic is taught with the same 10-layer method:

1. **Intuition** — the mental model, in plain language.
2. **Mathematics** — the equations, derived not just stated.
3. **Code** — runnable PyTorch (nanoGPT-style: small, from-scratch, single-GPU/Colab-friendly).
4. **Visualization** — Mermaid diagrams and shape-tracing.
5. **Industry usage** — how the labs actually do it.
6. **Common mistakes** — the bugs that cost you a week.
7. **Interview questions** — what gets asked at labs.
8. **Research papers** — the primary sources, with what to extract from each.
9. **Exercises** — to test understanding.
10. **Mini projects** — to build muscle.

> **Mindset:** treat every claim as something you can verify by running code. The single biggest accelerator is *implementing* things, even badly. Reading about attention teaches you 10%; writing the 20-line einsum that computes it teaches you the other 90%.

---

## The map

```mermaid
flowchart TD
    P1[Part 1: Big Picture] --> P2[Part 2: Foundations<br/>Math + Python + Ecosystem]
    P2 --> P3[Part 3: Machine Learning]
    P3 --> P4[Part 4: Deep Learning]
    P4 --> P5[Part 5: Transformers]
    P5 --> P6[Part 6: Build GPT from Scratch]
    P6 --> P7[Part 7: Tokenization]
    P7 --> P8[Part 8: Training Pipeline]
    P8 --> P9[Part 9: Scaling Laws]
    P9 --> P10[Part 10: Alignment<br/>SFT/RLHF/RLAIF]
    P10 --> P11[Part 11: Reasoning Models]
    P11 --> P12[Part 12: Memory Systems]
    P12 --> P13[Part 13: Agent Systems]
    P10 --> P14[Part 14: Multimodal]
    P8 --> P15[Part 15: Inference Engineering]
    P8 --> P16[Part 16: Distributed Training]
    P16 --> P17[Part 17: Frontier Research]
    P11 --> P17
    P17 --> P18[Part 18: Capstones]
    P13 --> P18
    P18 --> P19[Part 19: Open-Source Ecosystem]
    P19 --> P20[Part 20: Realistic Roadmap]

    style P5 fill:#2563eb,color:#fff
    style P6 fill:#2563eb,color:#fff
    style P10 fill:#7c3aed,color:#fff
    style P18 fill:#16a34a,color:#fff
```

---

## Contents

| Part | File | What you learn |
|------|------|----------------|
| 1 | [part-01-big-picture.md](./part-01-big-picture.md) | What a frontier model *is*; GPT/Claude/Gemini/DeepSeek/Grok/Llama compared; the full training stack |
| 2 | [part-02-foundations.md](./part-02-foundations.md) | Linear algebra, calculus, probability, info theory, optimization; Python, NumPy/Pandas, PyTorch/HF |
| 3 | [part-03-machine-learning.md](./part-03-machine-learning.md) | Supervised/unsupervised, loss functions, gradient descent, backprop (derived + coded) |
| 4 | [part-04-deep-learning.md](./part-04-deep-learning.md) | Perceptron → MLP → CNN → RNN → LSTM, and why Transformers won |
| 5 | [part-05-transformers.md](./part-05-transformers.md) | Attention from first principles, MHA, positional encodings (sinusoidal/RoPE/ALiBi), full architecture |
| 6 | [part-06-build-gpt.md](./part-06-build-gpt.md) | Build char-GPT, word-GPT, and a small GPT in PyTorch, line by line |
| 7 | [part-07-tokenization.md](./part-07-tokenization.md) | BPE/SentencePiece/WordPiece/tiktoken; build a BPE tokenizer from scratch |
| 8 | [part-08-training-pipeline.md](./part-08-training-pipeline.md) | Data collection/cleaning/dedup; sharding/packing; GPU/VRAM/throughput/batch math |
| 9 | [part-09-scaling-laws.md](./part-09-scaling-laws.md) | Kaplan vs Chinchilla, compute-optimal training, real worked examples |
| 10 | [part-10-alignment.md](./part-10-alignment.md) | SFT, reward modeling, PPO, DPO, RLAIF, Constitutional AI |
| 11 | [part-11-reasoning.md](./part-11-reasoning.md) | CoT, self-consistency, reflection, ToT, search, tool use, agentic + RL reasoning |
| 12 | [part-12-memory.md](./part-12-memory.md) | RAG, vector DBs, episodic/semantic/long-term memory, implemented |
| 13 | [part-13-agents.md](./part-13-agents.md) | Tool-use agents, multi-agent, LangGraph/AutoGen/CrewAI/OpenAI Agents SDK |
| 14 | [part-14-multimodal.md](./part-14-multimodal.md) | CLIP, ViT, diffusion/Stable Diffusion, Whisper, video generation |
| 15 | [part-15-inference.md](./part-15-inference.md) | KV cache, quantization, speculative decoding, continuous batching, vLLM/TensorRT |
| 16 | [part-16-distributed-training.md](./part-16-distributed-training.md) | DP/TP/PP, FSDP, DeepSpeed/ZeRO, Megatron-LM, with diagrams |
| 17 | [part-17-frontier-research.md](./part-17-frontier-research.md) | MoE, retrieval-augmented LMs, long context, test-time compute, synthetic data, self-improvement |
| 18 | [part-18-capstones.md](./part-18-capstones.md) | 6 capstone projects from tiny-GPT to multi-agent systems |
| 19 | [part-19-open-source-ecosystem.md](./part-19-open-source-ecosystem.md) | PyTorch, Transformers, TRL, Axolotl, Unsloth, vLLM, Ollama, llama.cpp, DeepSpeed, Megatron |
| 20 | [part-20-roadmap.md](./part-20-roadmap.md) | Concrete 30 / 90 / 180 / 365-day plans with topics, projects, papers, courses, books, repos |

---

## Prerequisites and setup

You already have: JavaScript, React, Next.js, Node, Express, Firebase, backend basics. That's a strong engineering base — it means you understand systems, async, and APIs. What you'll add:

- **Python** (Part 2) — you'll be fluent in ~2 weeks coming from JS.
- **PyTorch** (Parts 2–6) — the lingua franca of research.
- **A GPU.** Options, cheapest → most capable:
  - *Google Colab (free / Pro $10/mo)* — perfect for Parts 1–7.
  - *Kaggle notebooks* — free 30 GPU-hours/week (T4×2 or P100).
  - *Cloud rentals* — Lambda, RunPod, Vast.ai (~$0.30–$2/hr for a 3090/4090/A100). Use for Parts 8+.
  - *Local* — a single RTX 3090/4090 (24 GB) handles everything in Parts 1–13 and a lot of 14–18.

Minimum environment:

```bash
# Python 3.11 recommended
python -m venv .venv && source .venv/bin/activate
pip install torch numpy pandas matplotlib
pip install transformers datasets tokenizers accelerate
pip install jupyterlab
# Later parts add: trl peft bitsandbytes vllm deepspeed sentencepiece einops wandb
```

Verify your GPU:

```python
import torch
print(torch.__version__, torch.cuda.is_available())
print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU only")
```

---

## A note on honesty and scope

This curriculum will repeatedly tell you the truth about what's feasible solo:

- You **can** train a 10M–1B parameter model that genuinely works.
- You **can** fine-tune (LoRA/QLoRA) 7B–70B models on a single GPU.
- You **can** reproduce every algorithm the labs use (attention, RLHF, MoE routing, speculative decoding) at small scale.
- You **cannot** match GPT-5/Opus capability alone — that's a function of compute ($), data scale, and large research teams, not a secret you're missing.

The path to "contribute to frontier models" is: master these fundamentals → build a portfolio of real implementations → publish/contribute to open source → join a lab or research group where you get access to the compute and data. This curriculum gets you everything except the compute budget — and teaches you exactly what to do with it once you have it.

Start with [Part 1](./part-01-big-picture.md).
