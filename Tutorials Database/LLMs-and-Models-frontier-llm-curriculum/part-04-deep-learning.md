# Part 4 — Deep Learning: From Perceptrons to LSTMs (and Why Transformers Won)

> This part is the evolutionary history of neural networks. Each architecture solved a real problem and hit a real wall; the next one was a response to that wall. Understanding *why* RNNs/LSTMs existed and *why they failed* is the best possible motivation for the Transformer in Part 5 — it's not arbitrary, it's the answer to specific, concrete limitations.

```mermaid
flowchart LR
    P[Perceptron<br/>1958] --> M[MLP<br/>1986 backprop]
    M --> C[CNN<br/>1989/2012]
    M --> R[RNN<br/>1990s]
    R --> L[LSTM/GRU<br/>1997]
    L --> A[Seq2Seq + Attention<br/>2014/15]
    A --> T[Transformer<br/>2017]
    style T fill:#2563eb,color:#fff
```

---

## 4.1 The Perceptron — the atom

**Why it existed.** Rosenblatt (1958) wanted a machine that learns to classify. The perceptron is a single neuron: weighted sum of inputs, then a threshold.

$$ y = \text{step}\!\left(\sum_i w_i x_i + b\right) $$

**Intuition:** it draws a single straight line (hyperplane) to separate two classes. Learn the weights by nudging them when wrong.

**The wall.** Minsky & Papert (1969) showed a single perceptron *cannot* learn XOR — a non-linearly-separable function. No straight line separates XOR's classes. This killed funding ("AI winter") until people realized: **stack** perceptrons with nonlinearities.

```python
import torch, torch.nn as nn
perceptron = nn.Linear(2, 1)   # 2 inputs -> 1 output; add a step/sigmoid for decision
```

## 4.2 The Multi-Layer Perceptron (MLP) — depth + nonlinearity

**Why it existed.** Stack linear layers with nonlinear activations between them → can represent *any* continuous function (universal approximation theorem). The 1986 popularization of **backpropagation** (Part 3.6) made training them practical.

$$ h_1 = \sigma(W_1 x + b_1),\quad h_2 = \sigma(W_2 h_1 + b_2),\quad y = W_3 h_2 + b_3 $$

```python
mlp = nn.Sequential(
    nn.Linear(784, 256), nn.ReLU(),
    nn.Linear(256, 128), nn.ReLU(),
    nn.Linear(128, 10),
)   # this solves MNIST; it's the workhorse "feed-forward" block inside Transformers too
```

**Crucial:** the MLP never went away. Every Transformer block contains an MLP (the "feed-forward network"). You're not leaving it behind — you're learning the component that does ~2/3 of a Transformer's parameters and computation.

**The wall.** MLPs treat inputs as a flat, fixed-size vector with no structure. For an image, that means ignoring that nearby pixels are related and that a cat is a cat wherever it appears (translation). For a sentence, it means a fixed length and no notion of word order or sharing. We need architectures with **inductive biases** matching the data.

## 4.3 Convolutional Neural Networks (CNNs) — spatial structure

**Why it existed.** Images have local structure (edges → textures → parts → objects) and translation invariance. CNNs (LeCun, 1989; exploded with AlexNet, 2012) bake this in via:

- **Convolution:** slide a small learnable filter across the image; same weights everywhere (**weight sharing** → far fewer params, translation invariance).
- **Pooling:** downsample, building hierarchy and invariance.
- **Hierarchy:** early layers learn edges, deeper layers learn objects.

```mermaid
flowchart LR
    IMG[Image] --> C1[Conv: edges] --> P1[Pool] --> C2[Conv: textures/parts] --> P2[Pool] --> FC[MLP head] --> CLS[Class]
```

```python
cnn = nn.Sequential(
    nn.Conv2d(1, 16, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
    nn.Conv2d(16, 32, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
    nn.Flatten(), nn.Linear(32*7*7, 10),
)
```

**Relevance to LLMs.** CNNs are the foundation of the **vision** side of multimodal models (Part 14) — and the **Vision Transformer (ViT)** is essentially "what if we treat image patches like tokens and use attention instead of convolution." The conv idea (local + weight sharing) also informs efficient long-context tricks. You don't need CNN mastery to build LLMs, but you need literacy for multimodal work.

