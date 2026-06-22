# Part 3 — Machine Learning Fundamentals

> Before neural networks, learn what "learning from data" *means*. Every LLM is, underneath, a supervised learning system trained by gradient descent with backpropagation. This part derives those three ideas from scratch — with math *and* runnable code — so the deep-learning parts feel like assembly, not magic.

---

## 3.1 What is machine learning? (Intuition)

Classical programming: you write rules, data goes in, answers come out. Machine learning: you provide **data + answers**, and the algorithm *learns the rules* (a function $f_\theta$ with parameters $\theta$) that maps inputs to outputs.

```mermaid
flowchart LR
    subgraph Classical
        R[Rules] --> P1[Program]
        D1[Data] --> P1 --> A1[Answers]
    end
    subgraph ML
        D2[Data] --> T[Training]
        A2[Answers/labels] --> T --> M[Model fθ]
        New[New data] --> M --> Pred[Predictions]
    end
```

Formally: find parameters $\theta$ that minimize a **loss** $L(\theta)$ measuring how wrong $f_\theta$ is on the data. That's the whole field in one sentence. An LLM is this with $f_\theta$ = a Transformer and the "answer" = the next token.

---

## 3.2 The three kinds of learning

| Type | You have | Goal | LLM relevance |
|---|---|---|---|
| **Supervised** | inputs **and** labels | predict labels | Pretraining is *self*-supervised supervised learning: the label is the next token, free from the text itself |
| **Unsupervised** | inputs only | find structure | clustering, embeddings, the original "learn representations" idea |
| **Reinforcement** | states, actions, rewards | maximize reward | RLHF/RLAIF (Part 10), reasoning RL (Part 11) |

**Key reframing:** LLM pretraining is **self-supervised** — a special case of supervised learning where labels come *for free* from the data itself (predict token $t$ from tokens $1..t-1$). This is why the entire internet is usable as training data without human labeling. Self-supervision is the trick that made LLMs possible.

---

## 3.3 The supervised learning loop

Every supervised model — linear regression, a CNN, GPT — trains with the same loop:

```mermaid
flowchart LR
    A[Forward pass<br/>compute prediction] --> B[Compute loss<br/>vs target]
    B --> C[Backward pass<br/>compute gradients]
    C --> D[Update params<br/>optimizer step]
    D --> A
```

Memorize this. Parts 6, 8, 10 are all elaborations of these four boxes.

---

## 3.4 Loss functions (how we measure "wrong")

The loss turns "the model's prediction" + "the truth" into a single number to minimize.

**Mean Squared Error (regression):**
$$ L_{MSE} = \frac{1}{n}\sum_{i=1}^n (y_i - \hat{y}_i)^2 $$
Penalizes large errors quadratically. Used when outputs are continuous.

**Cross-Entropy (classification — and LLMs):**
$$ L_{CE} = -\sum_{c=1}^{C} y_c \log \hat{y}_c $$
where $y$ is the one-hot true label and $\hat{y}=\text{softmax}(\text{logits})$. For a single correct class $k$ this simplifies to $L = -\log \hat{y}_k$ — "negative log-probability of the right answer." **This is the LLM loss**, applied at every token position over a vocabulary of size $C$.

```python
import torch, torch.nn.functional as F
# regression
yhat, y = torch.tensor([2.5, 0.0]), torch.tensor([3.0, -0.5])
print(F.mse_loss(yhat, y))
# classification / LLM
logits = torch.tensor([[2.0, 0.5, 0.1]])   # over 3 classes/tokens
target = torch.tensor([0])
print(F.cross_entropy(logits, target))     # -log(softmax(logits)[0])
```

**Why cross-entropy and not accuracy?** Accuracy is non-differentiable (a step function) — no usable gradient. Cross-entropy is smooth and rewards *confidence in the right answer*, giving rich gradients everywhere.

---

## 3.5 Gradient descent (derived)

We want $\theta^* = \arg\min_\theta L(\theta)$. We can't solve analytically for a big model, so we descend iteratively. The gradient $\nabla_\theta L$ points uphill; step the opposite way:

$$ \theta \leftarrow \theta - \eta \, \nabla_\theta L(\theta) $$

$\eta$ = learning rate (step size). Too big → overshoot/diverge; too small → glacial. **Stochastic** GD estimates the gradient on a *mini-batch* instead of the whole dataset — noisier but vastly cheaper, and the noise even helps generalization.

**Worked derivation — linear regression.** Model $\hat{y} = wx + b$, loss $L = \frac{1}{n}\sum (y_i - (wx_i+b))^2$. Using the chain rule:

