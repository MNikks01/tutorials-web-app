# Part 16 — Distributed Training

> A frontier model doesn't fit on one GPU — not the weights, not the optimizer states, not the activations (recall Part 8: ~16 bytes/param just for states). Training it requires splitting work across tens to tens-of-thousands of GPUs and keeping them synchronized over high-speed interconnects. This part covers the parallelism strategies (data / tensor / pipeline), memory sharding (ZeRO/FSDP), and the frameworks (DeepSpeed, Megatron-LM) that make trillion-parameter training possible.

```mermaid
flowchart TB
    subgraph Parallelism["The parallelism toolbox (combine them)"]
        DP[Data Parallel<br/>replicate model, split data]
        TP[Tensor Parallel<br/>split each layer's matmuls]
        PP[Pipeline Parallel<br/>split layers across GPUs]
        EP[Expert Parallel<br/>split MoE experts]
        ZeRO[ZeRO/FSDP<br/>shard params+grads+optim states]
    end
```

---

## 16.1 The problem & the interconnect (intuition)

Two reasons one GPU isn't enough: **memory** (a 70B model in mixed precision needs >1TB for weights+grads+optimizer+activations — far beyond 80GB) and **time** (Part 9: a frontier run is $10^{25}$ FLOPs; one GPU would take centuries). So we parallelize. The catch is **communication**: GPUs must exchange gradients/activations constantly, and the bottleneck becomes the network. Hierarchy matters — **NVLink** (intra-node, ~900 GB/s) is far faster than **InfiniBand** (inter-node, ~100s GB/s). The art of distributed training is mapping the parallelism strategy onto this hierarchy so the fastest links carry the heaviest traffic.

The key collective operation is **all-reduce** (sum a tensor across all GPUs and give everyone the result) — used to average gradients in data parallelism. Implemented efficiently (ring/tree) by **NCCL**.

---

## 16.2 Data Parallelism (DP) — the baseline

Replicate the *full* model on each GPU; split the *batch* across them. Each GPU does forward+backward on its shard, then they **all-reduce gradients** (average) so every replica updates identically. Simple, scales throughput linearly — *if* the model fits on one GPU.

```mermaid
flowchart TB
    DATA[Global batch] --> G0[GPU0: full model, batch slice 0]
    DATA --> G1[GPU1: full model, batch slice 1]
    DATA --> G2[GPU2: full model, batch slice 2]
    G0 <-->|all-reduce gradients| G1
    G1 <-->|all-reduce gradients| G2
```

```python
# PyTorch DistributedDataParallel (DDP) — the standard
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP
dist.init_process_group("nccl")
model = DDP(model.to(local_rank), device_ids=[local_rank])
# each rank gets a different data shard via DistributedSampler; DDP all-reduces grads in backward
```

**Limitation:** every GPU stores a *full copy* of params + grads + optimizer states — wasteful and caps model size at "fits on one GPU." Fixed by ZeRO/FSDP.

---

## 16.3 ZeRO / FSDP — sharding the redundancy away

DP replicates the optimizer states (the ~8P AdamW chunk from Part 8) on every GPU — enormous waste. **ZeRO** (Zero Redundancy Optimizer, DeepSpeed) and **FSDP** (Fully Sharded Data Parallel, PyTorch) **shard** these across GPUs instead of replicating, gathering them just-in-time.

```mermaid
flowchart LR
    subgraph Stages["ZeRO stages: progressively shard"]
        Z1[Stage 1: shard optimizer states ~4x mem cut]
        Z2[Stage 2: + shard gradients]
        Z3[Stage 3: + shard parameters = FSDP]
    end
    Z1 --> Z2 --> Z3
```

- **ZeRO-1:** shard optimizer states. **ZeRO-2:** also shard gradients. **ZeRO-3 (= FSDP):** also shard parameters — each GPU holds only a slice of the model; before a layer runs, an **all-gather** reconstructs its full weights, used, then freed. Memory per GPU drops ~linearly with GPU count, enabling huge models with near-DP simplicity.
- **ZeRO-Offload/Infinity:** offload states to CPU/NVMe to train beyond GPU memory (slower).

FSDP is the modern default for training big dense models when you don't need full tensor/pipeline parallelism — it gives most of the memory benefit with a DP-like programming model.

