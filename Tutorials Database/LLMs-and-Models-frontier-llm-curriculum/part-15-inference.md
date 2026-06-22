# Part 15 — Inference Engineering

> Training makes the model; **inference is what users actually touch** — and serving frontier models cheaply and fast is its own frontier discipline. A naive `model.generate()` is 10–100× slower and costlier than a well-engineered serving stack. This part covers the KV cache, quantization, speculative decoding, continuous batching, and the engines (vLLM, TensorRT-LLM) that make GPT-class latency possible.

```mermaid
flowchart LR
    REQ[Requests] --> BATCH[Continuous batching]
    BATCH --> KV[Paged KV cache]
    KV --> QUANT[Quantized weights]
    QUANT --> SPEC[Speculative decoding]
    SPEC --> KERN[Fused kernels / FlashAttention]
    KERN --> OUT[Low-latency tokens]
```

---

## 15.1 Why inference is hard (intuition)

Autoregressive generation produces **one token at a time**, each requiring a full forward pass over the whole model. Two phases with very different characteristics:

- **Prefill:** process the prompt (all tokens at once) — *compute-bound*, parallel, fast per token.
- **Decode:** generate output tokens one by one — *memory-bandwidth-bound*, sequential. Each step you must read all the model weights from GPU memory to produce a single token, so throughput is limited by how fast you can move weights, not by FLOPs.

This memory-bandwidth bottleneck is the central fact of LLM inference. Almost every technique below either (a) reduces memory traffic, (b) does more useful work per memory read (batching), or (c) generates more than one token per pass (speculation).

```mermaid
flowchart LR
    P["Prefill: prompt tokens (parallel, compute-bound)"] --> D1[Decode tok 1]
    D1 --> D2[Decode tok 2]
    D2 --> D3[Decode tok 3 ... sequential, memory-bound]
```

---

## 15.2 KV cache — the foundational optimization

In causal attention, generating token $t$ needs the Keys and Values of all previous tokens. Without caching you'd recompute K/V for the entire prefix at *every* step — $O(n^2)$ wasted work. The **KV cache** stores past K and V so each new token only computes its own Q/K/V and attends to the cached K/V. This turns per-step cost from $O(n)$ recompute to $O(1)$ extra — the single most important inference optimization. It's why generation is feasible at all.

```python
# conceptual: cache grows by one token per step
def decode_step(model, new_token, kv_cache):
    q, k, v = model.qkv(new_token)             # only for the new token
    kv_cache.k = torch.cat([kv_cache.k, k], 1) # append
    kv_cache.v = torch.cat([kv_cache.v, v], 1)
    attn = softmax(q @ kv_cache.k.transpose(-2,-1) / scale) @ kv_cache.v
    return model.head(attn), kv_cache
```

**The catch:** the KV cache *consumes a lot of memory* and grows with sequence length × batch size × layers × heads. For long contexts and many concurrent users it can exceed the model weights themselves. Managing it is the central challenge → PagedAttention, GQA, quantized KV.

**KV cache size** ≈ `2 × n_layers × n_kv_heads × head_dim × seq_len × batch × bytes`. This is why **GQA/MQA** (Part 5.2 — fewer KV heads) and **KV-cache quantization** matter so much for serving.

---

## 15.3 PagedAttention & continuous batching (vLLM's breakthrough)

**Problem:** classic serving pre-allocates a contiguous KV block for each request's max length → massive fragmentation and waste (most requests are shorter; you can't fit many).

**PagedAttention** (vLLM, Kwon et al., 2023) borrows OS virtual-memory paging: store the KV cache in fixed-size **blocks** (pages) that needn't be contiguous, with a block table mapping logical→physical. Near-zero waste, enables sharing (e.g., common prompt prefixes share pages), and far higher concurrency. This alone gave ~2–4× throughput.

**Continuous (in-flight) batching:** instead of static batches (wait for the slowest request, GPU idles), the scheduler adds/removes requests from the running batch *every step* — finished sequences leave, new ones join immediately. Keeps the GPU saturated → huge throughput gains under real, variable traffic.

```mermaid
flowchart TB
    subgraph Static["Static batching (wasteful)"]
        S[Wait for slowest; GPU idles on finished seqs]
    end
    subgraph Continuous["Continuous batching (vLLM)"]
        C[Per-step: evict finished, admit new<br/>GPU always full]
    end
```

---

## 15.4 Quantization — smaller, faster weights

