# Part 9 — Scaling Laws

> Scaling laws are why frontier AI is a *capital* game and why progress has been predictable. They tell you, before you spend a dollar, roughly what loss you'll get from a given amount of compute, and how to split that compute between "bigger model" and "more data." Understanding them turns training from guesswork into engineering.

```mermaid
flowchart LR
    C[Compute budget C] --> OPT[Compute-optimal split]
    OPT --> N[Model size N]
    OPT --> D[Data tokens D]
    N --> L[Predicted loss L]
    D --> L
```

---

## 9.1 The core empirical fact (intuition)

Train many models of different sizes on different amounts of data and plot test loss. You find a stunningly clean relationship: **loss falls as a power law** in model size, dataset size, and compute, straight lines on a log-log plot, over *many orders of magnitude.* This predictability is the foundation of frontier planning: labs fit scaling curves on small runs and extrapolate to decide the configuration of a $100M run before launching it.

Three quantities:
- $N$ = number of (non-embedding) parameters.
- $D$ = number of training tokens.
- $C$ = compute (FLOPs). The key approximation: **$C \approx 6ND$** (6 FLOPs per parameter per token — 2 forward, 4 backward).

---

## 9.2 The mathematics

**Kaplan et al. (OpenAI, 2020)** found loss as a power law in each factor (when not bottlenecked by the others):

$$ L(N) \approx \left(\frac{N_c}{N}\right)^{\alpha_N}, \quad L(D) \approx \left(\frac{D_c}{D}\right)^{\alpha_D} $$

with small exponents (~0.07–0.095). Power laws mean **diminishing returns**: each 10× in scale gives a fixed *additive* drop in loss, not a constant factor — but it never stops helping (within the studied range).

**Chinchilla (Hoffmann et al., DeepMind, 2022)** refined this with a unified form:

$$ \boxed{L(N, D) = E + \frac{A}{N^{\alpha}} + \frac{B}{D^{\beta}}} $$