$$ \frac{\partial L}{\partial w} = \frac{-2}{n}\sum_i x_i\,(y_i - \hat{y}_i), \qquad \frac{\partial L}{\partial b} = \frac{-2}{n}\sum_i (y_i - \hat{y}_i) $$

From scratch, no autograd:

```python
import numpy as np
X = np.array([1.,2.,3.,4.]); Y = 2*X + 1 + np.random.randn(4)*0.1
w, b, lr = 0.0, 0.0, 0.01
for step in range(1000):
    yhat = w*X + b
    err = Y - yhat
    dw = -2*np.mean(X*err)
    db = -2*np.mean(err)
    w -= lr*dw; b -= lr*db
print(w, b)   # ~2, ~1 — it recovered the line
```

You just *trained a model* with no framework. Every fancier model is this with more parameters and a harder loss surface.

---

## 3.6 Backpropagation (the heart of it — fully derived)

Backprop = the chain rule applied to a computation graph, computing all gradients in one backward sweep. Consider a tiny 2-layer net:

$$ z_1 = W_1 x,\quad a_1 = \sigma(z_1),\quad z_2 = W_2 a_1,\quad \hat{y} = \text{softmax}(z_2),\quad L = \text{CE}(\hat{y}, y) $$

We want $\frac{\partial L}{\partial W_1}$ and $\frac{\partial L}{\partial W_2}$. Backprop computes them right-to-left, reusing intermediate results:

```mermaid
flowchart LR
    X[x] --> Z1["z1=W1·x"] --> A1["a1=σ(z1)"] --> Z2["z2=W2·a1"] --> Yh[ŷ=softmax] --> L[Loss]
    L -.dL/dz2.-> Z2
    Z2 -.dL/dW2.-> W2g[grad W2]
    Z2 -.dL/da1.-> A1
    A1 -.dL/dz1.-> Z1
    Z1 -.dL/dW1.-> W1g[grad W1]
```

**The beautiful simplification:** for softmax + cross-entropy together, the gradient of the loss w.r.t. the logits is just $\hat{y} - y$ (prediction minus truth). Then propagate backward:

$$ \delta_2 = \hat{y} - y,\quad \frac{\partial L}{\partial W_2} = \delta_2 a_1^\top $$
$$ \delta_1 = (W_2^\top \delta_2)\odot \sigma'(z_1),\quad \frac{\partial L}{\partial W_1} = \delta_1 x^\top $$

Each layer: receive the gradient flowing in from the right, use it to compute (a) the gradient w.r.t. its own weights and (b) the gradient to pass further left. That local rule, chained, is all of backprop — and it's why frameworks can autograd *any* architecture.

**Backprop from scratch (no autograd):**

```python
import numpy as np

def softmax(z):
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z); return e / e.sum(axis=1, keepdims=True)

# data: 4 samples, 3 features, 2 classes
np.random.seed(0)
X = np.random.randn(4, 3); y_idx = np.array([0,1,0,1])
Y = np.eye(2)[y_idx]
W1 = np.random.randn(3, 5)*0.1; W2 = np.random.randn(5, 2)*0.1
lr = 0.1
for step in range(2000):
    # forward
    z1 = X @ W1; a1 = np.maximum(0, z1)         # ReLU
    z2 = a1 @ W2; yhat = softmax(z2)
    loss = -np.mean(np.sum(Y*np.log(yhat+1e-9), axis=1))
    # backward
    d2 = (yhat - Y) / len(X)                     # dL/dz2  (softmax+CE shortcut)
    dW2 = a1.T @ d2
    d1 = (d2 @ W2.T) * (z1 > 0)                   # ReLU'(z1)
    dW1 = X.T @ d1
    # update
    W2 -= lr*dW2; W1 -= lr*dW1
print("final loss", loss)
```

When you run this and watch the loss drop, you've implemented the exact algorithm that trains GPT — just with 17 parameters instead of a trillion. **Everything else is scale and architecture.**

**Verify with autograd** (and appreciate what frameworks give you):

```python
import torch
Xt = torch.tensor(X, requires_grad=False)
W1t = torch.tensor(W1, requires_grad=True)
W2t = torch.tensor(W2, requires_grad=True)
a1 = torch.relu(Xt @ W1t)
loss = torch.nn.functional.cross_entropy(a1 @ W2t, torch.tensor(y_idx))
loss.backward()                 # autograd does ALL the calculus above for you
print(W1t.grad.shape, W2t.grad.shape)
```

---

## 3.7 Activations & nonlinearity (why we need them)

Without a nonlinearity between layers, stacking $W_2(W_1 x) = (W_2 W_1)x$ collapses to a *single* linear layer — no matter how deep. Nonlinearities give networks the power to approximate arbitrary functions (universal approximation).