Store/compute weights in lower precision to cut memory and bandwidth (the bottleneck). FP16/BF16 (16-bit) is standard; quantization goes to 8-bit, 4-bit, or lower.

| Format | Bits | Use | Notes |
|---|---|---|---|
| FP16/BF16 | 16 | training + serving baseline | bf16 preferred for training |
| FP8 | 8 | modern training + inference | Hopper/Blackwell hardware support |
| INT8 (e.g., LLM.int8, SmoothQuant) | 8 | inference | ~2× smaller, minimal quality loss |
| INT4 (GPTQ, AWQ) | 4 | inference | ~4× smaller; great quality/size tradeoff; standard for local LLMs |
| NF4 (QLoRA) | 4 | fine-tuning frozen base | Part 10 |

- **PTQ (post-training quantization):** quantize a trained model directly. **GPTQ** (error-minimizing, layer-by-layer) and **AWQ** (activation-aware, protects salient weights) are the standard 4-bit methods.
- **QAT (quantization-aware training):** simulate quantization during training for best quality at very low bits.
- **Weight vs activation vs KV-cache quantization:** you can quantize each independently; KV-cache quantization directly attacks the §15.2 memory problem.

Tradeoff: lower bits → less memory, more speed, slightly lower quality. 4-bit (AWQ/GPTQ) is the sweet spot for serving most open models; it's why a 70B model can run on a single 48GB GPU or even a laptop (via llama.cpp, Part 19).

```python
# load a 4-bit AWQ/GPTQ model (illustrative)
from transformers import AutoModelForCausalLM
model = AutoModelForCausalLM.from_pretrained("model-AWQ", device_map="auto")  # ~4x smaller
```

---

## 15.5 Speculative decoding — generate multiple tokens per pass