**The wall (for sequences).** CNNs have a fixed receptive field — capturing long-range dependencies needs many layers. And they're built for grids, not naturally for variable-length sequential dependencies like language. Enter recurrence.

## 4.4 Recurrent Neural Networks (RNNs) — sequences and memory

**Why it existed.** Language is a *sequence* of variable length where order matters and earlier words inform later ones. RNNs process tokens one at a time, maintaining a **hidden state** $h_t$ that carries information forward — a "memory."

$$ h_t = \tanh(W_{hh} h_{t-1} + W_{xh} x_t + b),\qquad y_t = W_{hy} h_t $$

```mermaid
flowchart LR
    X1[x1] --> H1[h1] --> H2[h2] --> H3[h3] --> H4[h4]
    X2[x2] --> H2
    X3[x3] --> H3
    X4[x4] --> H4
    H1 --> Y1[y1]
    H2 --> Y2[y2]
    H3 --> Y3[y3]
    H4 --> Y4[y4]
```

The same weights are reused at every timestep (weight sharing across time). This was the first architecture that could, in principle, model language as a sequence — and the basis of early neural machine translation and text generation.

**The walls (two big ones):**

1. **Vanishing/exploding gradients.** Backpropagating through many timesteps multiplies many Jacobians; gradients shrink toward zero (vanish) or blow up (explode). In practice plain RNNs **forget** information from more than ~10–20 steps back. They cannot learn long-range dependencies ("The *cat*, which ate the fish that... , *was* full").
2. **Inherently sequential.** $h_t$ depends on $h_{t-1}$, so you *cannot parallelize* over the time dimension during training. On modern GPUs (which are massively parallel), this is a catastrophic efficiency limit.

```python
rnn = nn.RNN(input_size=64, hidden_size=128, batch_first=True)
# out, h = rnn(x)  # x: (batch, seq, 64) processed step by step internally
```

## 4.5 LSTMs and GRUs — gated memory

**Why it existed.** To fix vanishing gradients, Hochreiter & Schmidhuber (1997) added a **cell state** $C_t$ — an information highway with additive updates — plus **gates** (forget, input, output) that learn what to keep, add, and emit.

$$
\begin{aligned}
f_t &= \sigma(W_f[h_{t-1},x_t]+b_f) &&\text{forget gate}\\
i_t &= \sigma(W_i[h_{t-1},x_t]+b_i) &&\text{input gate}\\
\tilde C_t &= \tanh(W_C[h_{t-1},x_t]+b_C) &&\text{candidate}\\
C_t &= f_t \odot C_{t-1} + i_t \odot \tilde C_t &&\text{cell update (additive!)}\\
o_t &= \sigma(W_o[h_{t-1},x_t]+b_o) &&\text{output gate}\\
h_t &= o_t \odot \tanh(C_t)
\end{aligned}
$$

The additive cell-state update means gradients can flow across hundreds of steps without vanishing. LSTMs powered the best translation, speech, and text models of ~2014–2017. **GRU** is a simpler 2-gate variant.

```python
lstm = nn.LSTM(input_size=256, hidden_size=512, num_layers=2, batch_first=True)
```

**Seq2seq + the birth of attention.** For translation, the encoder LSTM compressed the *entire* source sentence into one fixed vector, which the decoder LSTM expanded — a brutal bottleneck for long sentences. Bahdanau et al. (2014) added **attention**: let the decoder *look back* at all encoder states and weight them by relevance at each step. This was the seed of everything in Part 5.

**The walls that remained:**
1. Still **sequential** → still can't parallelize over time → slow to train, hard to scale.
2. Even LSTMs struggle past a few hundred tokens; the path between distant tokens is still long.
3. Gates are complex and the long-range signal, while better, is still indirect.

## 4.6 Why Transformers replaced them all

The Transformer (2017) asked: *what if we drop recurrence entirely and let every token directly attend to every other token in one parallel operation?*

| Property | RNN/LSTM | Transformer |
|---|---|---|
| Path length between two tokens | $O(n)$ (must pass through every step) | $O(1)$ (direct attention) |
| Parallelizable over sequence? | **No** (sequential) | **Yes** (all positions at once) |
| Long-range dependencies | weak/indirect | strong/direct |
| Scales with GPU/compute | poorly | extremely well |
| Inductive bias on order | built-in (recurrence) | added via positional encoding |

