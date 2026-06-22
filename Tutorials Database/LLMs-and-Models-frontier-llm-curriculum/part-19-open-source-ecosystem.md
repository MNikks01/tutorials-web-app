# Part 19 — The Open-Source Ecosystem

> You don't build frontier-adjacent systems from scratch every time — you stand on a mature open-source stack. This part maps the essential tools: what each does, where it fits in the pipeline, and when to reach for it. Learn the *layers* and you can swap any individual tool.

```mermaid
flowchart TB
    subgraph Train["Training & fine-tuning"]
        PT[PyTorch] --> TF[Transformers]
        TF --> TRL[TRL]
        TF --> AX[Axolotl]
        TF --> UN[Unsloth]
        PT --> DS[DeepSpeed]
        PT --> MEG[Megatron-LM]
    end
    subgraph Serve["Inference & serving"]
        VLLM[vLLM]
        OLL[Ollama]
        LCPP[llama.cpp]
    end
    Train --> Serve
```

---

## 19.1 The foundation

**PyTorch** — the bedrock. Tensors, autograd, `nn.Module`, optimizers, distributed (DDP/FSDP), `torch.compile`. *Everything* else is built on it. Master this; it's non-negotiable. (Alternatives: JAX/Flax — used by Google/DeepMind on TPUs, great for research and `pmap`/`pjit` parallelism; worth knowing exists.)

**HuggingFace Transformers** — the model hub + unified API (`AutoModel`, `AutoTokenizer`, `pipeline`, `Trainer`, `generate`). Thousands of pretrained models, one interface. The default starting point for using or fine-tuning any open model. Siblings: `datasets` (data loading/streaming), `tokenizers` (fast BPE), `accelerate` (device/distributed abstraction), `evaluate`, `peft` (LoRA/QLoRA).

---

## 19.2 Fine-tuning & alignment tools

**TRL** (Transformer Reinforcement Learning) — HuggingFace's post-training library: `SFTTrainer`, `RewardTrainer`, `DPOTrainer`, `PPOTrainer`, `GRPOTrainer`. The standard way to do Part 10's SFT/DPO/RLHF/reasoning-RL. Integrates with PEFT and accelerate.

**Axolotl** — a config-driven (YAML) fine-tuning framework wrapping Transformers/TRL/DeepSpeed. You specify model, dataset, LoRA/full, and parallelism in a YAML and it handles the rest. Popular for reproducible, no-boilerplate fine-tuning of open models. Great for capstone Project 6.

**Unsloth** — optimized fine-tuning: custom Triton kernels + clever memory management give ~2× speed and ~50–70% less VRAM for LoRA/QLoRA, letting you fine-tune larger models on a single consumer GPU. Reach for it when GPU-poor. (Single-GPU focused.)

```python
# TRL DPO (Part 10) — the standard alignment tool
from trl import DPOTrainer, DPOConfig
trainer = DPOTrainer(model, args=DPOConfig(beta=0.1, bf16=True),
                     train_dataset=pref_ds, tokenizer=tok)
trainer.train()
```

| Tool | Use it when | Style |
|---|---|---|
| TRL | you want explicit control over SFT/DPO/RLHF/GRPO | Python API |
| Axolotl | reproducible config-driven fine-tunes, multi-GPU | YAML config |
| Unsloth | GPU-poor, fast LoRA/QLoRA on one GPU | Python, optimized |
| PEFT | LoRA/QLoRA adapters (used by all above) | library |

---

## 19.3 Large-scale training

**DeepSpeed** (Microsoft) — ZeRO (1/2/3) sharding, CPU/NVMe offload, pipeline parallelism, MoE support. Config-driven; the standard way to train models too big for one GPU without writing parallelism by hand. (Part 16.)

