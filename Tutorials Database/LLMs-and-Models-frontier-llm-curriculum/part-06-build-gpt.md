# Part 6 — Build GPT From Scratch

> The payoff of Parts 1–5. You'll build three GPTs of increasing capability, all runnable on Colab/a single GPU. This is **nanoGPT-style**: small, from-scratch, every line explained. By the end you'll have trained a real (tiny) language model and understand every tensor that flows through it. Do not skip the typing — implementing is the learning.

```mermaid
flowchart LR
    A[6.1 Char-level GPT<br/>~0.2M params, Shakespeare] --> B[6.2 Word/BPE-level GPT<br/>better tokenization]
    B --> C[6.3 Small GPT<br/>~10-50M params, real dataset, measured]
```

Project repo to mirror: Andrej Karpathy's **nanoGPT** and his *"Let's build GPT"* video. This part is a guided, annotated reconstruction with extensions.

---

## 6.1 Character-level GPT — the complete build

### Step 0 — setup and data

```python
import torch, torch.nn as nn, torch.nn.functional as F, math
torch.manual_seed(1337)
device = 'cuda' if torch.cuda.is_available() else 'cpu'

# Get ~1MB of Shakespeare (tiny, trains in minutes)
# !wget https://raw.githubusercontent.com/karpathy/char-rnn/master/data/tinyshakespeare/input.txt
text = open('input.txt').read()
print(len(text), "characters")
```

### Step 1 — character tokenization (the simplest possible tokenizer)

Tokenization = mapping text ↔ integers. At char level, the "vocabulary" is just the unique characters. (Part 7 does this properly with BPE.)

```python
chars = sorted(set(text))
vocab_size = len(chars)                       # ~65 for Shakespeare
stoi = {c: i for i, c in enumerate(chars)}    # string -> int
itos = {i: c for c, i in stoi.items()}        # int -> string
encode = lambda s: [stoi[c] for c in s]
decode = lambda l: ''.join(itos[i] for i in l)

data = torch.tensor(encode(text), dtype=torch.long)
n = int(0.9 * len(data))
train_data, val_data = data[:n], data[n:]     # 90/10 split — never tune on val's val
```

### Step 2 — batching: how language models see data

The model learns to predict token $t{+}1$ from tokens $1..t$. We sample random chunks of length `block_size`; the *targets* are the inputs shifted by one. This single function is the crux of "self-supervised" — labels are free, taken from the data itself.

```python
block_size = 256     # context length (max tokens the model sees at once)
batch_size = 64

def get_batch(split):
    d = train_data if split == 'train' else val_data
    ix = torch.randint(len(d) - block_size, (batch_size,))      # random start positions
    x = torch.stack([d[i:i+block_size] for i in ix])            # (B, T) inputs
    y = torch.stack([d[i+1:i+block_size+1] for i in ix])        # (B, T) targets = x shifted by 1
    return x.to(device), y.to(device)
```

Concretely: if input is `"To be or not to b"`, the target is `"o be or not to be"` — at each position, predict the next character. The model gets B×T predictions per batch — dense supervision.

### Step 3 — the model

Reuse the components derived in Part 5. Here's a compact, self-contained version (learned positional embeddings for simplicity; swap in RoPE as an exercise):

