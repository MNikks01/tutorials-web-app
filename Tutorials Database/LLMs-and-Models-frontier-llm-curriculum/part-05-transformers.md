# Part 5 — Transformers in Extreme Detail

> This is the most important part of the curriculum. If you deeply understand this part, you understand the engine inside every model in Part 1. We build it from the single most important idea — **attention** — derive every equation, visualize the shapes, then assemble the complete architecture. Read it with a notebook open; type every snippet.

```mermaid
flowchart TB
    A[Self-Attention] --> B[Multi-Head Attention]
    B --> C[+ Positional Encoding]
    C --> D[+ Feed-Forward MLP]
    D --> E[+ Residuals & Norm]
    E --> F[Stack N blocks]
    F --> G[Decoder-only Transformer = GPT]
    style A fill:#2563eb,color:#fff
    style G fill:#16a34a,color:#fff
```

---

## 5.1 Attention — the core idea

### Intuition

Consider: *"The animal didn't cross the street because **it** was too tired."* What does "it" refer to? To represent "it" well, the model must **look at** "animal." Attention is the mechanism that lets each token gather information from other relevant tokens — a learned, content-based, weighted lookup.

Think of it as a soft database query. Each token emits:
- a **Query (Q)** — "what am I looking for?"
- a **Key (K)** — "what do I offer / what am I about?"
- a **Value (V)** — "the actual information I'll hand over if you attend to me."

A token's new representation = a weighted sum of all tokens' Values, where the weights come from how well its Query matches each Key.

```mermaid
flowchart LR
    Q["Query of 'it'"] -->|dot product| K1["Key 'animal'"]
    Q -->|dot product| K2["Key 'street'"]
    Q -->|dot product| K3["Key 'tired'"]
    K1 -->|high score| W[Softmax weights]
    K2 -->|low score| W
    K3 -->|med score| W
    W --> S["Weighted sum of Values → new 'it' representation"]
```

### The mathematics (derived)

Start with input embeddings $X \in \mathbb{R}^{n \times d}$ ($n$ tokens, each a $d$-dim vector). Project into queries, keys, values with learned weight matrices:

$$ Q = XW_Q,\quad K = XW_K,\quad V = XW_V $$
where $W_Q, W_K \in \mathbb{R}^{d \times d_k}$ and $W_V \in \mathbb{R}^{d \times d_v}$.

**Step 1 — scores.** How much should token $i$ attend to token $j$? Take the dot product of $q_i$ and $k_j$ (high dot product = similar direction = relevant):

$$ \text{scores} = QK^\top \in \mathbb{R}^{n \times n} $$

**Step 2 — scale.** Divide by $\sqrt{d_k}$. *Why?* For large $d_k$, dot products grow large in magnitude (variance scales with $d_k$), pushing softmax into saturated regions where gradients vanish. Scaling by $\sqrt{d_k}$ keeps variance ~1.

$$ \text{scaled} = \frac{QK^\top}{\sqrt{d_k}} $$

**Step 3 — softmax.** Normalize each row into a probability distribution (attention weights summing to 1):

$$ A = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right) \in \mathbb{R}^{n \times n} $$

**Step 4 — weighted sum of values:**