**Megatron-LM** (NVIDIA) — the reference implementation of efficient tensor + pipeline + sequence parallelism for the largest models; powers many frontier runs. Lower-level, maximum performance. Often combined with DeepSpeed (Megatron-DeepSpeed) or used via **NeMo** (NVIDIA's higher-level framework). (Part 16.)

**torchtitan** (Meta) — PyTorch-native reference for large-scale pretraining (FSDP2 + TP + PP + float8); clean code to learn modern large-scale training.

---

## 19.4 Inference & serving

**vLLM** — the open serving default: PagedAttention + continuous batching + quantization + speculative decoding + an OpenAI-compatible server. High throughput, easy. Use for serving any open model in production or for fast batch generation. (Part 15.)

**llama.cpp** — C/C++ inference that runs LLMs efficiently on **CPUs, Macs (Metal), and consumer GPUs** via the **GGUF** quantized format (2–8 bit). The engine behind local/edge LLM usage. Astonishingly portable — runs a 7B model on a laptop.

**Ollama** — a friendly wrapper over llama.cpp: `ollama run llama3` pulls and serves a quantized model with one command, plus a local API. The easiest way to run models locally for development and prototyping.

| Tool | Best for | Hardware |
|---|---|---|
| vLLM | high-throughput server/cloud | data-center GPUs |
| TensorRT-LLM | max perf on NVIDIA | NVIDIA GPUs |
| SGLang | structured/agentic, prefix caching | GPUs |
| llama.cpp | local/edge, portable, GGUF | CPU/Mac/consumer GPU |
| Ollama | easiest local dev | laptop/desktop |

```bash
ollama run llama3.1            # local model in one command
vllm serve meta-llama/Llama-3.1-8B-Instruct   # OpenAI-compatible production server
```

---

## 19.5 Supporting tools (know these exist)
- **Data:** `datasets`, `datatrove` (FineWeb pipeline), Lilac/dolma (curation), FAISS/Qdrant/Chroma (vectors, Part 12).
- **Experiment tracking:** Weights & Biases, MLflow, TensorBoard.
- **Evaluation:** `lm-evaluation-harness` (EleutherAI — the standard benchmark runner), `lighteval`, RAGAS (RAG), LM judge frameworks.
- **Kernels:** Triton (write fused GPU kernels in Python), FlashAttention, xFormers.
- **Agents:** LangGraph, AutoGen, CrewAI, OpenAI/Claude Agent SDKs (Part 13).
- **Orchestration:** Ray (distributed Python), Slurm (HPC scheduling), Kubernetes.
- **Quantization:** bitsandbytes, AutoGPTQ, AutoAWQ, llama.cpp (GGUF).

---

## 19.6 How it fits together (the full open stack)

```mermaid
flowchart LR
    D[datatrove/datasets<br/>data] --> TOK[tokenizers]
    TOK --> TR[PyTorch + Transformers]
    TR --> SCALE[DeepSpeed/FSDP/Megatron<br/>scale training]
    SCALE --> FT[TRL/Axolotl/Unsloth<br/>fine-tune + align]
    FT --> EVAL[lm-eval-harness<br/>evaluate]
    EVAL --> SERVE[vLLM/llama.cpp/Ollama<br/>serve]
    SERVE --> AGENT[LangGraph/SDKs<br/>agents]
    TR -.track.-> WB[W&B]
```

A realistic solo project flow: pull a base model from HuggingFace → fine-tune with Axolotl/Unsloth/TRL (LoRA) → evaluate with lm-eval-harness → quantize → serve with vLLM (cloud) or Ollama/llama.cpp (local) → wrap in an agent. You can do this entire loop on rented GPUs for a few dollars.

---

## 19.7 Industry, mistakes, exercises

**Industry usage.** Labs use customized/forked versions of these (Megatron-DeepSpeed, internal data tools) plus proprietary infra. The open stack is close enough that learning it transfers directly. Open models (Llama, Qwen, DeepSeek, Mistral, Gemma) + this tooling is a genuinely capable platform — most non-frontier production AI runs on exactly this.

**Common mistakes.**
- Reaching for Megatron/DeepSpeed when FSDP + Unsloth on one GPU would do.
- Not using vLLM for serving (leaving 10× throughput on the table).
- Ignoring `lm-evaluation-harness` and hand-rolling flawed evals.
- Version hell — pin versions; these libraries move fast and break.
- Using `Trainer` defaults without understanding them.
- Forgetting that LoRA adapters must be merged or loaded correctly at inference.

**Exercises.**
1. Fine-tune the same model three ways — raw TRL, Axolotl YAML, Unsloth — and compare speed, VRAM, and ergonomics.
2. Serve a model with vLLM and the *same* model with Ollama; compare throughput and ease.
3. Run `lm-evaluation-harness` on a base vs your fine-tuned model across 3 benchmarks.
4. Quantize a model to GGUF and run it on your laptop via llama.cpp; measure tokens/sec.
5. Train a model with FSDP, then DeepSpeed ZeRO-3; compare memory and throughput.

**Mini project.** **"Open-stack pipeline."** End-to-end: datasets → Axolotl LoRA fine-tune → lm-eval-harness eval → GGUF quantize → Ollama local serve → simple agent. One repo demonstrating fluency with the whole ecosystem — a strong portfolio piece.

**Interview questions.**
- "Walk me through the open-source LLM stack from data to deployment."
- "When would you use DeepSpeed vs FSDP vs Megatron?"
- "vLLM vs llama.cpp — when each?"
- "What does TRL provide and how does Axolotl relate to it?"
- "How does Unsloth get its speed/memory wins?"
- "How would you fine-tune and deploy a 7B model on a $10/hr budget?"

**Next:** [Part 20 — Realistic Roadmap](./part-20-roadmap.md). Putting it all on a calendar.
