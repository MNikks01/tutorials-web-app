# Part 11 — Reasoning Models

> The 2024–2025 leap. A standard LLM tries to produce the answer in one forward pass. Reasoning models *spend more computation at inference time* — generating long internal chains of thought, exploring alternatives, checking their work — to solve problems that one-shot prediction can't. This part covers the techniques, from the simple prompt trick (CoT) to the RL training (RLVR) that created o1/R1/Claude's extended thinking.

```mermaid
flowchart LR
    CoT[Chain of Thought] --> SC[Self-Consistency]
    CoT --> REF[Reflection/Self-Critique]
    SC --> ToT[Tree of Thoughts]
    REF --> ToT
    ToT --> SEARCH[Search-Augmented]
    SEARCH --> TOOL[Tool Use]
    TOOL --> AG[Agentic Reasoning]
    AG --> RL[RL-trained reasoning<br/>o1 / R1 / extended thinking]
    style RL fill:#2563eb,color:#fff
```

---

## 11.1 The core idea: test-time compute

Hard problems need multiple steps. Forcing a model to answer "2347 × 891 = ?" or a competition math problem in a single token-prediction is like asking a human to answer instantly with no scratch paper. **Reasoning = letting the model use scratch paper (tokens) and, increasingly, training it to use that scratch paper well.** The deep insight (Part 17): you can trade *training* compute for *inference* compute — a smaller model that thinks longer can beat a bigger model that answers instantly.

---

## 11.2 Chain of Thought (CoT)

**Intuition.** Prompt the model to "think step by step" before answering. Generating intermediate reasoning tokens lets later tokens condition on the worked-out steps, dramatically improving multi-step tasks (math, logic, code).

**Why it works mechanistically.** Each token is a fixed amount of compute. By emitting reasoning tokens, the model effectively *unrolls more computation* and stores intermediate results in the context, which subsequent steps attend to. It converts a problem requiring depth-$k$ reasoning into $k$ shallow, sequential steps.

```python
# Zero-shot CoT — a single magic phrase (Kojima et al. 2022)
prompt = """Q: A juggler has 16 balls. Half are golf balls, half of those are blue.
How many blue golf balls? 
A: Let's think step by step."""
# Model: "16 balls, half golf = 8 golf balls, half of those blue = 4. Answer: 4."
```

**Few-shot CoT** (Wei et al., 2022): include exemplars *with* reasoning in the prompt. **Variants:** least-to-most (decompose then solve), self-ask, plan-and-solve.

---

## 11.3 Self-Consistency

CoT samples one reasoning path; it might be wrong. **Self-consistency** (Wang et al., 2022): sample *many* diverse CoT paths (temperature > 0) and take the **majority-vote** answer. Correct reasoning tends to converge on the same answer via different routes; errors are scattered. Big accuracy boost on math/reasoning — at the cost of $k$× inference compute.

```python
from collections import Counter
def self_consistency(model, prompt, k=20):
    answers = [extract_answer(model.generate(prompt, temperature=0.8)) for _ in range(k)]
    return Counter(answers).most_common(1)[0][0]   # majority vote
```

This is the simplest example of "spend more inference compute for accuracy" — the seed of test-time scaling.

---

## 11.4 Reflection / Self-Critique

Let the model **review and revise** its own output. Generate an answer → critique it ("are there errors? is this complete?") → produce an improved answer. **Reflexion** (Shinn et al., 2023) adds verbal self-feedback across attempts, optionally using external signals (e.g., test results). This is the inference-time cousin of the Constitutional AI self-critique loop (Part 10).

```mermaid
flowchart LR
    A[Generate answer] --> B[Self-critique:<br/>find errors]
    B --> C{Good enough?}
    C -->|no| D[Revise] --> B
    C -->|yes| E[Final answer]
```

Caveat: a model can't reliably critique what it fundamentally doesn't know — self-reflection helps most when verification is easier than generation (code with tests, math you can check), and can even hurt if the critique introduces errors. Grounding the critique in an **external verifier** is what makes it reliable.

---

## 11.5 Tree of Thoughts (ToT)