```python
from torch.distributed.fsdp import FullyShardedDataParallel as FSDP
model = FSDP(model)   # shards params, grads, optimizer states across the process group
```

---

## 16.4 Tensor Parallelism (TP) — split a layer across GPUs

When a *single layer* is too big or you want to cut per-GPU compute, split the matrix multiplies themselves. For $Y = XW$, split $W$ by columns across GPUs; each computes a slice of $Y$; an **all-gather/all-reduce** combines them. Megatron-LM showed how to do this for attention (split heads) and MLP (split hidden dim) with minimal communication (two all-reduces per layer).

```mermaid
flowchart LR
    X[Input X] --> G0["GPU0: X·W[:, :half]"]
    X --> G1["GPU1: X·W[:, half:]"]
    G0 --> AR[all-reduce / all-gather]
    G1 --> AR
    AR --> Y[Full output Y]
```

**Cost:** heavy communication *every layer* → must run over the fastest interconnect (NVLink, within a node). TP is typically limited to GPUs in one node (e.g., 8-way). It's how you fit a layer that exceeds one GPU and reduce latency.

---

## 16.5 Pipeline Parallelism (PP) — split layers across GPUs

Assign different *layers* (stages) to different GPUs: GPU0 holds layers 1–8, GPU1 holds 9–16, etc. Activations flow forward stage to stage; gradients flow back. Naively this idles most GPUs (the "bubble"). **Micro-batching** (GPipe) and interleaved schedules (PipeDream/1F1B) keep stages busy by pipelining many micro-batches.

```mermaid
flowchart LR
    subgraph Pipeline["Pipeline stages"]
        S0[GPU0: layers 1-8] --> S1[GPU1: layers 9-16]
        S1 --> S2[GPU2: layers 17-24]
        S2 --> S3[GPU3: layers 25-32]
    end
```

```mermaid
gantt
    title 1F1B pipeline schedule (reduces the bubble)
    dateFormat X
    axisFormat %s
    section GPU0
    F1 :0, 1
    F2 :1, 2
    B1 :2, 3
    section GPU1
    F1 :1, 2
    B1 :3, 4
```

**Cost:** the pipeline bubble (idle time at fill/drain) and the need to balance stages. PP communicates *between stages only* (less than TP), so it can span nodes.

---

## 16.6 3D / 4D parallelism — combine everything

Frontier training composes all strategies (Megatron-DeepSpeed style):

```mermaid
flowchart TB
    subgraph Cluster["Example: 1024 GPUs"]
        direction TB
        TPg["Tensor parallel: 8-way (within node, NVLink)"]
        PPg["Pipeline parallel: 8-way (across nodes)"]
        DPg["Data parallel: 16-way (across node groups)"]
        EPg["+ Expert parallel for MoE"]
    end
    TPg --> PPg --> DPg --> EPg
```

The mapping principle: **TP on the fastest links (intra-node NVLink), PP across nodes, DP/FSDP on top.** E.g., 8-way TP × 8-way PP × 16-way DP = 1024 GPUs. Plus **sequence parallelism** (split the sequence dim to save activation memory) and **expert parallelism** (distribute MoE experts, Part 17). Choosing the split (the "parallelism plan") to maximize MFU is a core skill of training engineers; tools like Megatron auto-tune much of it.

---

## 16.7 The frameworks

| Framework | By | What it gives you |
|---|---|---|
| **PyTorch DDP** | Meta | basic data parallelism — start here |
| **PyTorch FSDP** | Meta | ZeRO-3-style sharding, native, modern default for dense models |
| **DeepSpeed** | Microsoft | ZeRO (1/2/3), offload, pipeline, MoE; config-driven; battle-tested |
| **Megatron-LM** | NVIDIA | efficient TP + PP + sequence parallel; the reference for large-scale; powers many frontier runs |
| **Megatron-DeepSpeed / NeMo** | NVIDIA/MS | combine Megatron parallelism + DeepSpeed ZeRO; full 3D |
| **Accelerate** | HuggingFace | thin wrapper: same code on 1 GPU → multi-node (wraps DDP/FSDP/DeepSpeed) |
| **torchtitan** | Meta | reference PyTorch-native large-scale training (FSDP2 + TP + PP) |

