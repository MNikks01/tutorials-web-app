# Part 2 — Foundations: Mathematics, Python, and the ML Ecosystem

> You don't need a math PhD to build LLMs. You need *fluency* in a specific slice of math and the ability to read it in papers and translate it to code. This part gives you exactly that slice — no more, no less — plus the Python and tooling stack. Treat it as a reference you'll return to, not a wall to climb before starting.

A reassurance for the JS engineer: you already think in functions, data structures, and composition. ML adds (a) thinking in *tensors* (n-dimensional arrays) and (b) thinking in *gradients* (how outputs change as you nudge inputs). Those two ideas are the whole game.

---

## 2A — Mathematics

For each topic: **why it matters → concepts → the one mental model → exercises → resources.**

### 2A.1 Linear Algebra — *the language of neural networks*

**Why it matters.** A neural network is mostly matrix multiplications. Embeddings, attention, and weight layers are all linear algebra. "GPT runs" literally means "billions of matrix multiplies happen." If you understand one thing deeply, make it this.

**Concepts to learn:**

- **Scalars, vectors, matrices, tensors.** A tensor is just an n-dim array. Token embedding = vector. A batch of embeddings = matrix. A batch over time = 3D tensor `(batch, seq, dim)`.
- **Matrix multiplication.** $C = AB$, where $C_{ij} = \sum_k A_{ik}B_{kj}$. Internalize the *shape rule*: `(m,k) @ (k,n) = (m,n)`. 80% of ML debugging is shape debugging.
- **Dot product** as similarity: $a \cdot b = |a||b|\cos\theta$. This is *literally* how attention measures how related two tokens are.
- **Matrix–vector products** as linear transformations (rotate/scale/project space).
- **Transpose, identity, inverse.**
- **Norms** ($L_1$, $L_2$): measuring vector length / magnitude — used in normalization and regularization.
- **Eigenvalues/eigenvectors, SVD** (lighter touch): for understanding PCA, low-rank structure, and *why LoRA works* (Part 10).
- **Broadcasting** — NumPy/PyTorch's rule for operating on mismatched shapes. Not "math" but essential.

**The one mental model:** *a matrix is a function that transforms vectors.* `y = Wx` takes a vector `x` and produces a new vector `y` in a (possibly different-dimensional) space. A neural net is a stack of such transformations with nonlinearities between them.

```python
import torch
x = torch.randn(8, 16)      # 8 tokens, each a 16-dim vector
W = torch.randn(16, 32)     # transform 16-dim -> 32-dim
y = x @ W                   # (8,16)@(16,32) = (8,32)
print(y.shape)              # torch.Size([8, 32])
```

**Exercises.** (1) By hand, multiply a 2×3 by a 3×2. (2) Given shapes `(4,8,16)` and `(16,32)`, what's the result of `@`? (Answer: `(4,8,32)` — batched matmul.) (3) Compute the cosine similarity between `[1,0,1]` and `[1,1,0]`. (4) In PyTorch, build two random embeddings and rank 5 random "tokens" by similarity to a query.