CoT is a single linear path. **ToT** (Yao et al., 2023) explores a **tree** of reasoning steps: at each step, generate multiple candidate "thoughts," *evaluate* each (the model scores promise), and search (BFS/DFS/beam) — backtracking from dead ends. Turns reasoning into deliberate search over a thought-space. Powerful for puzzles (Game of 24, crosswords) but expensive (many model calls).

```mermaid
flowchart TB
    R[Problem] --> T1[Thought A]
    R --> T2[Thought B]
    R --> T3[Thought C]
    T1 --> T1a[A1]
    T1 --> T1b[A2 ✗ prune]
    T2 --> T2a[B1 ✗ prune]
    T3 --> T3a[C1 → solution ✓]
```

**Graph of Thoughts** generalizes further to arbitrary graphs. These are *inference-time search* algorithms wrapped around a frozen model.

---

## 11.6 Search-Augmented Reasoning

Combine LLM intuition with explicit **search** (the AlphaGo recipe applied to reasoning): use the model as a policy (propose next steps) and/or value function (evaluate states), and run **Monte Carlo Tree Search (MCTS)** or beam search guided by a **process reward model (PRM)** that scores *each step* rather than only the final answer. This is widely believed to be part of how frontier reasoning models are trained/served. A **verifier/PRM** scoring partial reasoning lets you search effectively and provides the reward signal for RL (next section).

```mermaid
flowchart LR
    POL[LLM policy:<br/>propose steps] --> MCTS[MCTS / beam search]
    PRM[Process reward model:<br/>score each step] --> MCTS
    MCTS --> BEST[Best reasoning trajectory]
```

---

## 11.7 Tool Use

Reasoning isn't only internal — let the model **call tools** (calculator, code interpreter, web search, retrieval, APIs) and condition on the results. This offloads what LLMs are bad at (exact arithmetic, fresh facts, precise execution) to systems that are good at it. **Toolformer** (Schick et al., 2023) showed models can learn *when* to call tools; **ReAct** (Yao et al., 2022) interleaves **Reason**ing traces and **Act**ions (tool calls) in a loop. (Full agent engineering is Part 13.)

```
Thought: I need today's exchange rate.
Action: web_search("USD to EUR today")
Observation: 1 USD = 0.92 EUR
Thought: Now compute 500 * 0.92.
Action: python("500 * 0.92")
Observation: 460.0
Answer: 500 USD ≈ 460 EUR.
```

Tool use is *the* reliability multiplier: a calculator-using model doesn't need to "know" arithmetic; a code-running model can verify its own solutions.

---

## 11.8 Agentic Reasoning

Chain reasoning + tools + memory into **multi-step autonomous problem solving**: plan → act → observe → reflect → re-plan, over many turns, until a goal is met. The model maintains state, decomposes goals into subtasks, recovers from failures, and decides when it's done. This is the basis of coding agents, research agents, and computer-use agents. (Architecture and frameworks: Part 13.)

```mermaid
flowchart TB
    G[Goal] --> P[Plan / decompose]
    P --> A[Act: tool call]
    A --> O[Observe result]
    O --> R[Reflect: progress? error?]
    R -->|not done| P
    R -->|done| DONE[Deliver]
```

---

## 11.9 How modern *trained* reasoning models work (o1 / R1 / extended thinking)

The 2024–2025 breakthrough wasn't a prompt — it was **training the model to reason via RL with verifiable rewards (RLVR)**. The recipe (made fully public by **DeepSeek-R1**):

1. Take a strong base/instruct model.
2. Pose problems with **automatically checkable answers** (math with known solutions, code with unit tests).
3. Let the model generate long chains of thought and an answer; the **reward is simply whether the answer is correct** (plus light format rewards). No human preference labels, no learned reward model needed for the core signal — the *verifier* is the reward.
4. Optimize with **GRPO** (Group Relative Policy Optimization — a PPO variant that drops the value model and normalizes rewards within a group of sampled answers).

The astonishing empirical result (DeepSeek-R1-Zero): with *only* this RL signal, the model **spontaneously learns** to produce long reasoning, backtrack ("wait, let me reconsider"), verify intermediate steps, and allocate more thinking to harder problems — an "aha moment" emerging from pure reward optimization. Reasoning length grows on its own as training proceeds.