```python
class Head(nn.Module):
    """one self-attention head"""
    def __init__(self, d_model, head_size):
        super().__init__()
        self.key   = nn.Linear(d_model, head_size, bias=False)
        self.query = nn.Linear(d_model, head_size, bias=False)
        self.value = nn.Linear(d_model, head_size, bias=False)
        self.register_buffer('tril', torch.tril(torch.ones(block_size, block_size)))
        self.dropout = nn.Dropout(0.2)
    def forward(self, x):
        B, T, C = x.shape
        k, q, v = self.key(x), self.query(x), self.value(x)
        wei = q @ k.transpose(-2, -1) * k.shape[-1]**-0.5        # (B,T,T) scaled scores
        wei = wei.masked_fill(self.tril[:T, :T] == 0, float('-inf'))  # causal mask
        wei = self.dropout(F.softmax(wei, dim=-1))
        return wei @ v                                           # (B,T,head_size)

class MultiHead(nn.Module):
    def __init__(self, d_model, n_heads):
        super().__init__()
        head_size = d_model // n_heads
        self.heads = nn.ModuleList([Head(d_model, head_size) for _ in range(n_heads)])
        self.proj  = nn.Linear(d_model, d_model)
        self.dropout = nn.Dropout(0.2)
    def forward(self, x):
        out = torch.cat([h(x) for h in self.heads], dim=-1)
        return self.dropout(self.proj(out))

class FeedForward(nn.Module):
    def __init__(self, d_model):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(d_model, 4*d_model), nn.GELU(),
            nn.Linear(4*d_model, d_model), nn.Dropout(0.2))
    def forward(self, x): return self.net(x)

class Block(nn.Module):
    def __init__(self, d_model, n_heads):
        super().__init__()
        self.sa = MultiHead(d_model, n_heads)
        self.ff = FeedForward(d_model)
        self.ln1, self.ln2 = nn.LayerNorm(d_model), nn.LayerNorm(d_model)
    def forward(self, x):
        x = x + self.sa(self.ln1(x))     # pre-norm + residual
        x = x + self.ff(self.ln2(x))
        return x

class GPT(nn.Module):
    def __init__(self, vocab_size, d_model=384, n_heads=6, n_layers=6):
        super().__init__()
        self.token_emb = nn.Embedding(vocab_size, d_model)
        self.pos_emb   = nn.Embedding(block_size, d_model)
        self.blocks    = nn.Sequential(*[Block(d_model, n_heads) for _ in range(n_layers)])
        self.ln_f      = nn.LayerNorm(d_model)
        self.head      = nn.Linear(d_model, vocab_size)
    def forward(self, idx, targets=None):
        B, T = idx.shape
        x = self.token_emb(idx) + self.pos_emb(torch.arange(T, device=device))  # (B,T,C)
        x = self.ln_f(self.blocks(x))
        logits = self.head(x)                                    # (B,T,vocab)
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.view(-1, vocab_size), targets.view(-1))
        return logits, loss
    @torch.no_grad()
    def generate(self, idx, max_new_tokens, temperature=1.0, top_k=None):
        for _ in range(max_new_tokens):
            idx_cond = idx[:, -block_size:]                      # crop to context window
            logits, _ = self(idx_cond)
            logits = logits[:, -1, :] / temperature              # focus on last position
            if top_k is not None:
                v, _ = torch.topk(logits, top_k)
                logits[logits < v[:, [-1]]] = float('-inf')
            probs = F.softmax(logits, dim=-1)
            idx_next = torch.multinomial(probs, 1)               # sample
            idx = torch.cat([idx, idx_next], dim=1)              # append
        return idx
```

Every line maps to Part 5: embeddings → causal multi-head attention → MLP → residual+norm → stack → LM head → sample. The `generate` loop *is* autoregression: predict, sample, append, repeat.

### Step 4 — the training loop

```python
model = GPT(vocab_size).to(device)
print(sum(p.numel() for p in model.parameters())/1e6, "M parameters")  # ~10M here
opt = torch.optim.AdamW(model.parameters(), lr=3e-4)

@torch.no_grad()
def estimate_loss():
    model.eval(); out = {}
    for split in ['train', 'val']:
        losses = torch.zeros(50)
        for k in range(50):
            x, y = get_batch(split); _, losses[k] = model(x, y)
        out[split] = losses.mean().item()
    model.train(); return out

for step in range(5000):
    if step % 500 == 0:
        l = estimate_loss()
        print(f"step {step}: train {l['train']:.3f}, val {l['val']:.3f}")
    x, y = get_batch('train')
    _, loss = model(x, y)
    opt.zero_grad(set_to_none=True)     # 1. clear old gradients
    loss.backward()                     # 2. backprop (Part 3.6, done by autograd)
    opt.step()                          # 3. AdamW update

# generate
ctx = torch.zeros((1, 1), dtype=torch.long, device=device)
print(decode(model.generate(ctx, 500)[0].tolist()))
```