```python
# DeepSpeed: configure ZeRO-3 via JSON, launch with `deepspeed train.py`
# ds_config.json: {"zero_optimization": {"stage": 3, "offload_optimizer": {"device": "cpu"}}, "bf16": {"enabled": true}}
import deepspeed
engine, opt, _, _ = deepspeed.initialize(model=model, config="ds_config.json",
                                         model_parameters=model.parameters())
for batch in loader:
    loss = engine(batch).loss
    engine.backward(loss); engine.step()    # ZeRO handles all the sharding/communication
```

For *your* journey: master DDP → FSDP on a few GPUs (rentable), then read Megatron/DeepSpeed to understand the frontier. You can practice real multi-GPU training on 2–8 rented GPUs for a few dollars/hour.

---

## 16.8 Industry, mistakes, papers, exercises

**Industry usage.** Frontier runs use thousands of H100/B200s with InfiniBand, 3D/4D parallelism, FSDP or Megatron-DeepSpeed, careful **fault tolerance** (checkpoint frequently — at this scale GPUs *will* fail mid-run; a single failure can stall the whole job), and elaborate monitoring of MFU, loss spikes, and gradient norms. Network topology and checkpointing are as important as the math. Google's equivalent runs on TPU pods with **GSPMD/Pathways** (same ideas, different stack).

**Common mistakes.**
- Reaching for TP/PP when FSDP alone suffices (FSDP is simpler — exhaust it first).
- Tensor-parallelizing across slow inter-node links → communication-bound, low MFU.
- Forgetting frequent checkpointing → lose days of a run to one GPU failure.
- Ignoring the pipeline bubble (too few micro-batches).
- Communication/computation not overlapped → idle GPUs.
- Not scaling LR/batch correctly when adding GPUs.
- Debugging at 1000 GPUs instead of reproducing on 8 first.

**Research papers.**
- Rajbhandari et al. (2020), *ZeRO*; Zhao et al. (2023), *PyTorch FSDP*.
- Shoeybi et al. (2019), *Megatron-LM* (tensor parallelism); Narayanan et al. (2021), *Efficient Large-Scale Training on GPU Clusters* (3D parallelism).
- Huang et al. (2019), *GPipe*; Narayanan et al. (2019), *PipeDream*.
- Goyal et al. (2017), *Accurate, Large Minibatch SGD* (scaling rules).
- Llama 3 & DeepSeek-V3 technical reports (real cluster engineering, fault tolerance).

**Exercises.**
1. Run DDP on 2 GPUs (or 2 processes on 1 GPU); confirm gradients are all-reduced and loss matches single-GPU.
2. Switch to FSDP; train a model too big for one GPU; observe per-GPU memory drop with more shards.
3. Compute the memory savings of ZeRO-1/2/3 for a 7B model on 8 GPUs vs plain DDP.
4. Estimate the pipeline bubble fraction for 4 stages and 8 micro-batches; show how more micro-batches shrink it.
5. Design a parallelism plan for a 70B model on 64 H100s (TP×PP×DP); justify the mapping to the interconnect.

**Mini projects.**
1. **Multi-GPU training run.** Rent 4–8 GPUs; train a ~1B model with FSDP + bf16 + gradient checkpointing + activation offload; log MFU and tokens/sec; tune to maximize MFU.
2. **Parallelism explainer.** Build an interactive notebook/diagram that, given model size and cluster, recommends a parallelism plan and estimates memory/throughput.
3. **DeepSpeed vs FSDP bake-off** on the same model/hardware; compare memory, throughput, and ease of use.

**Interview questions.**
- "Compare data, tensor, and pipeline parallelism — what does each split, and what's the communication pattern?"
- "Explain ZeRO stages 1–3 and how FSDP relates."
- "Why is tensor parallelism usually kept within a node?"
- "What is the pipeline bubble and how do you reduce it?"
- "How would you map a parallelism plan onto NVLink + InfiniBand?"
- "Why is checkpointing/fault tolerance critical at scale?"
- "What is all-reduce and where is it used?"

**Next:** [Part 17 — Frontier Research](./part-17-frontier-research.md). The techniques defining the current frontier.