$$ \boxed{\text{Attention}(Q,K,V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V} $$

That single equation is the heart of modern AI. Trace the shapes: $(n,d_k)(d_k,n) = (n,n)$ attention matrix; $(n,n)(n,d_v) = (n,d_v)$ output. Each output row is a mix of value vectors weighted by relevance.

### Code (from scratch, every line)

```python
import torch, torch.nn.functional as F, math

def scaled_dot_product_attention(Q, K, V, mask=None):
    # Q,K,V: (batch, seq, d_k)
    d_k = Q.size(-1)
    scores = Q @ K.transpose(-2, -1) / math.sqrt(d_k)   # (batch, seq, seq)
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float('-inf'))  # block forbidden positions
    attn = F.softmax(scores, dim=-1)                    # (batch, seq, seq), rows sum to 1
    return attn @ V, attn                               # output (batch, seq, d_k), weights

x = torch.randn(1, 4, 8)            # 1 sentence, 4 tokens, dim 8
Wq, Wk, Wv = (torch.nn.Linear(8, 8, bias=False) for _ in range(3))
out, attn = scaled_dot_product_attention(Wq(x), Wk(x), Wv(x))
print(out.shape, attn.shape)        # torch.Size([1,4,8]) torch.Size([1,4,4])
```

This is **self-attention**: Q, K, V all come from the same sequence `x`. (In cross-attention — used in encoder-decoder — Q comes from one sequence, K/V from another.)

### Causal masking (the GPT essential)

For a *generative* model, token $i$ must not see future tokens $j>i$ (that would be cheating — it'd see the answer). We mask the upper triangle of the score matrix to $-\infty$ before softmax (so those weights become 0):

```python
seq = 4
causal_mask = torch.tril(torch.ones(seq, seq))   # lower-triangular 1s
# rows = queries, cols = keys; position i can attend only to j<=i
# [[1,0,0,0],
#  [1,1,0,0],
#  [1,1,1,0],
#  [1,1,1,1]]
```

```mermaid
flowchart TB
    subgraph Causal["Causal mask (decoder/GPT)"]
        direction LR
        t1["tok1 sees: tok1"]
        t2["tok2 sees: tok1,2"]
        t3["tok3 sees: tok1,2,3"]
        t4["tok4 sees: tok1,2,3,4"]
    end
```

This is *the* difference that makes GPT a generator: each position predicts the next token using only the past.

---

## 5.2 Multi-Head Attention (MHA)

### Why it exists

A single attention "head" computes one kind of relationship. But language has many simultaneous relationships: syntactic (subject↔verb), coreference (it↔animal), positional (adjacent words), semantic. **Multi-head attention runs $h$ attention operations in parallel**, each in a lower-dimensional subspace, letting the model attend to different things in different "representation subspaces." Then concatenate and project.

```mermaid
flowchart TB
    X[Input] --> H1[Head 1<br/>syntax?]
    X --> H2[Head 2<br/>coreference?]
    X --> H3[Head 3<br/>position?]
    X --> Hh[Head h<br/>...]
    H1 --> C[Concatenate]
    H2 --> C
    H3 --> C
    Hh --> C
    C --> O[Output projection W_O]
```

### Mathematics

Split $d$ into $h$ heads of size $d_k = d/h$. For each head $i$:
$$ \text{head}_i = \text{Attention}(XW_Q^i, XW_K^i, XW_V^i) $$
Then:
$$ \text{MHA}(X) = \text{Concat}(\text{head}_1,\dots,\text{head}_h)\,W_O $$

Total parameters are roughly the same as one big-dim attention, but the model gains the ability to attend to multiple patterns at once. Typical: $d=768, h=12, d_k=64$ (GPT-2 small) up to $d=12288, h=96$ (GPT-3).

### Implementation (production-style, batched)

```python
import torch, torch.nn as nn, math

class MultiHeadAttention(nn.Module):
    def __init__(self, d_model, n_heads, dropout=0.0):
        super().__init__()
        assert d_model % n_heads == 0
        self.n_heads, self.d_k = n_heads, d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model, bias=False)  # fused Q,K,V projection
        self.proj = nn.Linear(d_model, d_model, bias=False)     # output projection W_O
        self.drop = nn.Dropout(dropout)

    def forward(self, x, mask=None):
        B, T, C = x.shape
        qkv = self.qkv(x)                                       # (B,T,3C)
        q, k, v = qkv.chunk(3, dim=-1)
        # reshape to (B, n_heads, T, d_k) — heads become a batch dimension
        q = q.view(B, T, self.n_heads, self.d_k).transpose(1, 2)
        k = k.view(B, T, self.n_heads, self.d_k).transpose(1, 2)
        v = v.view(B, T, self.n_heads, self.d_k).transpose(1, 2)
        scores = (q @ k.transpose(-2, -1)) / math.sqrt(self.d_k)  # (B,h,T,T)
        if mask is not None:
            scores = scores.masked_fill(mask == 0, float('-inf'))
        attn = self.drop(scores.softmax(dim=-1))
        out = attn @ v                                          # (B,h,T,d_k)
        out = out.transpose(1, 2).contiguous().view(B, T, C)    # recombine heads
        return self.proj(out)
```

The key trick: heads are folded into the batch dimension so all $h$ attentions happen in one batched matmul on the GPU. In production you'd replace the manual scores/softmax with `F.scaled_dot_product_attention` (which dispatches to **FlashAttention** — a memory-efficient, IO-aware fused kernel; Part 15).

### GQA and MQA (the modern inference optimization)

The KV cache (Part 15) stores K and V for every past token; with many heads this dominates memory at inference. **Multi-Query Attention (MQA)** shares one K/V head across all query heads; **Grouped-Query Attention (GQA)** shares K/V across groups of query heads — a middle ground. Llama 2/3, Mistral, and most modern models use GQA: nearly MHA quality, far smaller KV cache. Remember this from Part 1's "modern recipe."

---

## 5.3 Positional Encoding

### Why it's needed

Attention is **permutation-invariant** — it has no inherent notion of order. "Dog bites man" and "man bites dog" would look identical. We must inject position information.

### (a) Sinusoidal (original Transformer, 2017)

Add fixed sinusoids of different frequencies to the embeddings:
$$ PE_{(pos,2i)} = \sin\!\left(\frac{pos}{10000^{2i/d}}\right),\quad PE_{(pos,2i+1)} = \cos\!\left(\frac{pos}{10000^{2i/d}}\right) $$

Each dimension is a sinusoid of a different wavelength, giving every position a unique fingerprint, and (because of trig identities) relative positions are linearly recoverable. No parameters; can extrapolate somewhat.

```python
def sinusoidal_pe(seq_len, d):
    pos = torch.arange(seq_len).unsqueeze(1)
    div = torch.exp(torch.arange(0, d, 2) * (-math.log(10000.0) / d))
    pe = torch.zeros(seq_len, d)
    pe[:, 0::2] = torch.sin(pos * div)
    pe[:, 1::2] = torch.cos(pos * div)
    return pe
```

### (b) Learned absolute (GPT-1/2, BERT)

Just a trainable embedding table indexed by position. Simple, works well, but **cannot extrapolate** beyond the max length seen in training.

### (c) RoPE — Rotary Position Embeddings (the modern default)

Used by Llama, DeepSeek, Qwen, Mistral, GPT-NeoX. Instead of *adding* a position vector, RoPE **rotates** the Q and K vectors by an angle proportional to their position. The dot product between rotated $q_m$ and $k_n$ then depends only on their **relative** position $m-n$:

$$ \langle R_m q,\, R_n k \rangle = g(q, k, m-n) $$

This elegantly bakes *relative* position directly into the attention score, with no added parameters, and extrapolates better. Conceptually: pair up dimensions and rotate each pair in its 2D plane by $m\theta_i$.

```python
def apply_rope(x, pos, theta=10000.0):
    # x: (..., seq, d) with d even; rotate dimension pairs by position-dependent angle
    d = x.size(-1)
    freqs = 1.0 / (theta ** (torch.arange(0, d, 2).float() / d))   # (d/2,)
    angles = pos[:, None] * freqs[None, :]                          # (seq, d/2)
    cos, sin = angles.cos(), angles.sin()
    x1, x2 = x[..., 0::2], x[..., 1::2]
    return torch.stack([x1*cos - x2*sin, x1*sin + x2*cos], dim=-1).flatten(-2)
```

RoPE is applied to Q and K *inside* attention (not to V, not to the residual stream). It's the single most common positional scheme in modern LLMs — know it cold.

### (d) ALiBi — Attention with Linear Biases

No positional embeddings at all. Instead, add a distance-proportional penalty directly to attention scores: tokens farther away get a larger negative bias (per-head slope $m$):
$$ \text{score}_{ij} = q_i \cdot k_j - m \cdot (i - j) $$
Dead simple, strong **length extrapolation** (train short, run long). Used by some models (e.g., BLOOM, MPT).

### Comparison

| Method | Type | Params | Extrapolation | Used by | Key idea |
|---|---|---|---|---|---|
| Sinusoidal | absolute, additive | none | moderate | original Transformer | fixed sinusoids |
| Learned | absolute, additive | yes | poor | GPT-2, BERT | embedding table |
| **RoPE** | relative, rotation | none | good (w/ scaling) | **Llama, DeepSeek, Qwen, Mistral** | rotate Q,K by position |
| ALiBi | relative, bias | none (slopes) | excellent | BLOOM, MPT | linear distance penalty |

For long-context (Part 17), RoPE is often *interpolated/scaled* (NTK-aware, YaRN) to extend context beyond training length. RoPE + scaling is how models reach 128k–1M tokens.

---

## 5.4 The full Transformer block

A block = attention + MLP, each wrapped in a residual connection and normalization.

```mermaid
flowchart TB
    X[Input x] --> N1[Norm]
    N1 --> ATT[Multi-Head Attention]
    ATT --> A1((+))
    X --> A1
    A1 --> N2[Norm]
    N2 --> FF["MLP: Linear→GELU/SwiGLU→Linear"]
    FF --> A2((+))
    A1 --> A2
    A2 --> Y[Output]
```

**Residual connections** ($x + \text{sublayer}(x)$): give gradients a direct highway, enabling very deep stacks (the same idea as ResNets). Without them, 96-layer Transformers wouldn't train.

**Normalization:** **LayerNorm** (original) normalizes each token's vector to zero mean/unit variance, then scales/shifts with learned params — stabilizes training. **RMSNorm** (modern, Llama/DeepSeek) is a cheaper variant that skips mean-centering. **Pre-norm** (norm *before* the sublayer, as drawn) is now standard — far more stable than the original post-norm.

**Feed-forward MLP:** expands to $4d$, applies a nonlinearity, projects back. This is where much of the model's knowledge/computation lives (≈2/3 of params). Modern models use **SwiGLU**:

```python
class SwiGLU(nn.Module):
    def __init__(self, d, hidden=None):
        super().__init__()
        hidden = hidden or int(8/3 * d)        # ~match 4d param count with the extra gate
        self.w1 = nn.Linear(d, hidden, bias=False)  # gate
        self.w2 = nn.Linear(d, hidden, bias=False)  # value
        self.w3 = nn.Linear(hidden, d, bias=False)  # down-projection
    def forward(self, x):
        return self.w3(F.silu(self.w1(x)) * self.w2(x))   # SiLU-gated
```

**The complete block (modern, pre-norm + RMSNorm):**

```python
class RMSNorm(nn.Module):
    def __init__(self, d, eps=1e-6):
        super().__init__(); self.g = nn.Parameter(torch.ones(d)); self.eps = eps
    def forward(self, x):
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps) * self.g

class Block(nn.Module):
    def __init__(self, d_model, n_heads):
        super().__init__()
        self.n1, self.attn = RMSNorm(d_model), MultiHeadAttention(d_model, n_heads)
        self.n2, self.mlp  = RMSNorm(d_model), SwiGLU(d_model)
    def forward(self, x, mask=None):
        x = x + self.attn(self.n1(x), mask)   # pre-norm + residual
        x = x + self.mlp(self.n2(x))
        return x
```

---

## 5.5 Encoder, Decoder, Decoder-only

The 2017 Transformer was an **encoder-decoder** for translation. Three architectural families emerged:

```mermaid
flowchart LR
    subgraph Enc["Encoder-only (BERT)"]
        E[Bidirectional attention<br/>sees whole sequence] --> EU[Understanding tasks:<br/>classification, embeddings]
    end
    subgraph EncDec["Encoder-Decoder (T5, original)"]
        EE[Encoder: bidirectional] --> DD[Decoder: causal + cross-attn]
        DD --> S2S[Seq-to-seq:<br/>translation, summarization]
    end
    subgraph Dec["Decoder-only (GPT, Claude, Llama)"]
        D[Causal attention<br/>sees only past] --> GEN[Generation:<br/>everything as next-token]
    end
```

| Family | Attention | Trained on | Best at | Examples |
|---|---|---|---|---|
| Encoder-only | bidirectional | masked-token prediction | understanding/embeddings | BERT, RoBERTa |
| Encoder-decoder | enc: bi, dec: causal+cross | seq-to-seq | translation/summarization | T5, BART, original |
| **Decoder-only** | causal | next-token prediction | **generation, general assistant** | **GPT, Claude, Gemini, Llama, DeepSeek** |

### Why GPT (and all frontier chat models) use decoder-only

1. **Generality through next-token prediction.** *Any* task — translation, Q&A, coding, reasoning — can be framed as "continue this text." Decoder-only + autoregression is the most general possible interface. Encoder-decoder bakes in an input/output split that's unnecessary when everything is one stream.
2. **Simplicity & scale.** One stack, one objective, no cross-attention bookkeeping. Simpler architectures scale more cleanly (the bitter lesson again).
3. **In-context learning.** Decoder-only models trained at scale exhibit few-shot learning — put examples in the prompt, no fine-tuning. This emergent property (GPT-3) made the paradigm dominant.
4. **Efficient training signal.** Every token position contributes a prediction/loss term — dense supervision over the whole sequence.
5. **KV caching for fast generation.** Causal structure means past K/V can be cached and reused token by token (Part 15) — efficient autoregressive decoding.

This is why the entire industry converged on decoder-only. You'll build exactly this in Part 6.

### The complete decoder-only model

```python
class GPT(nn.Module):
    def __init__(self, vocab_size, d_model=384, n_heads=6, n_layers=6, max_len=256):
        super().__init__()
        self.tok_emb = nn.Embedding(vocab_size, d_model)
        self.pos_emb = nn.Embedding(max_len, d_model)         # (or RoPE inside attention)
        self.blocks  = nn.ModuleList([Block(d_model, n_heads) for _ in range(n_layers)])
        self.norm_f  = RMSNorm(d_model)
        self.head    = nn.Linear(d_model, vocab_size, bias=False)
        self.head.weight = self.tok_emb.weight                # weight tying (saves params)

    def forward(self, idx, targets=None):
        B, T = idx.shape
        x = self.tok_emb(idx) + self.pos_emb(torch.arange(T, device=idx.device))
        mask = torch.tril(torch.ones(T, T, device=idx.device))
        for blk in self.blocks:
            x = blk(x, mask)
        logits = self.head(self.norm_f(x))                    # (B,T,vocab)
        if targets is None:
            return logits, None
        loss = F.cross_entropy(logits.view(-1, logits.size(-1)), targets.view(-1))
        return logits, loss
```

That is a complete, trainable GPT. Part 6 trains it.

---

## 5.6 Industry usage, mistakes, papers, exercises

**Industry usage.** Every frontier model is a scaled decoder-only Transformer with: RoPE, RMSNorm, pre-norm, SwiGLU, GQA, no biases, FlashAttention kernels, and (for the largest) MoE MLPs. The differences between "frontier" and "your nanoGPT" are scale, data, post-training, and kernels — *not* the box diagram.

**Common mistakes.**
- Forgetting the causal mask → the model "cheats," train loss looks great, generation is garbage.
- Wrong `transpose`/`view` order when splitting heads → silent shape bugs. Always print shapes.
- Applying RoPE to V or to the residual stream (it goes on Q and K only).
- Post-norm + deep stack → instability; use pre-norm.
- Not scaling by $\sqrt{d_k}$ → saturated softmax, dead gradients.
- Forgetting `.contiguous()` after transpose before `.view()`.

**Research papers.**
- *Attention Is All You Need* (Vaswani et al., 2017) — the original. Implement it.
- *BERT* (Devlin et al., 2018) — encoder-only.
- *RoFormer* (Su et al., 2021) — RoPE.
- *Train Short, Test Long: ALiBi* (Press et al., 2021).
- *GLU Variants Improve Transformer* (Shazeer, 2020) — SwiGLU.
- *Root Mean Square Layer Normalization* (Zhang & Sennrich, 2019) — RMSNorm.
- *FlashAttention* (Dao et al., 2022) — the kernel that makes long context feasible.
- The **Illustrated Transformer** (Jay Alammar) and Karpathy's *Let's build GPT* — best visual/code intros.

**Exercises.**
1. Implement scaled dot-product attention and verify rows of the attention matrix sum to 1.
2. Add a causal mask; print the attention matrix and confirm the upper triangle is 0.
3. Implement MHA and check output shape equals input shape.
4. Implement sinusoidal, RoPE, and ALiBi; visualize each as a heatmap and compare.
5. Count parameters of a $d{=}768, h{=}12, L{=}12$ model by hand, then verify with `sum(p.numel() for p in model.parameters())`.
6. Ablate: train the same tiny model with and without the causal mask — explain the train/val gap.

**Mini projects.**
1. **Attention visualizer.** Take a trained tiny GPT, feed a sentence, and plot the per-head attention heatmaps. Identify a head that does something interpretable (e.g., attends to the previous token, or to the subject).
2. **Positional encoding bake-off.** Train three identical tiny models with sinusoidal vs RoPE vs ALiBi; compare loss and length-extrapolation (train at 128, eval at 256).

**Interview questions.**
- "Derive scaled dot-product attention and explain every term, including the $\sqrt{d_k}$."
- "Why multiple heads instead of one big head?"
- "Compare sinusoidal, RoPE, and ALiBi. Why has RoPE become standard?"
- "What does the causal mask do and why is it essential for GPT?"
- "Why decoder-only over encoder-decoder for a chat assistant?"
- "What are residual connections and pre-norm for? What breaks without them?"
- "What's GQA and what problem does it solve?"
- "What's the computational complexity of self-attention in sequence length, and why does that matter for long context?" (Answer: $O(n^2)$ — motivates FlashAttention, sparse/linear attention, and SSMs in Part 17.)

**Next:** [Part 6 — Build GPT From Scratch](./part-06-build-gpt.md). Time to train the model you just assembled.