Decode is sequential and memory-bound, so the big model is *underutilized* per step. **Speculative decoding** (Leviathan et al., 2023): a small, fast **draft model** proposes several tokens ahead; the big **target model** verifies them *all in one parallel forward pass*; accepted tokens are kept, the first rejected one is corrected. Because verification is parallel (cheap given the memory-bound regime), you get 2–3× speedup **with identical output distribution** (it's mathematically exact, not an approximation).

```mermaid
flowchart LR
    DRAFT[Small draft model] -->|propose 4 tokens| GUESS["t1 t2 t3 t4"]
    GUESS --> VERIFY[Big model verifies all 4 in ONE pass]
    VERIFY -->|accept t1,t2; reject t3| KEEP["keep t1,t2 + corrected t3"]
    KEEP --> DRAFT
```

Variants: **Medusa** (extra heads predict multiple future tokens, no separate draft model), **EAGLE**, **lookahead decoding**, n-gram/prompt-based drafts. Widely deployed for latency-critical serving.

---

## 15.6 Other key techniques
- **FlashAttention** (Part 5): IO-aware fused attention kernel — avoids materializing the $n\times n$ matrix in slow memory; essential for long context, used in both training and inference.
- **Chunked prefill / disaggregated prefill-decode:** separate the compute-bound prefill from memory-bound decode (even onto different GPU pools) to optimize each.
- **Prefix caching:** cache KV for shared prompt prefixes (system prompts, few-shot examples) across requests — skip recomputing them.
- **Tensor parallelism for inference** (Part 16): split a model too big for one GPU across several.
- **CUDA graphs / kernel fusion / `torch.compile`:** cut per-step launch overhead.

---

## 15.7 The engines

| Engine | By | Strengths |
|---|---|---|
| **vLLM** | Berkeley/community | PagedAttention + continuous batching; the open serving default; easy, fast, broad model support |
| **TensorRT-LLM** | NVIDIA | maximum performance on NVIDIA GPUs via compiled, hardware-tuned kernels; more setup |
| **SGLang** | community | fast, RadixAttention prefix caching, great for structured/agentic workloads |
| **TGI** (Text Generation Inference) | HuggingFace | production server, easy HF integration |
| **llama.cpp / Ollama** | community | CPU/edge/local, GGUF quantized models (Part 19) |
| **DeepSpeed-Inference / FasterTransformer** | Microsoft/NVIDIA | large-model inference, TP |

```python
# vLLM: production-grade serving in ~3 lines
from vllm import LLM, SamplingParams
llm = LLM(model="meta-llama/Llama-3.1-8B-Instruct", tensor_parallel_size=1)
out = llm.generate(["Explain KV cache."], SamplingParams(temperature=0.7, max_tokens=256))
# vLLM also exposes an OpenAI-compatible server: `vllm serve <model>`
```

---

## 15.8 How GPT-class systems achieve low latency (putting it together)
A frontier serving stack stacks *all* of the above: **continuous batching** keeps GPUs full; **PagedAttention** maximizes concurrency; **quantized weights + KV cache** cut the memory-bandwidth bottleneck; **speculative decoding** multiplies tokens/pass; **FlashAttention + fused kernels + CUDA graphs** trim overhead; **prefix caching** skips repeated prompt work; **tensor parallelism** spreads big models; and smart **routing/autoscaling** (and for MoE, expert routing) balances load. Latency metrics to know: **TTFT** (time-to-first-token, dominated by prefill) and **TPOT/ITL** (time-per-output-token, dominated by decode); plus throughput (tokens/sec across all users) and cost ($/M tokens).

```mermaid
flowchart TB
    subgraph Stack["Production inference stack"]
        R[Router / autoscaler] --> CB[Continuous batching scheduler]
        CB --> PA[PagedAttention KV]
        PA --> Q[Quantized weights + KV]
        Q --> SD[Speculative decoding]
        SD --> FK[FlashAttention + fused kernels]
        FK --> TP[Tensor parallel across GPUs]
    end
```

---

## 15.9 Industry, mistakes, papers, exercises

**Industry usage.** vLLM/TensorRT-LLM/SGLang power most LLM APIs and self-hosted deployments. Cost economics drive everything: batching + quantization + speculation can cut $/token by 10×+. Providers expose latency knobs (streaming, priority) and use prefix caching for system prompts. MoE inference adds expert-routing/placement challenges (Part 17).

**Common mistakes.**
- Using vanilla `generate()` in production (no batching, no paging) → terrible throughput.
- Ignoring the KV cache memory blowup at long context / high concurrency → OOM.
- Over-quantizing (e.g., naive 3-bit) → quality cliff; validate on your tasks.
- Optimizing throughput while ignoring latency (TTFT/TPOT) or vice versa — know your SLO.
- Forgetting prefix caching for repeated system prompts.
- Benchmarking with one request — measure under realistic concurrent load.

**Research papers.**
- Kwon et al. (2023), *vLLM / PagedAttention* — read this.
- Leviathan et al. (2023) & Chen et al. (2023), *Speculative Decoding*; Cai et al. (2024), *Medusa*.
- Dao et al. (2022/2023), *FlashAttention 1/2*.
- Frantar et al. (2022), *GPTQ*; Lin et al. (2023), *AWQ*; Dettmers et al. (2022), *LLM.int8*.
- Pope et al. (2022), *Efficiently Scaling Transformer Inference*.

**Exercises.**
1. Implement a KV cache in your Part 6 GPT; measure the generation speedup vs recompute.
2. Serve a model with vLLM; benchmark tokens/sec and TTFT vs HuggingFace `generate` under 1, 8, 32 concurrent requests.
3. Quantize a 7B model to INT8 and INT4 (AWQ/GPTQ); compare memory, speed, and a small eval — find the quality cliff.
4. Run speculative decoding (draft + target) and measure speedup and acceptance rate.
5. Compute the KV-cache memory for a 7B model at 32k context, batch 16; show how GQA and KV quantization shrink it.

**Mini projects.**
1. **Serving benchmark harness.** Compare vLLM vs TGI vs raw HF on throughput, TTFT, TPOT across loads and quantization levels; produce a report.
2. **Local LLM box.** Quantize and serve a capable model on consumer hardware (llama.cpp/Ollama + a small vLLM); measure tokens/sec; expose an OpenAI-compatible endpoint.
3. **From-scratch speculative decoding** on your nanoGPT (use a tiny model to draft for a bigger one).

**Interview questions.**
- "Why is LLM decode memory-bandwidth-bound, and what follows from that?"
- "What is the KV cache and why is it essential? What's its downside?"
- "Explain PagedAttention and continuous batching."
- "How does speculative decoding speed things up without changing the output distribution?"
- "Compare INT8/INT4 quantization methods and their tradeoffs."
- "What are TTFT and TPOT, and which optimizations target each?"
- "How would you cut the serving cost of a 70B model by 10×?"

**Next:** [Part 16 — Distributed Training](./part-16-distributed-training.md). How to train models too big for one GPU.