- $E$ = irreducible loss (entropy of natural language — you can't go below it).
- $A/N^\alpha$ = error from finite model size.
- $B/D^\beta$ = error from finite data.
- Fitted: $\alpha \approx 0.34$, $\beta \approx 0.28$, with $A,B,E$ constants.

The crucial move: **minimize $L$ subject to the compute constraint $C = 6ND$.** Using Lagrange multipliers on the constraint, the optimum has $N$ and $D$ scaling as roughly *equal powers of compute*:

$$ N_{opt} \propto C^{0.5}, \qquad D_{opt} \propto C^{0.5} $$

i.e., **when you get 4× more compute, make the model ~2× bigger AND train on ~2× more data** — scale both together, in lockstep.

---

## 9.3 The Chinchilla result that changed everything

Kaplan's earlier work suggested putting most extra compute into *model size*, leading to "big but undertrained" models (GPT-3: 175B params, only ~300B tokens). Chinchilla showed this was **wrong**: those models were badly undertrained for their size.

The Chinchilla rule of thumb: **train on ~20 tokens per parameter** for compute-optimality.

| Model | Params | Tokens | Tokens/param | Verdict |
|---|---|---|---|---|
| GPT-3 (2020) | 175B | 300B | ~1.7 | badly undertrained |
| Chinchilla (2022) | 70B | 1.4T | 20 | compute-optimal — and **beat** GPT-3 |
| Llama 1 65B | 65B | 1.4T | ~22 | near-optimal |
| Llama 3 8B | 8B | 15T | ~1875 | *deliberately* "over-trained" |

Chinchilla (70B) outperformed GPT-3 (175B) using the *same compute*, just allocated correctly. This reset the entire field: smaller, better-trained models won.

```mermaid
flowchart LR
    subgraph Kaplan["Kaplan-era thinking"]
        K[Big model<br/>175B / 300B tokens<br/>undertrained]
    end
    subgraph Chinchilla["Chinchilla correction"]
        CH[Right-sized model<br/>70B / 1.4T tokens<br/>~20 tok/param]
    end
    K -->|same compute, better loss| CH
```

---

## 9.4 The twist: inference-optimal vs compute-optimal

Chinchilla optimizes **training** compute. But you train once and serve *billions* of times. A smaller model is cheaper to run forever. So labs now deliberately train **past** the Chinchilla optimum — "over-training" smaller models on far more tokens (Llama 3 8B on 15T tokens = ~1875 tokens/param!) because the *total lifetime cost* (train + serve) favors a small, heavily-trained model.

The decision rule:
- **One-off research / max capability per training $:** follow Chinchilla (~20 tok/param).
- **Production model served at scale:** over-train a smaller model (hundreds–thousands of tok/param) to cut inference cost — even though it "wastes" training compute.

This is why every modern open model is trained on vastly more than 20 tok/param.

---

## 9.5 Worked examples (do these by hand)

**Example 1 — budget a compute-optimal model.** You have $C = 10^{21}$ FLOPs. Compute-optimal allocation (Chinchilla, ~20 tok/param) and $C=6ND$:

Set $D = 20N$. Then $C = 6N(20N) = 120N^2 \Rightarrow N = \sqrt{C/120} = \sqrt{10^{21}/120} \approx 2.9\times10^{9}$. So ~2.9B params, $D = 20N \approx 58$B tokens. Sanity: $6ND = 6(2.9e9)(5.8e10) \approx 10^{21}$. ✓

**Example 2 — how long on your GPUs?** Training that 2.9B model: $10^{21}$ FLOPs. On 8× A100 (peak ~312 TFLOP/s each) at 40% MFU: effective $= 8 \times 312\text{e}12 \times 0.4 = 10^{15}$ FLOP/s. Time $= 10^{21}/10^{15} = 10^{6}$ s ≈ **11.6 days**. (Now you see why frontier runs need thousands of GPUs.)

**Example 3 — predict GPT-4-scale cost.** Frontier models reportedly use ~$10^{25}$–$10^{26}$ FLOPs. At $10^{25}$ on 25k H100s (~990 TFLOP/s, 40% MFU): effective ~$10^{19}$ FLOP/s → $10^{6}$ s ≈ 11 days, costing tens of millions of dollars in GPU-time alone. The scaling laws make this *predictable* before launch.

```python
def compute_optimal(C, tok_per_param=20):
    N = (C / (6 * tok_per_param)) ** 0.5
    D = tok_per_param * N
    return N, D
N, D = compute_optimal(1e21)
print(f"{N/1e9:.1f}B params, {D/1e9:.0f}B tokens")   # ~2.9B params, 58B tokens

def train_days(C, n_gpus, peak_flops, mfu=0.4):
    return C / (n_gpus * peak_flops * mfu) / 86400
print(train_days(1e21, 8, 312e12))                    # ~11.6 days
```

---

## 9.6 Beyond loss: emergence and what scaling buys

- **Smooth loss, "sudden" capabilities.** Test loss scales smoothly, but specific *abilities* (multi-step arithmetic, in-context learning, instruction following) can appear to "switch on" past a scale threshold — **emergent abilities**. (There's debate about how much of this is an artifact of discontinuous metrics vs genuine phase transitions — read Wei et al. 2022 and the "Are Emergent Abilities a Mirage?" rebuttal.)
- **Scaling laws guide ablations cheaply.** Test a data-mix or architecture change on small models; if it improves the scaling curve, it'll likely help at scale. This is how labs iterate without always paying for huge runs.
- **Scaling laws exist for everything:** data quality, RL, MoE (active vs total params), and **test-time compute** (Part 17) — the newest frontier, where more *inference* compute (longer reasoning) trades off against more *training* compute.

---

## 9.7 Industry usage

- Every frontier lab fits internal scaling laws and uses them to choose $N$, $D$, batch size, and LR before committing to a run.
- Open models (Llama 3, DeepSeek, Qwen) publish their token counts — read them as scaling-law case studies.
- The shift from "scale params" (Kaplan/GPT-3) to "scale tokens too" (Chinchilla) to "over-train for cheap inference" (Llama 3) is the single most important strategic arc in LLM training — know it cold.
- **Data wall:** high-quality human text is finite (~tens of trillions of tokens). As models approach it, the field turns to multiple epochs, synthetic data, and other modalities (Part 17). Scaling-law extrapolation under data constraints (Muennighoff et al.) is now hot.

## 9.8 Common mistakes / misconceptions

- "Bigger is always better." Only for fixed data; under a *compute budget*, balance $N$ and $D$.
- Treating GPT-3's 175B as the gold standard — it was undertrained.
- Ignoring inference cost when choosing model size.
- Over-extrapolating power laws beyond the fitted range (they may bend; $E$ floor exists).
- Confusing training-compute-optimal with deployment-optimal.
- Assuming emergent abilities mean "scale solves everything" — post-training (Part 10) and reasoning (Part 11) are also essential.

## 9.9 Research papers

- Kaplan et al. (2020), *Scaling Laws for Neural Language Models* — the original.
- Hoffmann et al. (2022), *Training Compute-Optimal Large Language Models* (Chinchilla) — the must-read.
- Wei et al. (2022), *Emergent Abilities of Large Language Models*; Schaeffer et al. (2023), *Are Emergent Abilities a Mirage?* (read both).
- Muennighoff et al. (2023), *Scaling Data-Constrained Language Models*.
- Hernandez et al. (2021), *Scaling Laws for Transfer*.
- DeepSeek/Llama 3 technical reports (applied scaling decisions).

## 9.10 Exercises

1. Derive $N_{opt} \propto C^{1/2}$ from $L(N,D)=E+A/N^\alpha+B/D^\beta$ with $C=6ND$ and $\alpha=\beta$ (Lagrange multipliers).
2. For $C=10^{23}$ FLOPs, compute the Chinchilla-optimal $N$ and $D$. How long on 64 H100s at 45% MFU?
3. Plot $L(N,D)$ as a heatmap over $N,D$ for plausible constants; overlay the compute-optimal frontier.
4. Llama 3 8B used 15T tokens. How many tokens/param? How far past Chinchilla-optimal, and why did Meta do it?
5. Reproduce a *mini* scaling law: train 4 model sizes on a fixed dataset, fit $L(N)=E+A/N^\alpha$, and read off $\alpha$.

## 9.11 Mini projects

1. **Your own scaling law.** Train 5–6 small models (1M–50M params) for a fixed token budget on your Part 8 data; fit Chinchilla's form; verify the compute-optimal frontier on your GPU. One of the most satisfying experiments in the curriculum.
2. **Compute planner.** Build a calculator that, given a GPU type, count, budget ($), and MFU, outputs the compute-optimal model size, token count, training time, and dollar cost.

## 9.12 Interview questions

- "State the Chinchilla scaling law and explain each term."
- "Given a compute budget, how do you split it between model size and data?"
- "Why did Chinchilla-70B beat GPT-3-175B?"
- "Why do production models train far past the Chinchilla optimum?"
- "Derive the $C \approx 6ND$ FLOPs estimate."
- "What are emergent abilities and what's the controversy?"
- "What is the 'data wall' and how might the field get past it?"

**Next:** [Part 10 — Alignment](./part-10-alignment.md). A pretrained model is raw capability; alignment turns it into a helpful, honest, harmless assistant.