**Resources.** 3Blue1Brown *Essence of Linear Algebra* (watch all of it — best 3 hours you'll spend); Gilbert Strang *Intro to Linear Algebra* / MIT 18.06; the linear algebra chapter of *Deep Learning* (Goodfellow).

### 2A.2 Calculus — *how models learn*

**Why it matters.** Training = minimizing a loss by following its gradient downhill. The gradient is calculus. Backpropagation is the chain rule applied systematically. You won't compute derivatives by hand in practice (autograd does it), but you must understand *what* it's doing.

**Concepts:**

- **Derivative** as slope / rate of change. $f'(x)$ = how much $f$ changes per unit change in $x$.
- **Partial derivatives & gradients.** $\nabla f$ = vector of partials, points in the direction of steepest increase. Gradient *descent* goes the opposite way.
- **Chain rule.** $\frac{d}{dx}f(g(x)) = f'(g(x))\cdot g'(x)$. This is the entire mathematical content of backprop.
- **Jacobian & Hessian** (awareness level): matrix of first / second derivatives.
- **Gradients of common ops:** matmul, sum, softmax, cross-entropy. You'll derive these in Part 3.

**The one mental model:** *the gradient is an arrow pointing toward higher loss; you step the opposite direction.* Learning rate = step size.

```python
x = torch.tensor(3.0, requires_grad=True)
y = x**2 + 2*x          # f(x) = x^2 + 2x, f'(x) = 2x + 2
y.backward()            # autograd computes df/dx
print(x.grad)           # tensor(8.) == 2*3 + 2
```

**Exercises.** (1) Derive $f'(x)$ for $f(x)=x^3$. (2) Apply the chain rule to $\sin(x^2)$. (3) Verify the autograd result above by hand for $x=5$. (4) Plot $f(x)=x^2$ and a gradient-descent trajectory from $x=10$ using $x \leftarrow x - 0.1 f'(x)$.

**Resources.** 3Blue1Brown *Essence of Calculus*; Khan Academy multivariable calculus; *The Matrix Calculus You Need For Deep Learning* (Parr & Howard — read this once you've done Part 3).

### 2A.3 Probability — *models output distributions*

**Why it matters.** An LLM outputs a *probability distribution* over the next token. Sampling, temperature, top-k/top-p, perplexity, and the loss function are all probability.

**Concepts:** random variables; discrete vs continuous distributions; PMF/PDF; expectation $E[X]$ and variance; conditional probability $P(A|B)$ and Bayes' rule; independence; the **categorical/multinomial distribution** (what softmax produces); **Gaussian** distribution (weight init, diffusion, noise); **maximum likelihood estimation** (what training *is*); sampling.

**The one mental model:** *the model never "knows" the next word; it assigns probabilities, and we sample.* Temperature reshapes that distribution (high = flatter/more random, low = peakier/more deterministic).

```python
logits = torch.tensor([2.0, 1.0, 0.1])
probs = torch.softmax(logits, dim=-1)     # categorical distribution
print(probs)                               # tensor([0.659, 0.242, 0.099])
sample = torch.multinomial(probs, 1)       # sample a token id
```

**Exercises.** (1) Two dice — P(sum = 7)? (2) Apply softmax to `[1,2,3]` by hand. (3) Show that dividing logits by temperature T<1 sharpens the distribution. (4) Bayes: a test is 99% accurate, disease prevalence 1% — P(disease | positive)?

**Resources.** Harvard Stat 110 (Blitzstein); *Think Bayes*; the probability chapter of *Deep Learning*.

### 2A.4 Statistics — *evaluating and trusting results*

**Why it matters.** You'll constantly ask "is this improvement real or noise?" Statistics keeps you honest: estimators, variance across seeds, confidence, overfitting, train/val/test discipline.

**Concepts:** mean/median/variance/std; sampling and estimators; bias–variance tradeoff; correlation vs causation; train/validation/test splits; cross-validation; overfitting/underfitting; statistical significance and why you run multiple seeds; distribution shift.

**The one mental model:** *a single eval number is a sample from a noisy process.* Always ask about variance and the baseline.

**Exercises.** (1) Compute mean/variance of `[2,4,4,4,5,5,7,9]` by hand. (2) Explain bias–variance with a real overfitting example. (3) Why can a model hit 99% train and 60% test accuracy?

**Resources.** *Introduction to Statistical Learning* (ISLR — free, superb); StatQuest (Josh Starmer) YouTube.

### 2A.5 Information Theory — *the loss function itself*

**Why it matters.** The training objective of every LLM, **cross-entropy loss**, is straight information theory. Perplexity (the headline LM metric) is its exponential. Understanding entropy demystifies what "the model is learning."

**Concepts:**

- **Entropy** $H(p) = -\sum_i p_i \log p_i$ — average "surprise" / uncertainty of a distribution.
- **Cross-entropy** $H(p,q) = -\sum_i p_i \log q_i$ — surprise of using model distribution $q$ when truth is $p$. **This is the loss.**
- **KL divergence** $D_{KL}(p\|q) = \sum_i p_i \log\frac{p_i}{q_i}$ — how far $q$ is from $p$. Used in RLHF/PPO (keep the policy near the reference), distillation, VAEs.
- **Perplexity** $= e^{\text{cross-entropy}}$ — "effective number of choices" the model is confused among. Lower is better.
- **Mutual information** (awareness).

**The one mental model:** *cross-entropy loss = average bits of surprise per token.* Minimizing it = making the model less surprised by real text = making it predict better.

```python
import torch.nn.functional as F
logits = torch.tensor([[2.0, 1.0, 0.1]])
target = torch.tensor([0])                 # correct token = index 0
loss = F.cross_entropy(logits, target)     # = -log(softmax(logits)[0])
print(loss.item(), torch.exp(loss).item()) # loss and perplexity
```

**Exercises.** (1) Entropy of a fair coin? A biased coin (0.9/0.1)? (2) Compute cross-entropy for the snippet above by hand. (3) Why is perplexity = exp(cross-entropy) and what does PPL=1 mean? (4) Show $D_{KL}(p\|q) \neq D_{KL}(q\|p)$ with an example.

**Resources.** *Elements of Information Theory* (Cover & Thomas — reference); the relevant chapters of *Deep Learning*; 3B1B's entropy/KL videos.

### 2A.6 Optimization — *the engine of training*

**Why it matters.** Training is optimization. SGD, Adam, learning-rate schedules, weight decay, gradient clipping — these *are* the levers you pull to make a model converge (or not).

**Concepts:** loss landscapes; convex vs non-convex; **gradient descent** and **stochastic** GD; **mini-batches**; **momentum**; **Adam/AdamW** (the workhorse for LLMs); learning-rate **warmup + cosine decay**; **weight decay** / regularization; **gradient clipping**; vanishing/exploding gradients; local minima vs saddle points (in high-D, saddles dominate).

**The one mental model:** *you're a hiker in fog descending a mountain, feeling only the local slope (gradient), taking steps (learning rate), with memory of recent direction (momentum/Adam).*

```python
model = torch.nn.Linear(16, 4)
opt = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)
# inside a training step:
opt.zero_grad()
loss = F.cross_entropy(model(torch.randn(8,16)), torch.randint(0,4,(8,)))
loss.backward()
torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)  # gradient clipping
opt.step()
```

**Exercises.** (1) Implement vanilla GD on $f(x)=x^2$ from $x=10$; plot convergence vs learning rate (try 0.01, 0.1, 1.01 — watch the last one diverge). (2) Explain why mini-batch GD is noisier but faster than full-batch. (3) What problem does Adam's per-parameter adaptive LR solve over plain SGD? (4) Why warmup?

**Resources.** Sebastian Ruder's *An overview of gradient descent optimization algorithms*; the optimization chapter of *Deep Learning*; the Adam paper (Kingma & Ba).

> **Math reality check.** You can start Part 3 with *just* §2A.1, §2A.2, §2A.3, and §2A.5 at intuition level. Deepen the rest as you hit it. Don't gate progress on "finishing math."

---

## 2B — Programming Foundations

### 2B.1 Python for the JavaScript engineer

You'll be productive fast. Mental translation table:

| Concept | JavaScript | Python |
|---|---|---|
| Variable | `let x = 5` | `x = 5` |
| Function | `const f = (a,b) => a+b` | `def f(a, b): return a + b` |
| Array / list | `[1,2,3]` | `[1, 2, 3]` |
| Object / dict | `{a:1}` | `{"a": 1}` |
| `null` | `null`/`undefined` | `None` |
| Template string | `` `hi ${x}` `` | `f"hi {x}"` |
| Async | `async/await`, Promises | `async/await`, coroutines (asyncio) |
| Package mgr | npm | pip / uv / conda |
| Truthy empties | `[] ` is truthy | `[]`, `{}`, `""`, `0` are **falsy** |

**Syntax essentials:** significant whitespace (indentation = blocks, no braces); `for x in iterable`; **list/dict comprehensions** `[x*2 for x in xs if x>0]` (you'll see these everywhere); `enumerate`, `zip`, `range`; unpacking `a, b = b, a`; `*args, **kwargs`; f-strings; context managers `with open(...) as f:`.

**OOP:**

```python
from dataclasses import dataclass

@dataclass
class Config:
    n_layers: int = 12
    n_heads: int = 12
    d_model: int = 768

class Block:
    def __init__(self, cfg: Config):
        self.cfg = cfg
    def forward(self, x):
        return x  # PyTorch modules subclass nn.Module and define forward()
```

Every PyTorch model you write subclasses `torch.nn.Module` and implements `__init__` (define layers) and `forward` (define computation). That's the core OOP pattern you need.

**Type hints** (used heavily in modern ML code and great for readability):

```python
from typing import Optional
def attention(q: torch.Tensor, k: torch.Tensor, v: torch.Tensor,
              mask: Optional[torch.Tensor] = None) -> torch.Tensor:
    ...
```

**Async programming.** Less central to *training* (which is GPU-bound and synchronous) but essential for *serving/agents* (Parts 13, 15) where you await many model/tool calls concurrently:

```python
import asyncio
async def call_tool(name): 
    await asyncio.sleep(0.1); return f"{name} done"
async def main():
    results = await asyncio.gather(call_tool("web"), call_tool("code"))
asyncio.run(main())
```

**Data structures.** Know list, dict, set, tuple and their complexity; `collections` (`defaultdict`, `Counter`, `deque`); generators (`yield`) for streaming big datasets without loading all into RAM (critical in Part 8).

**Common mistakes (JS→Python):** mutable default arguments (`def f(x=[])` is a classic bug — the list persists across calls); integer division `//` vs `/`; 0-based but slicing `a[1:3]` excludes index 3; deep vs shallow copy; forgetting `self` in methods.

**Resources.** *Automate the Boring Stuff* (fast on-ramp); *Fluent Python* (deep); the official tutorial; for the JS dev specifically, just build something small (a CLI) in a day.

### 2B.2 Scientific computing

**NumPy** — n-dimensional arrays + vectorized ops. PyTorch's API mirrors it, so this is your warm-up. Master: array creation, indexing/slicing, **broadcasting**, `reshape`/`transpose`, reductions (`sum`, `mean`, `argmax` with `axis`), and *vectorizing* (replacing Python loops with array ops — 10–100× faster).

```python
import numpy as np
a = np.arange(12).reshape(3, 4)   # 3x4 matrix
print(a.sum(axis=0))              # column sums -> shape (4,)
print(a[:, 1])                    # second column
print((a * 2 + 1).mean())         # vectorized arithmetic
```

**Pandas** — tabular data (DataFrames). You'll use it for dataset inspection, cleaning, and analysis (Part 8). Master: `read_csv`/`read_parquet`, filtering `df[df.col > 0]`, `groupby`, `apply`, handling missing values, merging.

**Matplotlib** — plotting. You'll plot loss curves, learning rates, attention maps, scaling-law fits constantly. Master: `plt.plot`, `plt.imshow` (for attention heatmaps), labels/legends, subplots.

```python
import matplotlib.pyplot as plt
losses = [3.0, 2.4, 2.0, 1.7, 1.5]
plt.plot(losses); plt.xlabel("step"); plt.ylabel("loss"); plt.title("Training")
plt.savefig("loss.png")
```

**Exercise.** Load any CSV with Pandas, compute summary stats, and plot a histogram of one column. Then do a pure-NumPy version of "normalize each row of a matrix to unit length" without a Python loop.

### 2B.3 The Machine Learning ecosystem

```mermaid
flowchart TB
    subgraph Low["Low level"]
        CUDA[CUDA / cuDNN]
        TRITON[Triton<br/>write GPU kernels in Python]
    end
    subgraph Core["Core framework"]
        PT[PyTorch<br/>tensors + autograd + nn]
    end
    subgraph High["High-level libraries"]
        HF[Transformers<br/>model zoo + Trainer]
        DS[datasets<br/>data loading]
        TOK[tokenizers]
        ACC[Accelerate<br/>multi-GPU made easy]
        TRL[TRL / PEFT<br/>RLHF + LoRA]
    end
    CUDA --> PT
    TRITON --> PT
    PT --> HF
    PT --> ACC
    HF --> TRL
    HF --> TOK
    HF --> DS
```

- **PyTorch** — the foundation. Dynamic computation graphs (define-by-run, like normal Python), autograd, `nn.Module`, optimizers, `DataLoader`. *This is the single most important tool in the curriculum.* You'll write raw PyTorch in Parts 3–6 before touching anything higher level — that's deliberate; high-level libraries hide the very things you're trying to learn.
- **HuggingFace Transformers** — thousands of pretrained models with a unified API (`AutoModel`, `AutoTokenizer`), plus a `Trainer`. You'll use it from Part 10 onward for fine-tuning real models.
- **HuggingFace `datasets`** — efficient, memory-mapped dataset loading/streaming (Part 8).
- **`tokenizers`** — fast Rust-backed BPE/WordPiece (Part 7).
- **Accelerate** — thin wrapper that makes the *same* training code run on CPU / 1 GPU / multi-GPU / multi-node with no rewrites (Part 16).
- **TRL** — Transformer Reinforcement Learning: SFT, reward modeling, PPO, DPO, GRPO (Part 10). **PEFT** — parameter-efficient fine-tuning (LoRA/QLoRA).
- **Triton** — write custom fused GPU kernels in Python-like syntax (what FlashAttention-style speedups are built on). Advanced; Parts 15–16.

**Install + smoke test:**

```bash
pip install torch transformers datasets tokenizers accelerate
```

```python
from transformers import AutoTokenizer, AutoModelForCausalLM
tok = AutoTokenizer.from_pretrained("gpt2")
model = AutoModelForCausalLM.from_pretrained("gpt2")
ids = tok("Hello, I am a language model", return_tensors="pt")
out = model.generate(**ids, max_new_tokens=20)
print(tok.decode(out[0]))
```

If that runs, your environment is real and you've already loaded and run a 124M-param GPT. 

**Common mistakes.** Mixing CPU/GPU tensors (`.to(device)` everything consistently); forgetting `model.eval()` / `torch.no_grad()` at inference; version mismatches (pin versions); chasing high-level libraries before understanding the primitives.

---

## 2C — Putting it together (mini projects for Part 2)

1. **"Linear algebra playground."** In a notebook, implement matrix multiply with explicit loops, then with NumPy, then with PyTorch; time all three; confirm identical results. Internalize why vectorization matters.
2. **"Gradient descent visualizer."** Minimize $f(x,y)=x^2+10y^2$ with hand-written GD and plot the trajectory. Then redo with PyTorch autograd + AdamW and compare paths.
3. **"From logits to text."** Given a frozen GPT-2, implement greedy, temperature, top-k, and top-p sampling *yourself* from the logits (don't use `.generate`). This single exercise cements probability + softmax + PyTorch tensors.

## 2D — Interview questions for Part 2

- "What's broadcasting and when does it bite you?"
- "Derive the gradient of `y = Wx` w.r.t. `W`."
- "What is cross-entropy loss and why is it the right objective for next-token prediction?"
- "Explain entropy, cross-entropy, and KL divergence and where each shows up in LLM training."
- "Why AdamW over SGD for LLMs? What does weight decay do?"
- "What does softmax temperature control, mathematically?"
- "Why do we vectorize instead of looping?"

**Next:** [Part 3 — Machine Learning](./part-03-machine-learning.md), where we derive backprop and gradient descent and implement them from scratch.