```mermaid
flowchart TB
    subgraph RNN["RNN: information must travel step by step"]
        a1[t1] --> a2[t2] --> a3[t3] --> a4[t4] --> a5[t5]
    end
    subgraph TF["Transformer: every token attends to every token directly"]
        b1[t1] <--> b2[t2]
        b1 <--> b3[t3]
        b1 <--> b4[t4]
        b1 <--> b5[t5]
        b2 <--> b4
        b3 <--> b5
    end
```

The two decisive wins: **(1) constant path length** — any token can directly influence any other in a single layer, so long-range dependencies are easy; **(2) full parallelism** — training computes all positions simultaneously, perfectly matching GPU hardware, which is what made it possible to scale to billions of parameters and trillions of tokens. The "bitter lesson" (Part 1.4) did the rest: a parallelizable, scalable architecture + massive compute beats clever-but-sequential designs.

Attention wasn't new (it came from seq2seq). The Transformer's insight was *attention is all you need* — throw away recurrence and convolution, keep only attention + MLPs, and you get something that scales.

---

## 4.7 Industry usage

- **CNNs** still dominate some vision tasks and live inside multimodal encoders; ViT (attention on patches) is overtaking them at scale.
- **RNNs/LSTMs** are largely retired for NLP but persist in some low-latency/streaming/edge settings and time-series.
- **Interesting twist:** efficient sub-quadratic sequence models (**Mamba/state-space models**, modern linear-attention RNNs like RWKV) are an active research direction *reviving recurrence* to beat the Transformer's $O(n^2)$ attention cost for very long contexts (Part 17). So the story isn't fully over — but Transformers are the overwhelming default.

## 4.8 Common mistakes / misconceptions

- Thinking the MLP is obsolete — it's *inside* every Transformer block.
- Believing attention was invented by the Transformer paper (it was 2014, in seq2seq).
- Assuming "deeper is always better" — without residual connections (Part 5) and normalization, very deep nets don't train.
- Underestimating the parallelism argument — it's not a minor efficiency note; it's *the* reason Transformers scaled and RNNs didn't.

## 4.9 Research papers

- Rosenblatt (1958) perceptron; Minsky & Papert (1969) *Perceptrons* (the XOR critique).
- LeCun et al. (1998) *Gradient-Based Learning Applied to Document Recognition* (LeNet/CNNs); Krizhevsky et al. (2012) *AlexNet*.
- Hochreiter & Schmidhuber (1997) *Long Short-Term Memory*.
- Sutskever, Vinyals, Le (2014) *Sequence to Sequence Learning*; Bahdanau et al. (2014) *Neural MT by Jointly Learning to Align and Translate* (attention is born).
- Vaswani et al. (2017) *Attention Is All You Need* (Part 5).
- Gu & Dao (2023) *Mamba* (the recurrence revival, for context in Part 17).

## 4.10 Exercises

1. Show by hand/truth-table why a single perceptron can't do XOR, and how a 2-layer MLP can.
2. Train an MLP on MNIST (PyTorch, ~20 lines). Then a small CNN. Compare accuracy and parameter counts.
3. Implement a vanilla RNN cell from scratch and train it to add two binary numbers fed bit by bit — watch it struggle as the numbers get longer.
4. Diagram why an RNN can't be parallelized over time but a Transformer can.

## 4.11 Mini projects

1. **Character RNN vs Transformer.** Train a small LSTM to generate text (e.g., on Shakespeare). Note the training speed and sample quality. You'll rebuild the *same task* with a Transformer in Part 6 — the side-by-side is one of the most instructive experiences in the curriculum.
2. **CNN feature visualization.** Train a small CNN on CIFAR-10 and visualize the first-layer filters (edge detectors emerge). Builds intuition for hierarchical features you'll meet again in ViT/CLIP (Part 14).

## 4.12 Interview questions

- "Why can't a single perceptron solve XOR, and what fixes it?"
- "What inductive biases do CNNs encode, and via what mechanisms?"
- "Explain vanishing gradients in RNNs and how LSTMs mitigate them."
- "Give two concrete reasons Transformers replaced RNNs."
- "Where does attention originally come from?"
- "Why does the MLP still appear inside a Transformer?"

**Next:** [Part 5 — Transformers](./part-05-transformers.md). We derive attention from scratch, build multi-head attention, compare positional encodings, and assemble the full architecture.