```mermaid
flowchart LR
    BASE[Base model] --> GEN["Generate k long CoTs per problem"]
    GEN --> VER["Verifier: is final answer correct?<br/>(math/code — automatic)"]
    VER --> GRPO["GRPO: reward correct trajectories<br/>(normalized within group)"]
    GRPO --> BASE
    BASE --> EMERGE["Emergent: long CoT,<br/>self-correction, longer thinking on hard Qs"]
```

**Test-time scaling.** These models expose a "thinking budget" — let them generate more reasoning tokens and accuracy rises predictably (a *new* scaling axis, Part 17). "Extended thinking" / "reasoning effort" controls trade accuracy for latency/cost.

**Distillation.** R1's reasoning can be **distilled**: generate reasoning traces from the big RL model, SFT a small model on them — small models inherit much of the reasoning ability cheaply. This is reproducible on modest hardware and a great project.

**Why verifiable rewards matter.** RLVR sidesteps reward hacking (Part 10) because the reward is *ground truth*, not a learnable proxy. The frontier challenge is extending it beyond domains with cheap verifiers (math/code) to open-ended reasoning — an active research area (LLM-as-verifier, process rewards, self-consistency as reward).

---

## 11.10 Industry, mistakes, papers, exercises

**Industry usage.** Frontier reasoning models (o-series, R1, Gemini "thinking," Claude extended thinking) combine RLVR-trained long CoT with tool use and (likely) search. They dominate math/coding/science benchmarks. Cost/latency is higher (you pay for thinking tokens), so products expose a knob to spend thinking only when needed.

**Common mistakes.**
- Assuming CoT always helps — it can hurt on simple tasks and adds cost; route adaptively.
- Trusting self-reflection without an external verifier — models are overconfident.
- Building ToT/MCTS where simple self-consistency suffices (huge cost difference).
- Forgetting that reasoning tokens are *expensive* — budget them.
- Treating reasoning RL as magic — it needs domains with reliable verifiers and a capable base model.
- Letting the reasoning trace leak into user-facing output when it shouldn't.

**Research papers.**
- Wei et al. (2022), *Chain-of-Thought Prompting*; Kojima et al. (2022), *Zero-shot CoT*.
- Wang et al. (2022), *Self-Consistency*.
- Yao et al. (2023), *Tree of Thoughts*; Besta et al. (2023), *Graph of Thoughts*.
- Shinn et al. (2023), *Reflexion*; Madaan et al. (2023), *Self-Refine*.
- Yao et al. (2022), *ReAct*; Schick et al. (2023), *Toolformer*.
- Lightman et al. (2023), *Let's Verify Step by Step* (process reward models).
- **DeepSeek-R1** (2025) — RLVR + GRPO, the must-read; OpenAI o1 system card; *STaR* (Zelikman et al., 2022, self-taught reasoner).

**Exercises.**
1. Measure CoT vs no-CoT accuracy on GSM8K for a small instruct model.
2. Implement self-consistency (k=1,5,20); plot accuracy vs k vs cost.
3. Implement a ReAct loop with a calculator + search tool on a multi-hop QA set.
4. Build a tiny ToT for Game-of-24; compare against plain CoT.
5. Distill reasoning: generate R1-style traces for math problems, SFT a 1B model on them, measure the gain.

**Mini projects.**
1. **Reasoning harness.** Build a framework that runs CoT / self-consistency / reflection / ToT on the same problem set and reports accuracy vs inference-compute — your own "test-time scaling" curve.
2. **Mini-RLVR.** On a small model + math dataset with checkable answers, implement GRPO (TRL supports it) and watch reasoning length and accuracy grow. The most cutting-edge thing you can build solo.
3. **Verifier-guided search.** Train a small process reward model and use it to guide beam search over reasoning steps.

**Interview questions.**
- "Why does chain-of-thought improve reasoning, mechanistically?"
- "What is test-time compute and how does it trade against training compute?"
- "Explain self-consistency and when it helps."
- "How are reasoning models like o1/R1 actually trained?" (RLVR + GRPO, verifiable rewards.)
- "Why are verifiable rewards attractive vs a learned reward model?"
- "When does self-reflection fail, and what makes it reliable?"
- "Compare ToT and self-consistency in cost and capability."

**Next:** [Part 12 — Memory Systems](./part-12-memory.md). Giving models knowledge and recall beyond their weights and context window.