After ~5k steps (a few minutes on a GPU) val loss drops from ~4.2 to ~1.5 and it produces Shakespeare-flavored text — invented words, plausible structure, character names. It's *learning English from characters with zero prior knowledge.* That's the whole magic, in 150 lines.

### What to observe (the learning happens here)

- **Loss curve.** Train and val fall together, then val flattens/rises slightly → mild overfitting on 1MB. Plot it.
- **Sampling temperature.** `temperature=0.5` → conservative/repetitive; `1.0` → creative; `1.5` → gibberish. Map this to Part 2A.3.
- **Capacity vs data.** Bump `n_layers`/`d_model` and watch overfitting worsen on tiny data → motivates Part 8 (data) and Part 9 (scaling).

---

## 6.2 Word-level / subword GPT — improving the tokenizer

Character-level wastes context (one char ≈ 0.2 "words" of meaning) and makes the model relearn spelling. Switching to **subword (BPE)** tokens means each token carries more meaning, sequences are shorter, and the model learns faster per token. This is the bridge to Part 7.

Quick upgrade using a pretrained BPE tokenizer (you'll *build* BPE in Part 7):

```python
from tokenizers import Tokenizer
# train a tiny BPE on your corpus (Part 7 builds this from scratch)
import tiktoken
enc = tiktoken.get_encoding("gpt2")          # 50257-token BPE vocab
ids = enc.encode(text)
data = torch.tensor(ids, dtype=torch.long)
vocab_size = enc.n_vocab
# decode with enc.decode([...]); rest of the training code is IDENTICAL
```

**What changes and why it matters:**
- `vocab_size` jumps from ~65 to ~50k → the embedding table and LM head grow, but each token is far more informative.
- The same 256-token context now spans ~1000+ characters of text → longer effective memory.
- Loss numbers aren't comparable across tokenizers (per-token loss differs) — compare **bits-per-byte** or downstream quality instead (Part 9).

**Tradeoff to feel:** char-level = tiny vocab, long sequences, must learn spelling; word-level = huge vocab, OOV problems; **subword/BPE = the sweet spot** everyone uses. Part 7 explains exactly why.

---

## 6.3 Small GPT — scale up and measure

Now train something more serious on a larger dataset and *measure properly*. Target: a 10–50M parameter model on a few hundred MB of text (e.g., a slice of OpenWebText / FineWeb / TinyStories).

**Upgrades for the "small GPT":**

1. **Mixed precision** (bf16) — ~2× faster, half the memory:
```python
scaler = torch.cuda.amp.GradScaler()
with torch.autocast(device_type='cuda', dtype=torch.bfloat16):
    _, loss = model(x, y)
```
2. **Gradient accumulation** — simulate a big batch on a small GPU (Part 8):
```python
accum = 4
for micro in range(accum):
    x, y = get_batch('train')
    with torch.autocast('cuda', dtype=torch.bfloat16):
        _, loss = model(x, y); loss = loss / accum
    loss.backward()
torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
opt.step(); opt.zero_grad(set_to_none=True)
```
3. **LR schedule** — warmup + cosine decay (Part 2A.6).
4. **`torch.compile(model)`** — fuses ops, big speedup on modern PyTorch.
5. **Checkpointing** — save/load so you can resume.
6. **Logging** — Weights & Biases or simple CSV; plot train/val loss, LR, tokens/sec.

**Measuring results (do this like a researcher):**

| Metric | What it tells you | How |
|---|---|---|
| Val loss / perplexity | language-modeling quality | `exp(val_loss)` |
| Bits-per-byte | tokenizer-independent quality | `val_loss * tokens/bytes / ln(2)` |
| Tokens/sec | training throughput | tokens processed ÷ wall-clock |
| MFU | hardware efficiency | achieved FLOPs ÷ GPU peak FLOPs (Part 8) |
| Sample quality | qualitative | read generations at fixed temperature |

Run a small **scaling sweep**: train 3 model sizes (e.g., 5M, 15M, 40M) for the same token budget, plot val loss vs params. You'll see a clean downward curve — your first taste of Part 9's scaling laws, reproduced on your own GPU.

```mermaid
flowchart LR
    D[Dataset] --> DL[DataLoader<br/>get_batch]
    DL --> FW[Forward: logits, loss]
    FW --> BW[Backward: autograd]
    BW --> GA[Grad accum + clip]
    GA --> OPT[AdamW + cosine LR]
    OPT --> CK[Checkpoint + log]
    CK --> DL
    FW --> EV[Periodic eval:<br/>val loss, samples]
```

---

## 6.4 Common mistakes (the ones that will actually bite you)

- **Forgetting the causal mask** → train loss ~0 instantly, generations are noise. (The model peeked at the answer.)
- **Train/val leakage** — make sure val data isn't in train.
- **LR too high** → loss → NaN; too low → no movement. Start at 3e-4 for AdamW on small models.
- **Not cropping to `block_size`** in `generate` → index errors or position-embedding overflow.
- **Comparing losses across tokenizers** — meaningless; use bits-per-byte.
- **OOM on GPU** → reduce batch size, use grad accumulation + bf16, shrink `block_size`.
- **Not setting `model.eval()` / `torch.no_grad()` at inference** → dropout active, wasted memory.
- **`set_to_none=True` omitted** — minor, but it's faster and avoids stale-gradient surprises.

## 6.5 Research papers / resources

- Karpathy, *nanoGPT* (repo) and *"Let's build GPT: from scratch, in code, spelled out"* (video) — the canonical companion to this part. Do it alongside.
- *Language Models are Unsupervised Multitask Learners* (GPT-2, Radford et al., 2019).
- *Attention Is All You Need* (re-read with your implementation in hand — it'll click differently now).
- *TinyStories* (Eldan & Li, 2023) — tiny models that produce coherent text; great small-scale target.
- *FineWeb* (HuggingFace, 2024) — modern open pretraining data + the recipe (for 6.3).

## 6.6 Exercises

1. Swap learned positional embeddings for **RoPE** (Part 5.3c); confirm equal/better val loss.
2. Replace `FeedForward` GELU MLP with **SwiGLU**; compare.
3. Implement **top-p (nucleus) sampling** in `generate` and compare outputs to top-k.
4. Add **weight tying** (`self.head.weight = self.token_emb.weight`); confirm param count drops and loss is unchanged/better.
5. Write a `count_flops` function and verify the 6N×tokens rule of thumb (Part 9).
6. Overfit a single batch on purpose (loss → ~0) to sanity-check your training loop — a standard debugging trick.

## 6.7 Mini projects

1. **TinyStories model.** Train a ~10M model on TinyStories; generate short children's stories and evaluate coherence. Astonishingly good for the size — a confidence-builder.
2. **Your-data GPT.** Train on a corpus you care about (your chat logs, a codebase, a book series) and generate in that style. Makes the whole stack tangible.
3. **From-scratch nanoGPT, no copy-paste.** Close all references and rebuild 6.1 from memory. If you can, you understand Transformers.

## 6.8 Interview questions

- "Walk me through one forward+backward pass of a GPT, with tensor shapes at each step."
- "What exactly are the targets during pretraining, and why is it 'self-supervised'?"
- "Why does subword tokenization beat char-level and word-level?"
- "How does autoregressive generation work, step by step?"
- "What is gradient accumulation and when do you need it?"
- "How would you debug a model whose loss is NaN? Whose generations are gibberish despite low train loss?"

**Next:** [Part 7 — Tokenization](./part-07-tokenization.md). We build BPE from scratch and understand the layer beneath every model.