| Activation | Formula | Notes |
|---|---|---|
| Sigmoid | $1/(1+e^{-x})$ | saturates, vanishing gradients; mostly historical |
| Tanh | $\tanh(x)$ | zero-centered; used in old RNNs |
| **ReLU** | $\max(0,x)$ | cheap, no saturation for x>0; default for years |
| **GELU** | $x\,\Phi(x)$ | smooth ReLU; standard in Transformers (GPT/BERT) |
| **SwiGLU** | gated, $\text{Swish}(xW)\odot(xV)$ | modern LLM feed-forward (Llama, PaLM) |

You'll implement GELU/SwiGLU in Parts 5–6.

---

## 3.8 Generalization: overfitting, regularization, the bias–variance tradeoff

A model that memorizes training data but fails on new data has **overfit**. The core tension:

- **High bias / underfitting:** model too simple, high train *and* test error.
- **High variance / overfitting:** model too complex, low train error but high test error.

```mermaid
flowchart LR
    U[Underfit<br/>high bias] -->|add capacity| G[Good fit]
    G -->|too much capacity / too little data| O[Overfit<br/>high variance]
```

**Defenses:** more/better data; **weight decay** (L2); **dropout** (randomly zero activations during training); **early stopping** (stop when val loss rises); data augmentation. In LLM pretraining, overfitting is *rarely* the problem (data ≫ params, often single-epoch) — but it's central in fine-tuning (Part 10), where small datasets overfit fast.

```python
# the discipline that prevents self-deception:
# train on train set, tune on val set, report ONCE on test set.
```

---

## 3.9 Industry usage

- The training loop in §3.3 is *literally* the inner loop of every LLM pretraining run (Part 8) — just distributed across thousands of GPUs.
- Cross-entropy is the pretraining loss; perplexity (its exp) is the headline metric.
- The softmax+CE gradient shortcut ($\hat y - y$) is why LM training is numerically clean and efficient.
- AdamW (not vanilla SGD) is the optimizer for essentially all LLMs (Part 2A.6).
- Single-epoch / few-epoch training over enormous data is standard at the frontier; overfitting concerns return in fine-tuning.

## 3.10 Common mistakes

- Forgetting to zero gradients (`opt.zero_grad()`) → gradients accumulate across steps and training explodes.
- Learning rate too high (diverge) or too low (no progress) — the #1 cause of "it won't train."
- Evaluating on training data and believing the numbers.
- Numerical instability in softmax/log — always subtract the max before `exp`, add epsilon before `log` (frameworks handle this if you use `cross_entropy` on logits directly — so do that, never softmax-then-log yourself).
- Data leakage between train and test.

## 3.11 Research papers / reading

- *Deep Learning* (Goodfellow, Bengio, Courville) — chapters 4–8 are the canonical treatment of everything here.
- Rumelhart, Hinton & Williams (1986), *Learning representations by back-propagating errors* — the backprop paper.
- Andrej Karpathy's **micrograd** + *"Neural Networks: Zero to Hero"* — build autograd from scratch (do this; it's the single best way to *feel* backprop).
- ISLR (free) for the statistical-learning framing.

## 3.12 Exercises

1. Derive $\partial L/\partial b$ for logistic regression with cross-entropy.
2. Show that two stacked linear layers with no activation equal one linear layer.
3. Extend the §3.6 from-scratch net to 3 layers; confirm it still learns.
4. Prove the softmax+CE gradient is $\hat{y}-y$ (chain rule through softmax). 
5. Implement L2 weight decay in the NumPy net and observe its effect on the weights' magnitude.

## 3.13 Mini projects

1. **micrograd clone.** Build a tiny reverse-mode autograd engine (scalar `Value` class with `+`, `*`, `tanh`, `.backward()`), then train a 2-layer MLP on a toy dataset with *your own* engine. This demystifies PyTorch permanently.
2. **MNIST from scratch.** Train a 2-layer MLP on MNIST using only NumPy (forward, backprop, SGD). Target >95% test accuracy. Then reproduce in 15 lines of PyTorch and compare.

## 3.14 Interview questions

- "Walk me through one training step end to end."
- "Why cross-entropy instead of accuracy as a loss?"
- "Explain backprop as the chain rule on a computation graph."
- "What's the bias–variance tradeoff? How do you detect and fix overfitting?"
- "Why do we need nonlinear activations?"
- "Batch vs mini-batch vs stochastic gradient descent — tradeoffs?"
- "Derive the gradient of softmax + cross-entropy."

**Next:** [Part 4 — Deep Learning](./part-04-deep-learning.md): from the perceptron to LSTMs, and why Transformers dethroned them all.
