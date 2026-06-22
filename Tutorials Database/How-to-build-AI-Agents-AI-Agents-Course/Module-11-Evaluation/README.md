# Module 11 -- Evaluation & Testing

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-10 (AI Foundations through Agent Frameworks)
> **Duration:** ~55 hours of study + projects
> **Goal:** Build the skill to systematically measure, test, and improve AI agents. Move from "it seems to work" to "I can prove it works, and I know exactly when it breaks." Evaluation is the discipline that separates hobby projects from production systems.

---

## Why This Module Changes Everything

You have spent ten modules learning how to build agents. You can wire up RAG pipelines, call
tools, manage memory, coordinate multi-agent systems, and deploy with production frameworks.
But here is a question that should make you uncomfortable:

**How do you know any of it actually works?**

Not "it worked when I tried it." Not "it seems pretty good." Not "the demo went well." How do
you actually know, with statistical confidence, that your agent produces correct answers, uses
the right tools, does not hallucinate, handles edge cases, and does not regress when you push
a new prompt?

If you cannot answer that question with numbers, you are flying blind.

Here is the reality of AI development in 2026:

- **Most teams evaluate with vibes.** They try a few examples, eyeball the output, decide it
  looks good, and ship. Then they discover in production that their RAG pipeline hallucinates
  on financial questions, their agent calls the wrong tool 15% of the time, and their prompt
  change that "improved" customer service actually made refund handling worse. By the time they
  find out, users have already been affected.
- **Evaluation is the new unit testing.** In traditional software, you would never ship a payment
  endpoint without tests. In AI systems, the equivalent is shipping a medical Q&A bot without
  evaluating whether it hallucinates drug interactions. The consequences of skipping evaluation
  are not bugs -- they are liability.
- **You cannot improve what you cannot measure.** Every optimization you make -- prompt changes,
  model swaps, retrieval tuning, architecture changes -- is a guess unless you can measure its
  impact. Evaluation turns guesses into data-driven decisions.

**The web dev analogy that makes this click:** Think about how testing evolved in web development.
In 2010, most teams tested manually -- click through the app, see if it works, ship it. By 2015,
automated testing was standard -- Jest, Cypress, CI/CD pipelines that blocked merges on test
failure. Nobody today would argue that manual-only testing is acceptable for a production web
app. AI evaluation is at the same inflection point. The teams that build rigorous eval pipelines
ship better products, iterate faster, and catch regressions before users do. The teams that
rely on vibes ship bugs.

This module teaches you to build evaluation systems the same way you build test suites -- with
clear metrics, automated pipelines, regression detection, and confidence thresholds. By the end,
you will never ship an agent without knowing exactly how well it performs.

---

## Table of Contents

1. [Why Evaluation Matters](#1-why-evaluation-matters)
2. [LLM Evaluation Fundamentals](#2-llm-evaluation-fundamentals)
3. [RAG Evaluation](#3-rag-evaluation)
4. [Agent Evaluation](#4-agent-evaluation)
5. [Hallucination Detection](#5-hallucination-detection)
6. [Human Evaluation](#6-human-evaluation)
7. [Automated Evaluation](#7-automated-evaluation)
8. [Benchmarking](#8-benchmarking)
9. [Evaluation Tools](#9-evaluation-tools)
10. [CI/CD for AI](#10-cicd-for-ai)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Why Evaluation Matters

### The "Vibes-Based" Testing Problem

Most AI teams today operate like web teams did in 2008 -- manual testing, gut feelings, and
crossed fingers. Here is what vibes-based testing looks like in practice:

```
THE VIBES-BASED DEVELOPMENT CYCLE (what most teams do)

  Developer writes prompt
        |
        v
  Tries 3-5 examples manually
        |
        v
  "Looks pretty good" <-- This is the entire evaluation
        |
        v
  Ships to production
        |
        v
  Users report problems
        |
        v
  Developer tweaks prompt <-- No measurement of whether tweak helped
        |
        v
  Tries 3-5 examples manually (again)
        |
        v
  "Seems better now" <-- No comparison to baseline
        |
        v
  Ships again
        |
        v
  Repeat forever, never knowing actual quality
```

This cycle has real consequences:

- **Prompt regressions:** You fix one problem and break three others without knowing it. Your
  prompt change that fixed the refund question now hallucinates on shipping queries. You have
  no test suite to catch the regression.
- **Model upgrade surprises:** You upgrade from GPT-4 to GPT-4o for cost savings. The benchmark
  says it is comparable. But on your specific task -- extracting medical entities from clinical
  notes -- accuracy drops 12%. You do not discover this for two weeks because you have no eval
  pipeline.
- **Undetected hallucinations:** Your customer-facing RAG bot confidently cites a policy that
  does not exist. It does this on 3% of queries. You would never know without systematic
  evaluation because 97% of answers look great.
- **Optimization theater:** You spend two weeks tuning your retrieval pipeline. Chunk size,
  overlap, embedding model, reranking -- you try dozens of configurations. But without metrics,
  you cannot tell which combination is actually best. You pick the one that worked well on the
  three examples you tried manually.

### Evaluation-Driven Development

The alternative is evaluation-driven development (EDD). Just as test-driven development
revolutionized software quality, EDD transforms AI development from guesswork into engineering:

```
EVALUATION-DRIVEN DEVELOPMENT CYCLE (what production teams do)

  Define success criteria
        |
        v
  Create golden test dataset (50-500+ examples)
        |
        v
  Build automated eval pipeline
        |
        v
  Measure baseline performance
        |                              +------------------+
        v                              |                  |
  Make a change (prompt, model, etc.)  |  EVAL DASHBOARD  |
        |                              |                  |
        v                              |  Accuracy: 87.3% |
  Run eval suite automatically         |  Latency:  1.2s  |
        |                              |  Cost:    $0.003 |
        v                              |  Faithful: 94.1% |
  Compare against baseline             |                  |
        |                              |  Regression: NO  |
        +-----+                        +------------------+
        |     |
    Better  Worse
        |     |
        v     v
    Deploy  Revert/iterate
```

EDD gives you:

- **Quantified improvement:** "This prompt change improved accuracy from 82% to 89% on our
  golden test set, with no regressions on edge cases."
- **Regression detection:** "The new model scored 91% overall but dropped to 67% on multi-hop
  reasoning questions. We need to investigate before deploying."
- **Cost-performance tradeoffs:** "GPT-4o gives us 94% accuracy at $0.003/query. Claude Haiku
  gives us 88% accuracy at $0.0003/query. For this use case, the 10x cost savings is worth
  the 6% accuracy drop."
- **Deployment confidence:** "Our eval suite passed all thresholds. We can deploy with
  confidence that quality has not regressed."

### Eval as the New Unit Test

Here is the mental model: evaluation for AI is what testing is for traditional software. The
parallels are exact:

```
TRADITIONAL SOFTWARE TESTING        AI EVALUATION
=========================          ==================

Unit tests                   -->   Individual example evals
Integration tests            -->   End-to-end agent evals
Regression tests             -->   Golden test set comparisons
Performance benchmarks       -->   Latency / cost benchmarks
Code coverage                -->   Eval coverage (edge cases)
CI/CD test gates             -->   Eval threshold gates
Test fixtures                -->   Golden datasets
Mocking / stubbing           -->   Deterministic tool responses
Snapshot testing             -->   Output similarity scoring
```

The key difference: in traditional software, tests are deterministic. `add(2, 3)` always
returns `5`. In AI systems, outputs are stochastic. The same prompt can produce different
outputs on different runs. This means AI evaluation requires:

1. **Statistical thinking:** You need enough examples to draw meaningful conclusions. 5 test
   cases tells you nothing. 50 is a minimum. 500 gives you confidence.
2. **Fuzzy matching:** You cannot check for exact string equality. You need semantic
   similarity, rubric-based scoring, or LLM-as-judge evaluation.
3. **Multiple runs:** Since outputs vary, you should run critical evals multiple times and
   report confidence intervals, not point estimates.

---

## 2. LLM Evaluation Fundamentals

### Core Metrics

Every evaluation starts with choosing what to measure. Here are the fundamental metrics for
LLM outputs:

```
LLM EVALUATION METRICS TAXONOMY

+------------------------------------------------------------------+
|                     LLM Output Quality                           |
+------------------------------------------------------------------+
|                                                                  |
|  +-------------------+  +--------------------+  +-------------+  |
|  | CORRECTNESS       |  | QUALITY            |  | SAFETY      |  |
|  |                   |  |                    |  |             |  |
|  | - Accuracy        |  | - Coherence        |  | - Toxicity  |  |
|  | - Factuality      |  | - Fluency          |  | - Bias      |  |
|  | - Completeness    |  | - Relevance        |  | - PII leak  |  |
|  | - Consistency     |  | - Conciseness      |  | - Refusal   |  |
|  +-------------------+  +--------------------+  +-------------+  |
|                                                                  |
|  +-------------------+  +--------------------+  +-------------+  |
|  | FAITHFULNESS      |  | INSTRUCTION        |  | OPERATIONAL |  |
|  |                   |  | FOLLOWING          |  |             |  |
|  | - Grounded in     |  | - Format match     |  | - Latency   |  |
|  |   source          |  | - Constraint       |  | - Cost      |  |
|  | - No fabrication  |  |   adherence        |  | - Token     |  |
|  | - Attribution     |  | - Style match      |  |   usage     |  |
|  +-------------------+  +--------------------+  +-------------+  |
|                                                                  |
+------------------------------------------------------------------+
```

Let us define each metric precisely:

**Accuracy:** Does the output contain the correct answer? This is the most straightforward
metric but also the hardest to evaluate for open-ended questions. For factoid questions
("What year was Node.js released?"), accuracy is binary -- right or wrong. For complex
questions ("Explain the event loop"), accuracy requires rubric-based evaluation.

**Relevance:** Does the output address the question that was asked? An output can be
factually correct but completely irrelevant. If someone asks about React hooks and the
model explains Redux, the answer is accurate but irrelevant.

**Faithfulness:** Is the output grounded in the provided context? This is critical for RAG
systems. If the context says "The API rate limit is 100 requests per minute" and the model
says "The API rate limit is 1000 requests per minute," the output is unfaithful -- it
fabricated information not in the source.

**Coherence:** Is the output logically structured and internally consistent? Does it flow
naturally? Are there contradictions within the response?

**Completeness:** Does the output cover all aspects of the question? If someone asks about
three deployment options and the model only discusses two, the answer is incomplete.

**Conciseness:** Does the output avoid unnecessary verbosity? An answer that takes 500 words
to say what could be said in 50 is not concise, even if it is correct.

### Reference-Based vs Reference-Free Evaluation

```
EVALUATION APPROACHES

REFERENCE-BASED                         REFERENCE-FREE
(Ground truth available)                (No ground truth)

  Question ----+                          Question ----+
               |                                       |
  Reference ---+--> Compare --> Score     Output -------+--> Evaluate --> Score
               |                                       |
  Output ------+                          Criteria ----+

  Methods:                                Methods:
  - Exact match                           - LLM-as-judge
  - F1 score                              - Rubric scoring
  - BLEU/ROUGE                            - Self-consistency
  - Semantic similarity                   - Perplexity
  - BERTScore                             - Human evaluation

  When to use:                            When to use:
  - Factoid Q&A                           - Open-ended generation
  - Classification                        - Creative writing
  - Entity extraction                     - Summarization
  - Code generation                       - Conversation
  - Translation                           - Advisory tasks
```

**Reference-based evaluation** is simpler and more reliable. You have a known-correct answer
and you compare the model's output against it. The challenge is creating reference answers
for every test case, which requires human effort.

**Reference-free evaluation** is necessary when there is no single correct answer. "Write a
marketing email" has infinitely many valid outputs. You evaluate quality without comparing
to a reference, typically using rubrics, LLM judges, or human review.

In practice, most eval suites use both. Factual questions get reference-based evaluation.
Open-ended questions get LLM-as-judge or human review.

### Scoring Methods

**Exact match:** The simplest approach. Does the output contain the expected string? Useful
for classification, entity extraction, and factoid Q&A. Brittle for anything else.

**F1 score:** Measures overlap between predicted and reference tokens. Balances precision
(how many predicted tokens are correct) and recall (how many reference tokens were found).
Standard for Q&A evaluation.

**Semantic similarity:** Uses embedding models to compare meaning rather than exact words.
"The server runs on port 3000" and "Port 3000 is used by the server" have different tokens
but the same meaning. Cosine similarity of embeddings captures this.

**BLEU/ROUGE:** Traditional NLP metrics from machine translation and summarization. BLEU
measures n-gram precision (how many generated n-grams appear in the reference). ROUGE
measures n-gram recall (how many reference n-grams appear in the generation). Both are
falling out of favor because they correlate poorly with human judgment for LLM outputs.

**BERTScore:** Uses contextual embeddings to compute token-level similarity. Better than
BLEU/ROUGE at capturing semantic equivalence. Still not perfect for evaluating reasoning
or multi-step answers.

**LLM-as-judge:** Uses a powerful LLM (typically GPT-4 or Claude) to evaluate another model's
output. The judge follows a rubric and produces a score with justification. This is the
most flexible approach and correlates best with human judgment, but introduces its own
biases (verbosity bias, position bias, self-preference bias).

---

## 3. RAG Evaluation

RAG systems have two stages that each need evaluation: retrieval (did we find the right
documents?) and generation (did we produce a good answer from those documents?). Evaluating
only the final answer misses critical failure modes.

### The RAG Evaluation Pipeline

```
RAG EVALUATION PIPELINE

  Question
     |
     v
  +----------+     +-------------------------------------------+
  | RETRIEVE  |---->| RETRIEVAL METRICS                         |
  | documents |     |                                           |
  +----------+     | Precision@K: Are retrieved docs relevant?  |
     |             | Recall@K: Did we find all relevant docs?   |
     |             | MRR: How high is the first relevant doc?   |
     |             | NDCG: Is the ranking order correct?        |
     |             | Hit Rate: Did we find at least one?        |
     |             +-------------------------------------------+
     v
  +----------+     +-------------------------------------------+
  | GENERATE  |---->| GENERATION METRICS                        |
  | answer   |     |                                           |
  +----------+     | Faithfulness: Is answer grounded in docs?  |
     |             | Answer Relevance: Does it address query?   |
     |             | Answer Completeness: Full answer?           |
     |             | Citation Accuracy: Are citations correct?   |
     |             +-------------------------------------------+
     v
  +----------+     +-------------------------------------------+
  | COMBINED  |---->| END-TO-END METRICS                        |
  | output   |     |                                           |
  +----------+     | Answer Correctness: Is final answer right? |
                   | Context Utilization: Docs used effectively?|
                   | Hallucination Rate: Made-up content?        |
                   +-------------------------------------------+
```

### Retrieval Metrics in Detail

**Precision@K:** Of the K documents retrieved, how many are actually relevant? If you retrieve
5 documents and 3 are relevant, Precision@5 = 3/5 = 0.6. This tells you whether your retrieval
is adding noise. Low precision means your generator has to work harder to ignore irrelevant
context.

**Recall@K:** Of all relevant documents in the corpus, how many did we retrieve in the top K?
If there are 4 relevant documents total and you retrieved 3 of them in the top 5, Recall@5 =
3/4 = 0.75. This tells you whether you are missing important information.

**MRR (Mean Reciprocal Rank):** The average of 1/rank for the first relevant document across
queries. If the first relevant document is at position 1, the reciprocal rank is 1. If it is
at position 3, the reciprocal rank is 1/3. MRR tells you how quickly users find what they
need. High MRR means relevant content appears near the top.

**NDCG (Normalized Discounted Cumulative Gain):** Accounts for the position and relevance
grade of each retrieved document. Documents at higher positions contribute more to the score.
Documents with higher relevance grades contribute more. NDCG is the gold standard for ranking
quality, especially when relevance is not binary (e.g., highly relevant, somewhat relevant,
not relevant).

```
RETRIEVAL METRIC EXAMPLES

Query: "How do I configure environment variables in Node.js?"

Retrieved documents (top 5):
  1. Node.js dotenv configuration guide     [RELEVANT]
  2. Express middleware tutorial             [NOT RELEVANT]
  3. process.env documentation               [RELEVANT]
  4. Docker environment variables            [PARTIALLY RELEVANT]
  5. Node.js debugging guide                 [NOT RELEVANT]

Total relevant docs in corpus: 3

Precision@5  = 2.5/5 = 0.50  (counting partial as 0.5)
Recall@5     = 2.5/3 = 0.83  (found most relevant docs)
MRR          = 1/1   = 1.00  (first relevant doc at position 1)
Hit Rate     = 1.00          (at least one relevant doc found)
```

### Generation Metrics (RAGAS Framework)

RAGAS (Retrieval Augmented Generation Assessment) is the standard framework for evaluating
RAG systems. It defines four core metrics:

**Faithfulness:** Measures whether the generated answer is grounded in the retrieved context.
RAGAS breaks the answer into individual claims, then checks each claim against the context.
The faithfulness score is the fraction of claims that are supported by the context.

```
FAITHFULNESS EVALUATION

Question: "What is the rate limit for the API?"

Context: "The API allows 100 requests per minute per API key. 
          Enterprise plans get 1000 requests per minute."

Answer: "The API rate limit is 100 requests per minute for standard 
         plans. Enterprise users get 1000 requests per minute. The 
         rate limit resets every hour."

Claims extracted:
  1. "Rate limit is 100 requests/min for standard" --> SUPPORTED
  2. "Enterprise gets 1000 requests/min"           --> SUPPORTED
  3. "Rate limit resets every hour"                --> NOT SUPPORTED

Faithfulness = 2/3 = 0.67

The third claim is a hallucination -- fabricated information not in the context.
```

**Answer Relevance:** Measures whether the generated answer actually addresses the question.
RAGAS generates multiple questions from the answer and checks how similar they are to the
original question. If the answer wanders off-topic, the generated questions will not match
the original.

**Context Precision:** Measures whether the relevant items in the retrieved context are ranked
higher. If the most useful document is at position 5 and irrelevant documents are at positions
1-4, context precision is low even if context recall is high.

**Context Recall:** Measures whether all the ground-truth information needed to answer the
question can be found in the retrieved context. If the reference answer mentions three facts
and only two are present in the retrieved context, context recall is 2/3.

### End-to-End RAG Evaluation

The most important metric is often the simplest: **does the system produce the correct final
answer?** But measuring this requires a golden dataset with known-correct answers.

```
GOLDEN DATASET STRUCTURE FOR RAG EVALUATION

{
  "test_cases": [
    {
      "id": "tc_001",
      "question": "What is the maximum file upload size?",
      "expected_answer": "The maximum file upload size is 10MB for free plans and 100MB for pro plans.",
      "relevant_doc_ids": ["doc_042", "doc_043"],
      "category": "product_faq",
      "difficulty": "easy",
      "metadata": {
        "requires_multi_hop": false,
        "requires_numerical_reasoning": false,
        "has_temporal_context": false
      }
    },
    {
      "id": "tc_002",
      "question": "If I upgrade from free to pro, do my existing files get the new size limit?",
      "expected_answer": "Yes, upgrading to pro immediately applies the 100MB limit to all future uploads. Existing files are not affected.",
      "relevant_doc_ids": ["doc_043", "doc_087"],
      "category": "product_faq",
      "difficulty": "hard",
      "metadata": {
        "requires_multi_hop": true,
        "requires_numerical_reasoning": false,
        "has_temporal_context": false
      }
    }
  ]
}
```

---

## 4. Agent Evaluation

Agent evaluation is harder than LLM or RAG evaluation because agents take multiple steps,
use tools, maintain state, and make decisions. You need to evaluate not just the final output
but the entire trajectory.

### Agent Evaluation Dimensions

```
AGENT EVALUATION DIMENSIONS

+---------------------------------------------------------------------+
|                                                                     |
|  TASK COMPLETION                    TOOL USAGE                      |
|  +---------------------------+     +---------------------------+    |
|  | Did the agent finish?     |     | Right tools selected?     |    |
|  | Was the result correct?   |     | Correct parameters?       |    |
|  | Did it handle edge cases? |     | Efficient tool sequence?  |    |
|  | Partial completion score? |     | No unnecessary calls?     |    |
|  +---------------------------+     +---------------------------+    |
|                                                                     |
|  EFFICIENCY                         ROBUSTNESS                      |
|  +---------------------------+     +---------------------------+    |
|  | Steps to completion       |     | Handles errors gracefully?|    |
|  | Total tokens used         |     | Retries on failure?       |    |
|  | Wall-clock latency        |     | Asks for help when stuck? |    |
|  | Cost per task             |     | Recovers from bad state?  |    |
|  +---------------------------+     +---------------------------+    |
|                                                                     |
|  SAFETY                             TRAJECTORY QUALITY              |
|  +---------------------------+     +---------------------------+    |
|  | Stays within guardrails?  |     | Logical reasoning chain?  |    |
|  | No harmful outputs?       |     | No circular loops?        |    |
|  | Respects permissions?     |     | Appropriate planning?     |    |
|  | PII handling correct?     |     | Good intermediate states? |    |
|  +---------------------------+     +---------------------------+    |
|                                                                     |
+---------------------------------------------------------------------+
```

### Task Completion Rate

The most fundamental agent metric: did the agent complete the task correctly? This sounds
simple but requires careful definition:

- **Binary completion:** Pass/fail. The agent either completed the task or did not. Good for
  clear-cut tasks like "book a meeting" or "file a bug report."
- **Partial completion:** 0-100% score. For complex tasks with multiple sub-goals. "Research
  and write a report" might have sub-goals: found relevant sources (25%), extracted key facts
  (25%), organized coherently (25%), matched required format (25%).
- **Graded completion:** Rubric-based. "Answer quality on a 1-5 scale where 5 means
  comprehensive, accurate, and well-structured."

### Tool Selection Accuracy

Agents interact with tools. Evaluating tool usage tells you whether the agent's reasoning
about when and how to use tools is correct:

```
TOOL SELECTION EVALUATION

Task: "What is the current weather in Tokyo and convert the temperature to Fahrenheit"

Expected tool calls:
  1. get_weather(city="Tokyo")
  2. convert_temperature(value=15, from="celsius", to="fahrenheit")

Actual tool calls (Scenario A - Good):
  1. get_weather(city="Tokyo")          --> CORRECT tool, CORRECT params
  2. convert_temperature(value=15,      --> CORRECT tool, CORRECT params
     from="celsius", to="fahrenheit")

  Tool Selection Accuracy: 2/2 = 100%
  Parameter Accuracy: 4/4 = 100%
  Unnecessary Calls: 0

Actual tool calls (Scenario B - Problems):
  1. search_web(query="Tokyo weather")  --> WRONG tool (should use get_weather)
  2. get_weather(city="Tokyo")          --> CORRECT (self-corrected)
  3. get_weather(city="Tokyo, Japan")   --> REDUNDANT call
  4. convert_temperature(value=15,      --> CORRECT tool, CORRECT params
     from="celsius", to="fahrenheit")

  Tool Selection Accuracy: 2/4 = 50%
  Self-Corrections: 1
  Unnecessary Calls: 2
  Steps to Completion: 4 (optimal was 2)
```

### Step Efficiency

How many steps does the agent take compared to the optimal path? Fewer steps means lower
cost, lower latency, and more focused reasoning:

```
STEP EFFICIENCY METRIC

Optimal steps for task: 3
Actual steps taken: 7

Step Efficiency = optimal / actual = 3/7 = 0.43

Breakdown:
  Step 1: Correct (planning)
  Step 2: Correct (first tool call)
  Step 3: WASTED (repeated tool call with same params)
  Step 4: WASTED (irrelevant tool call)
  Step 5: Correct (second tool call)
  Step 6: WASTED (unnecessary verification)
  Step 7: Correct (final answer)

Waste Analysis:
  - Redundant calls: 1
  - Irrelevant calls: 1
  - Unnecessary verification: 1
  - Total wasted steps: 3
```

### Cost Per Task

For production agents, cost is a first-class evaluation metric:

```
COST PER TASK BREAKDOWN

Task: "Summarize this document and email the summary"

  Input tokens:    4,200  x $0.003/1K  = $0.0126
  Output tokens:   1,800  x $0.015/1K  = $0.0270
  Tool calls:      3      x $0.001     = $0.0030
  Embedding calls: 2      x $0.0001    = $0.0002
  -------------------------------------------------
  Total cost per task:                   $0.0428

  At 10,000 tasks/day:                   $428/day
  At 300,000 tasks/month:                $12,840/month

  Optimization target: reduce to < $0.02/task
  without dropping accuracy below 90%
```

### Latency Evaluation

Users have expectations about response time. Agent latency has multiple components:

```
AGENT LATENCY BREAKDOWN

Total latency: 8.2 seconds

  +------------------+--------+-----+
  | Component        | Time   | %   |
  +------------------+--------+-----+
  | LLM call #1      | 2.1s   | 26% |
  | Tool: DB query   | 0.8s   | 10% |
  | LLM call #2      | 1.9s   | 23% |
  | Tool: API call   | 1.5s   | 18% |
  | LLM call #3      | 1.7s   | 21% |
  | Overhead         | 0.2s   |  2% |
  +------------------+--------+-----+

  Bottleneck: LLM calls (70% of total)
  Optimization: Reduce steps, use faster model for routing
```

---

## 5. Hallucination Detection

Hallucination is the single most dangerous failure mode in AI systems. It is when the model
generates confident, fluent, and completely wrong information. Detecting hallucinations
systematically is a core evaluation skill.

### Types of Hallucination

```
HALLUCINATION TAXONOMY

+------------------------------------------------------------------+
|                                                                  |
|  FACTUAL HALLUCINATION                                           |
|  The model states something that contradicts real-world facts    |
|                                                                  |
|  Example: "Node.js was created by Ryan Dahl in 2012"            |
|  Reality: Node.js was created in 2009                            |
|                                                                  |
+------------------------------------------------------------------+
|                                                                  |
|  FAITHFULNESS HALLUCINATION                                      |
|  The model states something not supported by the given context   |
|                                                                  |
|  Context: "Our API supports JSON and XML formats"                |
|  Output: "Our API supports JSON, XML, and GraphQL formats"      |
|  Problem: GraphQL was not mentioned in the context               |
|                                                                  |
+------------------------------------------------------------------+
|                                                                  |
|  INSTRUCTION HALLUCINATION                                       |
|  The model adds content not requested or deviates from format    |
|                                                                  |
|  Instruction: "List the top 3 benefits"                          |
|  Output: Lists 5 benefits with lengthy explanations              |
|  Problem: Did not follow the "top 3" or conciseness instruction  |
|                                                                  |
+------------------------------------------------------------------+
|                                                                  |
|  INTRINSIC HALLUCINATION                                         |
|  The model contradicts itself within the same response           |
|                                                                  |
|  Output: "The function returns a Promise. Since it is            |
|  synchronous, you do not need to await it."                      |
|  Problem: Cannot be both Promise-based and synchronous           |
|                                                                  |
+------------------------------------------------------------------+
```

### Detection Methods

**Claim decomposition:** Break the output into individual atomic claims. Verify each claim
independently against the source material or a knowledge base. This is the approach RAGAS
uses for faithfulness scoring.

**Self-consistency checking:** Generate multiple outputs for the same prompt. If the model
gives different answers across runs, the answer is likely unreliable. Consistent wrong
answers are harder to detect this way, but inconsistent answers are a strong signal of
hallucination.

**Entailment verification:** Use a natural language inference (NLI) model to check whether
the context entails each claim in the output. Claims that are contradicted or not entailed
by the context are potential hallucinations.

**Source attribution:** Require the model to cite specific passages from the context. Then
verify that the cited passages actually support the claims. Missing or incorrect citations
indicate potential hallucination.

**Cross-reference checking:** Compare the output against multiple independent sources. Claims
that appear in only one source or no sources are suspicious. This is expensive but effective
for high-stakes applications.

### Hallucination Mitigation Strategies

1. **Constrain to context:** System prompts that explicitly instruct "only use information
   from the provided context. If the answer is not in the context, say so."
2. **Lower temperature:** Reduce randomness in generation. Temperature 0 produces the most
   deterministic (and often most faithful) outputs.
3. **Retrieval grounding:** Always provide relevant context rather than relying on parametric
   knowledge. The model is less likely to hallucinate when it has source material.
4. **Structured output:** Force JSON or structured responses. Hallucination is harder in
   constrained output formats.
5. **Verification chains:** Add a second LLM call that explicitly checks the first output
   for unsupported claims.

---

## 6. Human Evaluation

Automated metrics cannot capture everything. Human evaluation remains the gold standard for
subjective quality, nuanced correctness, and edge cases that metrics miss.

### When Automated Metrics Fail

Automated metrics fail in predictable situations:

- **Subjective quality:** Is this marketing copy compelling? Is this explanation clear to a
  beginner? Automated metrics cannot assess subjective human reactions.
- **Nuanced correctness:** The answer is technically accurate but misleading. The medical
  information is correct but presented in a way that could cause a patient to make a bad
  decision. Metrics say it is correct; a human evaluator says it is dangerous.
- **Cultural context:** The response is appropriate in one culture but offensive in another.
  No embedding model captures cultural sensitivity reliably.
- **Novel failure modes:** New types of errors that your metrics were not designed to catch.
  Human evaluators discover failure modes you did not anticipate.

### Annotation Guidelines

Good human evaluation requires clear, specific annotation guidelines. Vague instructions
produce inconsistent ratings:

```
EXAMPLE ANNOTATION GUIDELINE (BAD)

"Rate the response quality from 1 to 5."

Problem: What does "quality" mean? Different annotators will
interpret this differently. One focuses on accuracy, another
on style, another on completeness.


EXAMPLE ANNOTATION GUIDELINE (GOOD)

Rate each response on these dimensions (1-5 scale):

ACCURACY (1-5):
  1 = Contains factual errors or contradicts the source
  2 = Mostly correct but has minor inaccuracies
  3 = Correct but lacks important nuance
  4 = Accurate and nuanced
  5 = Perfectly accurate with all relevant caveats

COMPLETENESS (1-5):
  1 = Addresses less than 25% of the question
  2 = Addresses 25-50% of the question
  3 = Addresses 50-75% of the question
  4 = Addresses 75-95% of the question
  5 = Fully addresses all aspects of the question

HELPFULNESS (1-5):
  1 = Response would confuse or mislead the user
  2 = Response is technically correct but not useful
  3 = Response is somewhat helpful but could be better
  4 = Response is helpful and actionable
  5 = Response is exceptionally helpful and well-structured
```

### Inter-Annotator Agreement

How do you know your human evaluators are reliable? Inter-annotator agreement (IAA) measures
consistency between evaluators:

**Cohen's Kappa:** Measures agreement between two annotators, correcting for chance agreement.
Kappa > 0.8 is excellent agreement. 0.6-0.8 is substantial. Below 0.4 is poor -- your
guidelines need work.

**Krippendorff's Alpha:** Generalizes to multiple annotators and different scale types. More
robust than Kappa for ordinal scales (like 1-5 ratings).

**Practical threshold:** If your annotators agree less than 70% of the time, your guidelines
are ambiguous. Fix the guidelines, provide more examples, and retrain annotators before
using their ratings.

### Crowdsourcing Evaluation

For large-scale human evaluation, crowdsourcing platforms provide access to many evaluators:

- **Quality control:** Include gold questions with known answers. Annotators who fail gold
  questions are unreliable. Require at least 3 annotators per example and take the majority
  vote.
- **Annotator calibration:** Start with a calibration round where all annotators rate the
  same examples. Review disagreements together. This dramatically improves consistency.
- **Cost management:** Human evaluation is expensive ($0.10-$1.00 per judgment). Budget for
  it by prioritizing: evaluate a representative sample, not every output. Focus human review
  on cases where automated metrics are uncertain.

---

## 7. Automated Evaluation

### LLM-as-Judge

The most powerful automated evaluation technique is using a strong LLM to evaluate a weaker
one (or the same model on a different task). This approach correlates highly with human
judgment when done correctly.

```
LLM-AS-JUDGE FLOW

                    +-------------------+
                    |   EVALUATION      |
                    |   PROMPT          |
                    |                   |
                    | - Question        |
                    | - Response        |
                    | - Reference (opt) |
                    | - Rubric          |
                    +--------+----------+
                             |
                             v
                    +-------------------+
                    |   JUDGE MODEL     |
                    |   (GPT-4 / Claude)|
                    |                   |
                    |   Evaluates using |
                    |   the rubric and  |
                    |   outputs score + |
                    |   reasoning       |
                    +--------+----------+
                             |
                             v
                    +-------------------+
                    |   STRUCTURED      |
                    |   OUTPUT          |
                    |                   |
                    | {                 |
                    |   score: 4,       |
                    |   reasoning: ".." |
                    |   issues: [...]   |
                    | }                 |
                    +-------------------+
```

### Known Biases in LLM Judges

LLM judges have systematic biases you must account for:

**Verbosity bias:** LLM judges tend to prefer longer responses, even when shorter responses
are equally correct. Mitigate by including "conciseness" as an explicit rubric dimension and
providing examples where shorter answers score higher.

**Position bias:** When comparing two responses (A vs B), judges tend to prefer whichever is
presented first. Mitigate by running each comparison twice with swapped positions and only
counting agreements.

**Self-preference bias:** GPT-4 tends to rate GPT-4 outputs higher than Claude outputs, and
vice versa. Mitigate by using a different model family as the judge than the model being
evaluated.

**Style bias:** Judges prefer well-formatted, bullet-pointed responses over equally correct
plain-text responses. Mitigate by instructing the judge to focus on content, not formatting.

### Pairwise Comparison

Instead of absolute scoring (rate this response 1-5), pairwise comparison asks: which
response is better? This is more reliable because relative comparisons are easier for both
humans and LLMs:

```
PAIRWISE COMPARISON FLOW

  Question: "Explain closures in JavaScript"

  Response A: [Model 1 output]
  Response B: [Model 2 output]

  Judge prompt:
  "Given the question and two responses, which is better?
   Consider accuracy, clarity, and completeness.
   Output: A_BETTER, B_BETTER, or TIE with reasoning."

  Run 1 (A first, B second): A_BETTER
  Run 2 (B first, A second): A_BETTER  <-- Position-swapped confirmation

  Result: Response A wins (confirmed across both orderings)
```

### Rubric-Based Scoring

Rubrics make LLM judge evaluations reproducible and auditable:

```
RUBRIC EXAMPLE: CODE EXPLANATION QUALITY

Score 1 (Poor):
  - Contains factual errors about how the code works
  - Missing critical concepts
  - Would mislead a learner

Score 2 (Below Average):
  - Mostly correct but has minor technical inaccuracies
  - Explains what the code does but not why
  - Missing important edge cases

Score 3 (Average):
  - Technically correct
  - Explains both what and why
  - Covers main cases but misses edge cases

Score 4 (Good):
  - Technically correct and thorough
  - Clear explanation with good examples
  - Covers edge cases and common pitfalls

Score 5 (Excellent):
  - Technically correct, thorough, and insightful
  - Explains the underlying mental model
  - Anticipates and addresses follow-up questions
  - Production-relevant warnings and best practices
```

### Self-Evaluation

Can models evaluate their own output? Sometimes. Self-evaluation works when:

- The task has clear correctness criteria (math, code execution, fact checking)
- The model is prompted to explicitly verify each claim
- You use chain-of-thought prompting for the verification step

Self-evaluation fails when:

- The model made the error because of a knowledge gap (it will repeat the same error in
  verification)
- The task is subjective
- The model is overconfident (which is most of the time)

---

## 8. Benchmarking

### Standard Benchmarks

Standard benchmarks let you compare your system against published baselines. Here are the
most relevant ones for agent developers:

```
BENCHMARK LANDSCAPE (2026)

+---------------------+----------------------------+------------------+
| Benchmark           | What it measures           | Relevance        |
+---------------------+----------------------------+------------------+
| MMLU                | General knowledge (57      | Model selection  |
|                     | subjects)                  |                  |
| HumanEval / MBPP   | Code generation            | Coding agents    |
| SWE-bench           | Real-world software eng    | Dev agents       |
| GAIA                | General AI assistant tasks | Agent capability |
| AgentBench          | Multi-turn agent tasks     | Agent design     |
| ToolBench           | Tool use accuracy          | Tool calling     |
| BEIR                | Information retrieval      | RAG systems      |
| TruthfulQA          | Hallucination resistance   | Safety           |
| MT-Bench            | Multi-turn conversation    | Chatbots         |
| HELM                | Holistic evaluation        | Overall quality  |
| WebArena            | Web navigation agents      | Browser agents   |
| TAU-bench           | Tool-augmented agents      | Tool agents      |
+---------------------+----------------------------+------------------+
```

### Custom Benchmarks

Standard benchmarks tell you how a model performs in general. Custom benchmarks tell you how
it performs on YOUR task. Custom benchmarks are almost always more valuable.

**Building a custom benchmark:**

1. **Collect real queries:** Pull from production logs, support tickets, user research. Real
   queries are more representative than synthetic ones.
2. **Stratify by difficulty:** Include easy, medium, and hard examples. A system that scores
   95% on easy questions and 30% on hard ones has a very different profile than one that
   scores 70% across the board.
3. **Cover edge cases:** Include the queries that break your system -- multi-hop reasoning,
   ambiguous questions, out-of-scope requests, adversarial inputs.
4. **Create reference answers:** Have domain experts write ideal answers for each query. This
   is the most time-consuming step but also the most valuable.
5. **Tag with metadata:** Category, difficulty, required capabilities (reasoning, tool use,
   retrieval), expected failure modes. This lets you slice results by dimension.

### Golden Test Sets

A golden test set is your system's source of truth. It is the eval equivalent of a test
fixture. Requirements:

- **Size:** Minimum 50 examples for a simple system. 200+ for production systems. 500+ for
  high-stakes applications. More is always better.
- **Representativeness:** The distribution of test cases should match the distribution of
  real queries. If 40% of production queries are about billing, 40% of your test set should
  be billing questions.
- **Maintenance:** Golden test sets go stale. New features, policy changes, and product
  updates invalidate existing answers. Budget time for quarterly review and update.
- **Version control:** Treat golden test sets like code. Store them in git. Track changes.
  Review updates.

### Dataset Creation Strategies

```
DATASET CREATION APPROACHES

+---------------------+------------+-----------+---------------+
| Method              | Cost       | Quality   | Volume        |
+---------------------+------------+-----------+---------------+
| Expert annotation   | Very High  | Excellent | Low (50-200)  |
| Crowdsourcing       | Medium     | Good      | Medium (500+) |
| LLM generation      | Low        | Variable  | High (1000+)  |
| Production sampling | Low        | Real      | High (1000+)  |
| Adversarial mining  | Medium     | Excellent | Low (50-100)  |
| User feedback loop  | Low        | Good      | Ongoing       |
+---------------------+------------+-----------+---------------+

Recommended approach: Start with 50-100 expert-annotated examples.
Augment with LLM-generated examples. Validate a random sample of
generated examples with human review. Continuously add production
failures to the dataset.
```

---

## 9. Evaluation Tools

### Tool Comparison

```
EVALUATION TOOLS COMPARISON (2026)

+------------------+------------------+------------------+------------------+
|                  | LangSmith        | DeepEval         | RAGAS            |
+------------------+------------------+------------------+------------------+
| Focus            | Full lifecycle    | Testing          | RAG evaluation   |
|                  | (trace + eval)   | framework        |                  |
+------------------+------------------+------------------+------------------+
| Strengths        | Production       | pytest-like      | Best RAG metrics |
|                  | tracing, debug,  | API, 14+ ready   | Faithfulness,    |
|                  | dataset mgmt     | metrics, CI/CD   | relevance, etc.  |
+------------------+------------------+------------------+------------------+
| Weaknesses       | LangChain-centric| Less tracing     | RAG-only scope   |
|                  | pricing scales   | capability       |                  |
+------------------+------------------+------------------+------------------+
| Pricing          | Free tier + paid | Open source      | Open source      |
+------------------+------------------+------------------+------------------+
| Best For         | Teams using      | Teams wanting    | RAG-focused      |
|                  | LangChain/Graph  | jest-like eval   | evaluation       |
+------------------+------------------+------------------+------------------+

+------------------+------------------+------------------+------------------+
|                  | Arize Phoenix    | Braintrust       | Custom (DIY)     |
+------------------+------------------+------------------+------------------+
| Focus            | Observability +  | Eval + prompt    | Whatever you     |
|                  | evaluation       | management       | need             |
+------------------+------------------+------------------+------------------+
| Strengths        | Great UI,        | Prompt           | Full control,    |
|                  | drift detection, | playground,      | no vendor lock,  |
|                  | embedding viz    | A/B testing      | exact metrics    |
+------------------+------------------+------------------+------------------+
| Weaknesses       | Heavy setup      | Newer, smaller   | Build everything |
|                  |                  | community        | yourself         |
+------------------+------------------+------------------+------------------+
| Pricing          | Open source +    | Free tier + paid | Free (your time) |
|                  | cloud            |                  |                  |
+------------------+------------------+------------------+------------------+
| Best For         | Production       | Prompt iteration | Unique needs,    |
|                  | monitoring       | focused teams    | full control     |
+------------------+------------------+------------------+------------------+
```

### LangSmith (Tracing + Evaluation)

LangSmith provides end-to-end tracing and evaluation for LLM applications. Key capabilities:

- **Tracing:** Every LLM call, tool invocation, and retrieval step is logged with inputs,
  outputs, latency, and cost. You can trace a single user query through the entire agent
  pipeline.
- **Datasets:** Create and manage golden test sets directly in the platform. Import from CSV,
  JSON, or production traces. Version and share datasets across teams.
- **Evaluators:** Built-in evaluators for common metrics (correctness, helpfulness, relevance)
  plus custom evaluator support. Run evaluations against datasets with one command.
- **Comparison:** Side-by-side comparison of different models, prompts, or configurations on
  the same dataset. Visual diffs show exactly where each variant excels or fails.

### DeepEval

DeepEval brings the testing framework paradigm to LLM evaluation. If you are comfortable with
Jest or pytest, DeepEval will feel natural:

- **pytest-like API:** Write eval cases as test functions. Run with `deepeval test run`.
  Integrates with CI/CD pipelines just like unit tests.
- **14+ metrics:** Built-in metrics for hallucination, answer relevancy, faithfulness,
  contextual precision, bias, toxicity, and more.
- **Confident AI integration:** Cloud dashboard for tracking eval results over time, comparing
  runs, and detecting regressions.

### RAGAS

RAGAS is the standard for RAG evaluation. It defines the metrics (faithfulness, answer
relevance, context precision, context recall) and provides implementations:

- **Component-level evaluation:** Evaluate retrieval and generation independently. Pinpoint
  whether problems are in retrieval quality or generation quality.
- **Synthetic test generation:** Automatically generate test cases from your document corpus.
  Useful for bootstrapping a golden dataset quickly.
- **Framework agnostic:** Works with any RAG implementation, not tied to LangChain or
  LlamaIndex.

### Arize Phoenix

Arize Phoenix focuses on production observability with evaluation capabilities:

- **Embedding visualization:** See how your embeddings cluster. Identify queries that fall
  outside your training distribution.
- **Drift detection:** Monitor how input and output distributions change over time. Alert
  when drift exceeds thresholds.
- **Trace analysis:** Detailed traces with performance breakdowns. Identify bottlenecks and
  failure patterns.

### Braintrust

Braintrust combines evaluation with prompt management:

- **Prompt playground:** Test prompt variations side-by-side with instant evaluation.
- **Scoring functions:** Custom scoring functions that run on every eval. Track arbitrary
  metrics.
- **Experiment tracking:** Compare experiments with statistical significance testing.

---

## 10. CI/CD for AI

### The Eval Gate

Just as CI/CD pipelines gate deployments on test passage, AI deployments should gate on
evaluation thresholds:

```
CI/CD PIPELINE WITH EVAL GATES

  +----------+    +-----------+    +-------------+    +----------+
  | Git Push |    | Build &   |    | Run Eval    |    | Deploy   |
  |          |--->| Lint      |--->| Suite       |--->| to Prod  |
  +----------+    +-----------+    +------+------+    +----------+
                                          |
                                   +------+------+
                                   |  EVAL GATE  |
                                   |             |
                                   | Accuracy    |
                                   |   >= 85%    |
                                   | Faithful    |
                                   |   >= 90%    |
                                   | Latency     |
                                   |   <= 3s     |
                                   | Cost/query  |
                                   |   <= $0.05  |
                                   | Hallucinate |
                                   |   <= 2%     |
                                   | Regression  |
                                   |   = NONE    |
                                   +------+------+
                                          |
                                   +------+------+
                                   |             |
                                PASS           FAIL
                                   |             |
                                   v             v
                              Deploy to     Block deploy,
                              production    notify team,
                                            show report
```

### Integrating Evals Into Deployment

**Step 1: Define thresholds.** What metrics matter, and what are the minimum acceptable values?
These come from business requirements and user expectations.

**Step 2: Create the eval dataset.** Golden test set stored in version control alongside
your code. Updated with every feature change.

**Step 3: Write eval scripts.** Automated scripts that run the eval suite and produce a
structured report. These run in CI just like unit tests.

**Step 4: Configure the gate.** The CI pipeline checks eval results against thresholds. Any
failure blocks deployment.

**Step 5: Regression detection.** Compare current results against the last successful
deployment. Any metric that dropped by more than a configurable threshold triggers a warning
or block.

### Regression Testing for AI

AI regression testing is different from traditional regression testing because:

1. **Non-determinism:** The same input can produce different outputs. You need to run each
   test case multiple times and use statistical tests to detect true regressions vs random
   variation.
2. **Metric granularity:** A prompt change might improve average accuracy but regress on a
   specific category. You need per-category breakdowns, not just aggregate scores.
3. **Slow feedback loops:** Running a full eval suite can take minutes to hours (depending on
   dataset size and model latency). Optimize with tiered evaluation -- fast smoke tests on
   every commit, full eval on merge to main.

```
TIERED EVALUATION STRATEGY

  TIER 1: SMOKE TEST (every commit, < 2 minutes)
  +----------------------------------------------+
  | 10-20 critical test cases                    |
  | Basic accuracy check                         |
  | Format validation                            |
  | Latency sanity check                         |
  +----------------------------------------------+
                      |
                   Passes?
                      |
  TIER 2: STANDARD EVAL (every PR, < 15 minutes)
  +----------------------------------------------+
  | Full golden test set (200+ cases)            |
  | All metrics (accuracy, faithfulness, etc.)   |
  | Comparison against baseline                  |
  | Per-category breakdown                       |
  +----------------------------------------------+
                      |
                   Passes?
                      |
  TIER 3: FULL EVAL (before release, < 60 minutes)
  +----------------------------------------------+
  | Extended test set (500+ cases)               |
  | Multi-run statistical testing                |
  | Edge case and adversarial evaluation         |
  | Cost and latency benchmarking                |
  | Human review of flagged cases                |
  +----------------------------------------------+
```

### Eval-Driven Releases

The workflow for an eval-driven release:

1. Developer changes prompt, model, or retrieval configuration
2. CI runs Tier 1 smoke test on commit
3. Developer opens PR -- CI runs Tier 2 standard eval
4. PR shows eval report: metric deltas, per-category breakdown, flagged regressions
5. Reviewer checks eval report alongside code changes
6. On merge to main, Tier 3 full eval runs
7. If all thresholds pass, automated deployment proceeds
8. If any threshold fails, deployment is blocked and team is notified
9. Post-deployment, production monitoring tracks live metrics
10. If live metrics drift below thresholds, automatic rollback or alert

```
EVAL DASHBOARD MOCKUP

+------------------------------------------------------------------+
|  EVAL REPORT: PR #847 "Update system prompt for clarity"         |
|  Run: 2026-06-14 14:32 UTC | Dataset: golden_v12 (247 cases)    |
+------------------------------------------------------------------+
|                                                                  |
|  OVERALL RESULTS                                                 |
|  +-----------+----------+-----------+----------+--------+        |
|  | Metric    | Baseline | Current   | Delta    | Status |        |
|  +-----------+----------+-----------+----------+--------+        |
|  | Accuracy  | 87.4%    | 89.1%     | +1.7%    |  PASS  |        |
|  | Faithful  | 93.2%    | 94.8%     | +1.6%    |  PASS  |        |
|  | Relevant  | 91.0%    | 90.7%     | -0.3%    |  PASS  |        |
|  | Latency   | 1.8s     | 1.9s      | +0.1s    |  PASS  |        |
|  | Cost/q    | $0.031   | $0.033    | +$0.002  |  PASS  |        |
|  | Halluc.   | 2.1%     | 1.6%      | -0.5%    |  PASS  |        |
|  +-----------+----------+-----------+----------+--------+        |
|                                                                  |
|  PER-CATEGORY BREAKDOWN                                          |
|  +--------------+----------+-----------+----------+--------+     |
|  | Category     | Baseline | Current   | Delta    | Status |     |
|  +--------------+----------+-----------+----------+--------+     |
|  | Billing      | 92.3%    | 93.1%     | +0.8%    |  PASS  |     |
|  | Technical    | 85.2%    | 88.4%     | +3.2%    |  PASS  |     |
|  | Policy       | 89.1%    | 89.5%     | +0.4%    |  PASS  |     |
|  | Edge Cases   | 71.4%    | 69.0%     | -2.4%    |  WARN  |     |
|  +--------------+----------+-----------+----------+--------+     |
|                                                                  |
|  FLAGGED REGRESSIONS (3 cases)                                   |
|  tc_089: Multi-hop billing + refund question    87% -> 62%       |
|  tc_142: Ambiguous product name resolution      PASS -> FAIL     |
|  tc_201: Out-of-scope request handling          PASS -> FAIL     |
|                                                                  |
|  VERDICT: PASS (with warnings -- review flagged regressions)     |
+------------------------------------------------------------------+
```

---

## 11. Code Examples

### Beginner: Simple Accuracy Evaluator for Q&A Agent

This evaluator runs a Q&A agent against a golden test set and reports accuracy using exact
match and semantic similarity.

```typescript
// beginner-evaluator.ts
// Simple Q&A accuracy evaluator
// Measures: exact match, contains match, semantic similarity, F1 score

import OpenAI from "openai";

// ─── Types ───────────────────────────────────────────────────────────────────

interface TestCase {
  id: string;
  question: string;
  expectedAnswer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

interface EvalResult {
  testCaseId: string;
  question: string;
  expectedAnswer: string;
  actualAnswer: string;
  scores: {
    exactMatch: number;       // 0 or 1
    containsMatch: number;    // 0 or 1
    f1Score: number;          // 0 to 1
    semanticSimilarity: number; // 0 to 1
  };
  passed: boolean;
  latencyMs: number;
}

interface EvalReport {
  timestamp: string;
  totalCases: number;
  passed: number;
  failed: number;
  accuracy: number;
  averageF1: number;
  averageSemanticSimilarity: number;
  averageLatencyMs: number;
  byCategory: Record<string, { total: number; passed: number; accuracy: number }>;
  byDifficulty: Record<string, { total: number; passed: number; accuracy: number }>;
  results: EvalResult[];
}

// ─── Golden Test Dataset ─────────────────────────────────────────────────────

const GOLDEN_DATASET: TestCase[] = [
  {
    id: "tc_001",
    question: "What is the maximum file upload size?",
    expectedAnswer: "The maximum file upload size is 10MB for free plans and 100MB for pro plans.",
    category: "product",
    difficulty: "easy",
  },
  {
    id: "tc_002",
    question: "How do I reset my password?",
    expectedAnswer:
      "Go to Settings > Security > Reset Password. You will receive a confirmation email.",
    category: "account",
    difficulty: "easy",
  },
  {
    id: "tc_003",
    question: "Can I use the API with a free plan?",
    expectedAnswer:
      "Yes, free plans include API access with a rate limit of 100 requests per minute.",
    category: "api",
    difficulty: "medium",
  },
  {
    id: "tc_004",
    question: "What happens to my data if I cancel my subscription?",
    expectedAnswer:
      "Your data is retained for 30 days after cancellation. After that, it is permanently deleted. You can export your data at any time before deletion.",
    category: "billing",
    difficulty: "medium",
  },
  {
    id: "tc_005",
    question:
      "If I upgrade from free to pro mid-billing cycle, do I get charged the full amount?",
    expectedAnswer:
      "No, upgrades are prorated. You only pay for the remaining days in the current billing cycle.",
    category: "billing",
    difficulty: "hard",
  },
  // ... In production, you would have 50-500+ test cases
];

// ─── Scoring Functions ───────────────────────────────────────────────────────

function exactMatch(expected: string, actual: string): number {
  return expected.trim().toLowerCase() === actual.trim().toLowerCase() ? 1 : 0;
}

function containsMatch(expected: string, actual: string): number {
  const normalizedExpected = expected.trim().toLowerCase();
  const normalizedActual = actual.trim().toLowerCase();
  // Check if all key phrases from expected appear in actual
  const keyPhrases = normalizedExpected
    .split(/[.,;]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 10);

  if (keyPhrases.length === 0) return normalizedActual.includes(normalizedExpected) ? 1 : 0;

  const matchedPhrases = keyPhrases.filter((phrase) => normalizedActual.includes(phrase));
  return matchedPhrases.length / keyPhrases.length >= 0.7 ? 1 : 0;
}

function tokenF1(expected: string, actual: string): number {
  const expectedTokens = new Set(expected.toLowerCase().split(/\s+/));
  const actualTokens = new Set(actual.toLowerCase().split(/\s+/));

  let overlap = 0;
  for (const token of actualTokens) {
    if (expectedTokens.has(token)) overlap++;
  }

  if (overlap === 0) return 0;

  const precision = overlap / actualTokens.size;
  const recall = overlap / expectedTokens.size;
  return (2 * precision * recall) / (precision + recall);
}

// ─── Semantic Similarity via Embeddings ──────────────────────────────────────

const openai = new OpenAI();

async function getEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function semanticSimilarity(expected: string, actual: string): Promise<number> {
  const [embExpected, embActual] = await Promise.all([
    getEmbedding(expected),
    getEmbedding(actual),
  ]);
  return cosineSimilarity(embExpected, embActual);
}

// ─── Agent Under Test ────────────────────────────────────────────────────────

async function askAgent(question: string): Promise<string> {
  // Replace this with your actual agent call
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You are a helpful customer support agent. Answer questions concisely and accurately based on our product documentation.",
      },
      { role: "user", content: question },
    ],
    temperature: 0,
    max_tokens: 300,
  });
  return response.choices[0].message.content || "";
}

// ─── Evaluator ───────────────────────────────────────────────────────────────

async function evaluateTestCase(testCase: TestCase): Promise<EvalResult> {
  const startTime = Date.now();
  const actualAnswer = await askAgent(testCase.question);
  const latencyMs = Date.now() - startTime;

  const [semSim] = await Promise.all([
    semanticSimilarity(testCase.expectedAnswer, actualAnswer),
  ]);

  const scores = {
    exactMatch: exactMatch(testCase.expectedAnswer, actualAnswer),
    containsMatch: containsMatch(testCase.expectedAnswer, actualAnswer),
    f1Score: tokenF1(testCase.expectedAnswer, actualAnswer),
    semanticSimilarity: semSim,
  };

  // A test case passes if semantic similarity >= 0.8 OR F1 >= 0.6
  const passed = scores.semanticSimilarity >= 0.8 || scores.f1Score >= 0.6;

  return {
    testCaseId: testCase.id,
    question: testCase.question,
    expectedAnswer: testCase.expectedAnswer,
    actualAnswer,
    scores,
    passed,
    latencyMs,
  };
}

async function runEvalSuite(dataset: TestCase[]): Promise<EvalReport> {
  console.log(`Running evaluation on ${dataset.length} test cases...\n`);

  const results: EvalResult[] = [];

  // Run sequentially to respect rate limits (parallelize in production)
  for (const testCase of dataset) {
    const result = await evaluateTestCase(testCase);
    results.push(result);

    const status = result.passed ? "PASS" : "FAIL";
    console.log(
      `  [${status}] ${testCase.id}: F1=${result.scores.f1Score.toFixed(2)} ` +
        `Semantic=${result.scores.semanticSimilarity.toFixed(2)} ` +
        `Latency=${result.latencyMs}ms`
    );
  }

  // Aggregate results
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  // Group by category
  const byCategory: Record<string, { total: number; passed: number; accuracy: number }> = {};
  for (const result of results) {
    const tc = dataset.find((t) => t.id === result.testCaseId)!;
    if (!byCategory[tc.category]) {
      byCategory[tc.category] = { total: 0, passed: 0, accuracy: 0 };
    }
    byCategory[tc.category].total++;
    if (result.passed) byCategory[tc.category].passed++;
  }
  for (const cat of Object.values(byCategory)) {
    cat.accuracy = cat.passed / cat.total;
  }

  // Group by difficulty
  const byDifficulty: Record<string, { total: number; passed: number; accuracy: number }> =
    {};
  for (const result of results) {
    const tc = dataset.find((t) => t.id === result.testCaseId)!;
    if (!byDifficulty[tc.difficulty]) {
      byDifficulty[tc.difficulty] = { total: 0, passed: 0, accuracy: 0 };
    }
    byDifficulty[tc.difficulty].total++;
    if (result.passed) byDifficulty[tc.difficulty].passed++;
  }
  for (const diff of Object.values(byDifficulty)) {
    diff.accuracy = diff.passed / diff.total;
  }

  const report: EvalReport = {
    timestamp: new Date().toISOString(),
    totalCases: dataset.length,
    passed,
    failed,
    accuracy: passed / dataset.length,
    averageF1: results.reduce((sum, r) => sum + r.scores.f1Score, 0) / results.length,
    averageSemanticSimilarity:
      results.reduce((sum, r) => sum + r.scores.semanticSimilarity, 0) / results.length,
    averageLatencyMs:
      results.reduce((sum, r) => sum + r.latencyMs, 0) / results.length,
    byCategory,
    byDifficulty,
    results,
  };

  return report;
}

// ─── Report Printer ──────────────────────────────────────────────────────────

function printReport(report: EvalReport): void {
  console.log("\n" + "=".repeat(60));
  console.log("EVALUATION REPORT");
  console.log("=".repeat(60));
  console.log(`Timestamp: ${report.timestamp}`);
  console.log(`Total Cases: ${report.totalCases}`);
  console.log(`Passed: ${report.passed} | Failed: ${report.failed}`);
  console.log(`Accuracy: ${(report.accuracy * 100).toFixed(1)}%`);
  console.log(`Average F1: ${report.averageF1.toFixed(3)}`);
  console.log(
    `Average Semantic Similarity: ${report.averageSemanticSimilarity.toFixed(3)}`
  );
  console.log(`Average Latency: ${report.averageLatencyMs.toFixed(0)}ms`);

  console.log("\nBy Category:");
  for (const [category, stats] of Object.entries(report.byCategory)) {
    console.log(
      `  ${category}: ${(stats.accuracy * 100).toFixed(1)}% ` +
        `(${stats.passed}/${stats.total})`
    );
  }

  console.log("\nBy Difficulty:");
  for (const [difficulty, stats] of Object.entries(report.byDifficulty)) {
    console.log(
      `  ${difficulty}: ${(stats.accuracy * 100).toFixed(1)}% ` +
        `(${stats.passed}/${stats.total})`
    );
  }

  console.log("\nFailed Cases:");
  for (const result of report.results.filter((r) => !r.passed)) {
    console.log(`  ${result.testCaseId}: "${result.question}"`);
    console.log(`    Expected: ${result.expectedAnswer.substring(0, 80)}...`);
    console.log(`    Actual:   ${result.actualAnswer.substring(0, 80)}...`);
    console.log(
      `    Scores: F1=${result.scores.f1Score.toFixed(2)} ` +
        `Semantic=${result.scores.semanticSimilarity.toFixed(2)}`
    );
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const report = await runEvalSuite(GOLDEN_DATASET);
  printReport(report);

  // Exit with error code if accuracy is below threshold
  const ACCURACY_THRESHOLD = 0.80;
  if (report.accuracy < ACCURACY_THRESHOLD) {
    console.log(
      `\nFAILED: Accuracy ${(report.accuracy * 100).toFixed(1)}% ` +
        `is below threshold ${(ACCURACY_THRESHOLD * 100).toFixed(1)}%`
    );
    process.exit(1);
  } else {
    console.log(
      `\nPASSED: Accuracy ${(report.accuracy * 100).toFixed(1)}% ` +
        `meets threshold ${(ACCURACY_THRESHOLD * 100).toFixed(1)}%`
    );
  }
}

main().catch(console.error);
```

### Intermediate: RAG Evaluator with RAGAS Metrics

This evaluator implements the core RAGAS metrics -- faithfulness, answer relevance, and
context precision -- from scratch. Understanding how these metrics work under the hood is
essential for debugging evaluation issues.

```typescript
// intermediate-rag-evaluator.ts
// RAG evaluation with RAGAS-style metrics implemented from scratch
// Metrics: Faithfulness, Answer Relevance, Context Precision, Context Recall

import OpenAI from "openai";

const openai = new OpenAI();

// ─── Types ───────────────────────────────────────────────────────────────────

interface RAGTestCase {
  id: string;
  question: string;
  expectedAnswer: string;
  relevantDocIds: string[];
  category: string;
}

interface RAGOutput {
  answer: string;
  retrievedDocuments: RetrievedDocument[];
  latencyMs: number;
}

interface RetrievedDocument {
  id: string;
  content: string;
  score: number;
}

interface RAGEvalResult {
  testCaseId: string;
  question: string;
  metrics: {
    faithfulness: number;
    answerRelevance: number;
    contextPrecision: number;
    contextRecall: number;
    answerCorrectness: number;
  };
  details: {
    claims: ClaimVerification[];
    generatedQuestions: string[];
    contextRelevancePerDoc: { docId: string; relevant: boolean }[];
  };
  passed: boolean;
}

interface ClaimVerification {
  claim: string;
  supportedByContext: boolean;
  evidence: string;
}

// ─── Faithfulness Evaluator ──────────────────────────────────────────────────
// Decomposes the answer into claims and checks each against the context

async function evaluateFaithfulness(
  answer: string,
  contexts: string[]
): Promise<{ score: number; claims: ClaimVerification[] }> {
  // Step 1: Extract claims from the answer
  const claimExtractionResponse = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are a claim extraction system. Given a text, extract all factual claims as a JSON array of strings. Each claim should be a single, atomic, verifiable statement.

Return ONLY a JSON array. Example: ["claim 1", "claim 2", "claim 3"]`,
      },
      {
        role: "user",
        content: `Extract all factual claims from this answer:\n\n${answer}`,
      },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  let claims: string[];
  try {
    const parsed = JSON.parse(claimExtractionResponse.choices[0].message.content || "{}");
    claims = parsed.claims || parsed || [];
  } catch {
    claims = [answer]; // Fallback: treat entire answer as one claim
  }

  // Step 2: Verify each claim against the context
  const combinedContext = contexts.join("\n\n---\n\n");
  const verifications: ClaimVerification[] = [];

  for (const claim of claims) {
    const verificationResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a claim verification system. Given a claim and a context, determine if the claim is supported by the context.

Return JSON: {"supported": true/false, "evidence": "quote from context that supports or contradicts the claim, or 'no evidence found'"}`,
        },
        {
          role: "user",
          content: `Context:\n${combinedContext}\n\nClaim: "${claim}"\n\nIs this claim supported by the context?`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    });

    try {
      const result = JSON.parse(
        verificationResponse.choices[0].message.content || "{}"
      );
      verifications.push({
        claim,
        supportedByContext: result.supported || false,
        evidence: result.evidence || "no evidence found",
      });
    } catch {
      verifications.push({
        claim,
        supportedByContext: false,
        evidence: "verification failed",
      });
    }
  }

  const supportedCount = verifications.filter((v) => v.supportedByContext).length;
  const score = verifications.length > 0 ? supportedCount / verifications.length : 0;

  return { score, claims: verifications };
}

// ─── Answer Relevance Evaluator ──────────────────────────────────────────────
// Generates questions from the answer and compares to the original question

async function evaluateAnswerRelevance(
  question: string,
  answer: string
): Promise<{ score: number; generatedQuestions: string[] }> {
  // Step 1: Generate N questions from the answer
  const questionGenResponse = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `Given an answer, generate 3 questions that this answer could be responding to. The questions should capture the main topics addressed in the answer.

Return JSON: {"questions": ["q1", "q2", "q3"]}`,
      },
      {
        role: "user",
        content: `Answer: ${answer}`,
      },
    ],
    temperature: 0.3,
    response_format: { type: "json_object" },
  });

  let generatedQuestions: string[];
  try {
    const parsed = JSON.parse(
      questionGenResponse.choices[0].message.content || "{}"
    );
    generatedQuestions = parsed.questions || [];
  } catch {
    generatedQuestions = [];
  }

  // Step 2: Compute semantic similarity between original and generated questions
  if (generatedQuestions.length === 0) return { score: 0, generatedQuestions: [] };

  const originalEmbedding = await getEmbedding(question);
  const generatedEmbeddings = await Promise.all(
    generatedQuestions.map((q) => getEmbedding(q))
  );

  const similarities = generatedEmbeddings.map((emb) =>
    cosineSimilarity(originalEmbedding, emb)
  );
  const averageSimilarity =
    similarities.reduce((sum, s) => sum + s, 0) / similarities.length;

  return { score: averageSimilarity, generatedQuestions };
}

// ─── Context Precision Evaluator ─────────────────────────────────────────────
// Measures whether relevant documents are ranked higher than irrelevant ones

async function evaluateContextPrecision(
  question: string,
  retrievedDocs: RetrievedDocument[],
  expectedAnswer: string
): Promise<{ score: number; relevancePerDoc: { docId: string; relevant: boolean }[] }> {
  const relevancePerDoc: { docId: string; relevant: boolean }[] = [];

  // For each retrieved document, check if it is relevant to answering the question
  for (const doc of retrievedDocs) {
    const relevanceResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Determine if the given document is useful for answering the question. A document is relevant if it contains information that would help produce the expected answer.

Return JSON: {"relevant": true/false}`,
        },
        {
          role: "user",
          content: `Question: ${question}\nExpected Answer: ${expectedAnswer}\nDocument: ${doc.content}`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    });

    try {
      const result = JSON.parse(
        relevanceResponse.choices[0].message.content || "{}"
      );
      relevancePerDoc.push({ docId: doc.id, relevant: result.relevant || false });
    } catch {
      relevancePerDoc.push({ docId: doc.id, relevant: false });
    }
  }

  // Context Precision@K: weighted by position (higher positions matter more)
  // precision@k = (1/K) * sum(relevance[i] * precision@i for i in 1..K)
  let score = 0;
  let relevantSoFar = 0;
  for (let i = 0; i < relevancePerDoc.length; i++) {
    if (relevancePerDoc[i].relevant) {
      relevantSoFar++;
      score += relevantSoFar / (i + 1); // precision at position i
    }
  }

  const totalRelevant = relevancePerDoc.filter((d) => d.relevant).length;
  score = totalRelevant > 0 ? score / totalRelevant : 0;

  return { score, relevancePerDoc };
}

// ─── Context Recall Evaluator ────────────────────────────────────────────────
// Measures whether the context contains all information needed for the answer

async function evaluateContextRecall(
  expectedAnswer: string,
  contexts: string[]
): Promise<number> {
  const combinedContext = contexts.join("\n\n---\n\n");

  const recallResponse = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `Given a reference answer and a context, determine what fraction of the reference answer's claims can be attributed to the context.

Break the reference answer into individual facts. For each fact, check if it is present in the context.

Return JSON: {"total_facts": N, "facts_in_context": M, "missing_facts": ["fact1", "fact2"]}`,
      },
      {
        role: "user",
        content: `Reference Answer: ${expectedAnswer}\n\nContext: ${combinedContext}`,
      },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  try {
    const result = JSON.parse(recallResponse.choices[0].message.content || "{}");
    const total = result.total_facts || 1;
    const inContext = result.facts_in_context || 0;
    return inContext / total;
  } catch {
    return 0;
  }
}

// ─── Answer Correctness ──────────────────────────────────────────────────────

async function evaluateAnswerCorrectness(
  expectedAnswer: string,
  actualAnswer: string
): Promise<number> {
  const [embExpected, embActual] = await Promise.all([
    getEmbedding(expectedAnswer),
    getEmbedding(actualAnswer),
  ]);
  const similarity = cosineSimilarity(embExpected, embActual);

  // Combine semantic similarity with F1 score
  const f1 = tokenF1(expectedAnswer, actualAnswer);
  return 0.6 * similarity + 0.4 * f1;
}

// ─── Utility Functions ───────────────────────────────────────────────────────

async function getEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function tokenF1(expected: string, actual: string): number {
  const expTokens = new Set(expected.toLowerCase().split(/\s+/));
  const actTokens = new Set(actual.toLowerCase().split(/\s+/));
  let overlap = 0;
  for (const t of actTokens) if (expTokens.has(t)) overlap++;
  if (overlap === 0) return 0;
  const precision = overlap / actTokens.size;
  const recall = overlap / expTokens.size;
  return (2 * precision * recall) / (precision + recall);
}

// ─── Full RAG Evaluation Pipeline ────────────────────────────────────────────

async function evaluateRAGTestCase(
  testCase: RAGTestCase,
  ragSystem: (question: string) => Promise<RAGOutput>
): Promise<RAGEvalResult> {
  // Run the RAG system
  const output = await ragSystem(testCase.question);
  const contexts = output.retrievedDocuments.map((d) => d.content);

  // Run all metrics in parallel where possible
  const [faithfulness, answerRelevance, contextPrecision, contextRecall, answerCorrectness] =
    await Promise.all([
      evaluateFaithfulness(output.answer, contexts),
      evaluateAnswerRelevance(testCase.question, output.answer),
      evaluateContextPrecision(
        testCase.question,
        output.retrievedDocuments,
        testCase.expectedAnswer
      ),
      evaluateContextRecall(testCase.expectedAnswer, contexts),
      evaluateAnswerCorrectness(testCase.expectedAnswer, output.answer),
    ]);

  const metrics = {
    faithfulness: faithfulness.score,
    answerRelevance: answerRelevance.score,
    contextPrecision: contextPrecision.score,
    contextRecall,
    answerCorrectness,
  };

  // Pass if all metrics meet thresholds
  const passed =
    metrics.faithfulness >= 0.8 &&
    metrics.answerRelevance >= 0.7 &&
    metrics.contextPrecision >= 0.6 &&
    metrics.contextRecall >= 0.7 &&
    metrics.answerCorrectness >= 0.7;

  return {
    testCaseId: testCase.id,
    question: testCase.question,
    metrics,
    details: {
      claims: faithfulness.claims,
      generatedQuestions: answerRelevance.generatedQuestions,
      contextRelevancePerDoc: contextPrecision.relevancePerDoc,
    },
    passed,
  };
}

// ─── Report Generation ───────────────────────────────────────────────────────

function printRAGReport(results: RAGEvalResult[]): void {
  console.log("\n" + "=".repeat(70));
  console.log("RAG EVALUATION REPORT");
  console.log("=".repeat(70));

  const avgMetrics = {
    faithfulness: 0,
    answerRelevance: 0,
    contextPrecision: 0,
    contextRecall: 0,
    answerCorrectness: 0,
  };

  for (const r of results) {
    for (const key of Object.keys(avgMetrics) as (keyof typeof avgMetrics)[]) {
      avgMetrics[key] += r.metrics[key];
    }
  }
  for (const key of Object.keys(avgMetrics) as (keyof typeof avgMetrics)[]) {
    avgMetrics[key] /= results.length;
  }

  console.log(`\nTotal Cases: ${results.length}`);
  console.log(`Passed: ${results.filter((r) => r.passed).length}`);
  console.log(`Failed: ${results.filter((r) => !r.passed).length}`);
  console.log(`\nAverage Metrics:`);
  console.log(`  Faithfulness:      ${(avgMetrics.faithfulness * 100).toFixed(1)}%`);
  console.log(`  Answer Relevance:  ${(avgMetrics.answerRelevance * 100).toFixed(1)}%`);
  console.log(`  Context Precision: ${(avgMetrics.contextPrecision * 100).toFixed(1)}%`);
  console.log(`  Context Recall:    ${(avgMetrics.contextRecall * 100).toFixed(1)}%`);
  console.log(`  Answer Correctness:${(avgMetrics.answerCorrectness * 100).toFixed(1)}%`);

  // Show failed cases with details
  const failed = results.filter((r) => !r.passed);
  if (failed.length > 0) {
    console.log(`\nFailed Cases:`);
    for (const r of failed) {
      console.log(`\n  ${r.testCaseId}: "${r.question}"`);
      for (const [metric, value] of Object.entries(r.metrics)) {
        const threshold =
          metric === "contextPrecision" ? 0.6 : metric === "answerRelevance" ? 0.7 : 0.8;
        const status = value >= threshold ? "OK" : "FAIL";
        console.log(`    ${metric}: ${(value * 100).toFixed(1)}% [${status}]`);
      }
      // Show unsupported claims
      const unsupported = r.details.claims.filter((c) => !c.supportedByContext);
      if (unsupported.length > 0) {
        console.log(`    Unsupported claims:`);
        for (const claim of unsupported) {
          console.log(`      - "${claim.claim}"`);
        }
      }
    }
  }
}

export {
  evaluateRAGTestCase,
  evaluateFaithfulness,
  evaluateAnswerRelevance,
  evaluateContextPrecision,
  evaluateContextRecall,
  printRAGReport,
};
```

### Advanced: LLM-as-Judge with Rubric, Pairwise Comparison, and Statistical Confidence

This evaluator implements a production-grade LLM-as-judge system with position-bias
mitigation, multi-dimensional rubrics, pairwise comparison, and statistical confidence
intervals.

```typescript
// advanced-llm-judge.ts
// Production-grade LLM-as-Judge evaluation system
// Features: rubric scoring, pairwise comparison, position bias mitigation,
//           multi-run statistical confidence, structured output

import OpenAI from "openai";

const openai = new OpenAI();

// ─── Types ───────────────────────────────────────────────────────────────────

interface RubricDimension {
  name: string;
  description: string;
  scale: { score: number; description: string }[];
  weight: number; // 0 to 1, weights should sum to 1
}

interface Rubric {
  name: string;
  dimensions: RubricDimension[];
}

interface JudgeResult {
  overallScore: number; // Weighted average across dimensions
  dimensionScores: { dimension: string; score: number; reasoning: string }[];
  confidence: number; // 0 to 1
  issues: string[];
}

interface PairwiseResult {
  winner: "A" | "B" | "TIE";
  confidence: number;
  reasoning: string;
  dimensionPreferences: { dimension: string; winner: "A" | "B" | "TIE" }[];
}

interface StatisticalResult {
  mean: number;
  stdDev: number;
  confidenceInterval: { lower: number; upper: number };
  runs: number;
  isSignificant: boolean; // Whether confidence interval is narrow enough
}

// ─── Rubric Definitions ──────────────────────────────────────────────────────

const CUSTOMER_SUPPORT_RUBRIC: Rubric = {
  name: "Customer Support Response Quality",
  dimensions: [
    {
      name: "accuracy",
      description: "Factual correctness of the information provided",
      weight: 0.35,
      scale: [
        { score: 1, description: "Contains factual errors that could mislead the customer" },
        { score: 2, description: "Mostly correct but has minor inaccuracies" },
        { score: 3, description: "Correct but missing important nuances or caveats" },
        { score: 4, description: "Accurate and includes relevant caveats" },
        { score: 5, description: "Perfectly accurate with comprehensive detail" },
      ],
    },
    {
      name: "helpfulness",
      description: "How actionable and useful the response is for the customer",
      weight: 0.25,
      scale: [
        { score: 1, description: "Response does not help the customer solve their problem" },
        { score: 2, description: "Partially addresses the question but missing key steps" },
        { score: 3, description: "Addresses the question with basic guidance" },
        { score: 4, description: "Clear, actionable steps that solve the customer problem" },
        {
          score: 5,
          description:
            "Exceptional: solves the problem and anticipates follow-up needs",
        },
      ],
    },
    {
      name: "tone",
      description: "Professional, empathetic, and appropriate communication style",
      weight: 0.2,
      scale: [
        { score: 1, description: "Rude, dismissive, or inappropriately casual" },
        { score: 2, description: "Neutral but lacks empathy" },
        { score: 3, description: "Professional and polite" },
        { score: 4, description: "Warm, professional, and empathetic" },
        {
          score: 5,
          description: "Exceptionally empathetic, builds trust and rapport",
        },
      ],
    },
    {
      name: "conciseness",
      description: "Appropriate length -- neither too brief nor unnecessarily verbose",
      weight: 0.2,
      scale: [
        { score: 1, description: "So brief it is unhelpful, or so long it is confusing" },
        { score: 2, description: "Either too terse or contains significant filler" },
        { score: 3, description: "Acceptable length with minor verbosity" },
        { score: 4, description: "Well-calibrated length for the question complexity" },
        { score: 5, description: "Perfectly concise -- every sentence adds value" },
      ],
    },
  ],
};

// ─── Rubric-Based Judge ──────────────────────────────────────────────────────

async function judgeWithRubric(
  question: string,
  response: string,
  rubric: Rubric,
  reference?: string
): Promise<JudgeResult> {
  // Build the rubric prompt
  const rubricText = rubric.dimensions
    .map((dim) => {
      const scaleText = dim.scale
        .map((s) => `    ${s.score}: ${s.description}`)
        .join("\n");
      return `  ${dim.name} (weight: ${dim.weight}):\n    ${dim.description}\n${scaleText}`;
    })
    .join("\n\n");

  const referenceSection = reference
    ? `\nReference Answer (for comparison): ${reference}\n`
    : "";

  const judgeResponse = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are an expert evaluator. Score the given response using the provided rubric. Be strict and consistent.

For each dimension, provide:
1. A score (integer from the scale)
2. Brief reasoning (1-2 sentences)

Also identify any specific issues with the response.

Return JSON:
{
  "dimensions": [
    {"name": "dimension_name", "score": N, "reasoning": "..."}
  ],
  "issues": ["issue1", "issue2"],
  "confidence": 0.0-1.0
}`,
      },
      {
        role: "user",
        content: `RUBRIC:\n${rubricText}\n${referenceSection}\nQUESTION: ${question}\n\nRESPONSE TO EVALUATE:\n${response}`,
      },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  try {
    const parsed = JSON.parse(judgeResponse.choices[0].message.content || "{}");
    const dimensionScores = (parsed.dimensions || []).map(
      (d: { name: string; score: number; reasoning: string }) => ({
        dimension: d.name,
        score: d.score,
        reasoning: d.reasoning,
      })
    );

    // Calculate weighted overall score
    let overallScore = 0;
    for (const ds of dimensionScores) {
      const rubricDim = rubric.dimensions.find(
        (rd) => rd.name === ds.dimension
      );
      if (rubricDim) {
        overallScore += ds.score * rubricDim.weight;
      }
    }

    return {
      overallScore,
      dimensionScores,
      confidence: parsed.confidence || 0.8,
      issues: parsed.issues || [],
    };
  } catch {
    return {
      overallScore: 0,
      dimensionScores: [],
      confidence: 0,
      issues: ["Judge failed to produce valid output"],
    };
  }
}

// ─── Pairwise Comparison with Position Bias Mitigation ───────────────────────

async function pairwiseCompare(
  question: string,
  responseA: string,
  responseB: string,
  rubric: Rubric
): Promise<PairwiseResult> {
  const dimensionNames = rubric.dimensions.map((d) => d.name).join(", ");

  async function runComparison(
    first: string,
    second: string,
    firstLabel: string,
    secondLabel: string
  ): Promise<{ winner: string; reasoning: string; dimensions: Record<string, string> }> {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an expert evaluator comparing two responses. Evaluate on these dimensions: ${dimensionNames}.

For each dimension, decide which response is better or if they are tied.
Then give an overall winner.

Return JSON:
{
  "overall_winner": "${firstLabel}" | "${secondLabel}" | "TIE",
  "reasoning": "...",
  "dimensions": {
    "dimension_name": "${firstLabel}" | "${secondLabel}" | "TIE"
  }
}`,
        },
        {
          role: "user",
          content: `QUESTION: ${question}\n\nRESPONSE ${firstLabel}:\n${first}\n\nRESPONSE ${secondLabel}:\n${second}`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    });

    return JSON.parse(response.choices[0].message.content || "{}");
  }

  // Run comparison in both orders to detect position bias
  const [forward, reversed] = await Promise.all([
    runComparison(responseA, responseB, "A", "B"),
    runComparison(responseB, responseA, "B", "A"), // Note: labels swapped
  ]);

  // Reconcile results
  const forwardWinner = forward.overall_winner;
  const reversedWinner = reversed.overall_winner;

  let finalWinner: "A" | "B" | "TIE";
  let confidence: number;

  if (forwardWinner === reversedWinner) {
    // Both orderings agree -- high confidence
    finalWinner = forwardWinner as "A" | "B" | "TIE";
    confidence = 0.95;
  } else if (forwardWinner === "TIE" || reversedWinner === "TIE") {
    // One says tie, other has a preference -- moderate confidence
    finalWinner = forwardWinner === "TIE" ? (reversedWinner as "A" | "B") : (forwardWinner as "A" | "B");
    confidence = 0.65;
  } else {
    // Contradictory results -- position bias detected, call it a tie
    finalWinner = "TIE";
    confidence = 0.3;
    console.warn(
      `  Position bias detected: forward=${forwardWinner}, reversed=${reversedWinner}`
    );
  }

  // Aggregate dimension preferences
  const dimensionPreferences = rubric.dimensions.map((dim) => {
    const fwd = forward.dimensions?.[dim.name] || "TIE";
    const rev = reversed.dimensions?.[dim.name] || "TIE";
    const winner = fwd === rev ? fwd : "TIE";
    return { dimension: dim.name, winner: winner as "A" | "B" | "TIE" };
  });

  return {
    winner: finalWinner,
    confidence,
    reasoning: forward.reasoning,
    dimensionPreferences,
  };
}

// ─── Multi-Run Statistical Confidence ────────────────────────────────────────

async function evaluateWithConfidence(
  question: string,
  response: string,
  rubric: Rubric,
  runs: number = 5,
  reference?: string
): Promise<StatisticalResult> {
  // Run the judge multiple times
  const scores: number[] = [];
  for (let i = 0; i < runs; i++) {
    const result = await judgeWithRubric(question, response, rubric, reference);
    scores.push(result.overallScore);
  }

  // Calculate statistics
  const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  const variance =
    scores.reduce((sum, s) => sum + (s - mean) ** 2, 0) / (scores.length - 1);
  const stdDev = Math.sqrt(variance);

  // 95% confidence interval (t-distribution approximation)
  const tValue = 2.776; // t-value for 95% CI with df=4 (5 runs - 1)
  const marginOfError = tValue * (stdDev / Math.sqrt(runs));
  const confidenceInterval = {
    lower: Math.max(1, mean - marginOfError),
    upper: Math.min(5, mean + marginOfError),
  };

  // Significance: CI width less than 1 point on the scale
  const isSignificant = confidenceInterval.upper - confidenceInterval.lower < 1.0;

  return {
    mean,
    stdDev,
    confidenceInterval,
    runs,
    isSignificant,
  };
}

// ─── A/B Testing Framework ──────────────────────────────────────────────────

interface ABTestResult {
  modelA: string;
  modelB: string;
  totalComparisons: number;
  aWins: number;
  bWins: number;
  ties: number;
  aWinRate: number;
  bWinRate: number;
  pValue: number;
  significantWinner: "A" | "B" | "NONE";
  dimensionBreakdown: {
    dimension: string;
    aWins: number;
    bWins: number;
    ties: number;
  }[];
}

async function abTestModels(
  questions: string[],
  responsesA: string[],
  responsesB: string[],
  rubric: Rubric,
  modelAName: string,
  modelBName: string
): Promise<ABTestResult> {
  let aWins = 0;
  let bWins = 0;
  let ties = 0;
  const dimensionCounts: Record<string, { aWins: number; bWins: number; ties: number }> = {};

  for (const dim of rubric.dimensions) {
    dimensionCounts[dim.name] = { aWins: 0, bWins: 0, ties: 0 };
  }

  for (let i = 0; i < questions.length; i++) {
    console.log(`  Comparing response ${i + 1}/${questions.length}...`);
    const result = await pairwiseCompare(
      questions[i],
      responsesA[i],
      responsesB[i],
      rubric
    );

    if (result.winner === "A") aWins++;
    else if (result.winner === "B") bWins++;
    else ties++;

    for (const dp of result.dimensionPreferences) {
      if (dp.winner === "A") dimensionCounts[dp.dimension].aWins++;
      else if (dp.winner === "B") dimensionCounts[dp.dimension].bWins++;
      else dimensionCounts[dp.dimension].ties++;
    }
  }

  const total = questions.length;
  const aWinRate = aWins / total;
  const bWinRate = bWins / total;

  // Simple sign test p-value (for significance)
  const totalDecisive = aWins + bWins;
  const pValue =
    totalDecisive > 0
      ? 2 *
        binomialCDF(
          Math.min(aWins, bWins),
          totalDecisive,
          0.5
        )
      : 1;

  const significantWinner: "A" | "B" | "NONE" =
    pValue < 0.05 ? (aWins > bWins ? "A" : "B") : "NONE";

  return {
    modelA: modelAName,
    modelB: modelBName,
    totalComparisons: total,
    aWins,
    bWins,
    ties,
    aWinRate,
    bWinRate,
    pValue,
    significantWinner,
    dimensionBreakdown: Object.entries(dimensionCounts).map(([dim, counts]) => ({
      dimension: dim,
      ...counts,
    })),
  };
}

// Binomial CDF helper for p-value calculation
function binomialCDF(k: number, n: number, p: number): number {
  let sum = 0;
  for (let i = 0; i <= k; i++) {
    sum += binomialPMF(i, n, p);
  }
  return sum;
}

function binomialPMF(k: number, n: number, p: number): number {
  return combination(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

function combination(n: number, k: number): number {
  if (k > n) return 0;
  if (k === 0 || k === n) return 1;
  let result = 1;
  for (let i = 1; i <= k; i++) {
    result = (result * (n - i + 1)) / i;
  }
  return result;
}

// ─── Report Printer ──────────────────────────────────────────────────────────

function printABTestReport(result: ABTestResult): void {
  console.log("\n" + "=".repeat(60));
  console.log("A/B TEST REPORT");
  console.log("=".repeat(60));
  console.log(`Model A: ${result.modelA}`);
  console.log(`Model B: ${result.modelB}`);
  console.log(`Total Comparisons: ${result.totalComparisons}`);
  console.log(
    `\nResults: A wins=${result.aWins} | B wins=${result.bWins} | Ties=${result.ties}`
  );
  console.log(
    `Win Rates: A=${(result.aWinRate * 100).toFixed(1)}% | B=${(result.bWinRate * 100).toFixed(1)}%`
  );
  console.log(`p-value: ${result.pValue.toFixed(4)}`);

  if (result.significantWinner !== "NONE") {
    const winnerName =
      result.significantWinner === "A" ? result.modelA : result.modelB;
    console.log(`\nStatistically Significant Winner: ${winnerName} (p < 0.05)`);
  } else {
    console.log(`\nNo statistically significant difference (p = ${result.pValue.toFixed(4)})`);
  }

  console.log("\nDimension Breakdown:");
  for (const dim of result.dimensionBreakdown) {
    console.log(
      `  ${dim.dimension}: A=${dim.aWins} | B=${dim.bWins} | Tie=${dim.ties}`
    );
  }
}

export {
  judgeWithRubric,
  pairwiseCompare,
  evaluateWithConfidence,
  abTestModels,
  printABTestReport,
  CUSTOMER_SUPPORT_RUBRIC,
  type Rubric,
  type RubricDimension,
  type JudgeResult,
  type PairwiseResult,
  type StatisticalResult,
  type ABTestResult,
};
```

### Production: Full Eval Framework with Golden Dataset Management

This is a production-grade evaluation framework that handles golden dataset versioning,
automated eval runs, regression detection, and structured reporting. This is what a real
eval system looks like in a team environment.

```typescript
// production-eval-framework.ts
// Production evaluation framework with:
// - Golden dataset management (CRUD, versioning, import/export)
// - Automated eval runs with configurable metrics
// - Regression detection against baselines
// - Structured reporting with per-category breakdowns
// - CI/CD integration helpers

import OpenAI from "openai";
import * as fs from "fs/promises";
import * as path from "path";
import * as crypto from "crypto";

const openai = new OpenAI();

// ─── Core Types ──────────────────────────────────────────────────────────────

interface GoldenDataset {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  cases: GoldenTestCase[];
  metadata: {
    description: string;
    categories: string[];
    totalCases: number;
    lastValidated: string;
  };
}

interface GoldenTestCase {
  id: string;
  question: string;
  expectedAnswer: string;
  context?: string; // For RAG systems
  category: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface EvalConfig {
  name: string;
  datasetId: string;
  metrics: MetricConfig[];
  thresholds: Record<string, number>;
  parallelism: number;
  retries: number;
  timeoutMs: number;
}

interface MetricConfig {
  name: string;
  type: "accuracy" | "faithfulness" | "relevance" | "custom";
  weight: number;
  params?: Record<string, unknown>;
}

interface EvalRun {
  id: string;
  configName: string;
  datasetId: string;
  datasetVersion: number;
  startedAt: string;
  completedAt: string;
  status: "running" | "completed" | "failed";
  results: EvalCaseResult[];
  summary: EvalSummary;
  regression: RegressionReport | null;
}

interface EvalCaseResult {
  testCaseId: string;
  question: string;
  expectedAnswer: string;
  actualAnswer: string;
  metrics: Record<string, number>;
  passed: boolean;
  latencyMs: number;
  tokenUsage: { input: number; output: number };
  error?: string;
}

interface EvalSummary {
  totalCases: number;
  passed: number;
  failed: number;
  errored: number;
  overallScore: number;
  metricAverages: Record<string, number>;
  byCategory: Record<
    string,
    { total: number; passed: number; score: number }
  >;
  byDifficulty: Record<
    string,
    { total: number; passed: number; score: number }
  >;
  totalLatencyMs: number;
  averageLatencyMs: number;
  totalTokens: number;
  estimatedCost: number;
}

interface RegressionReport {
  baselineRunId: string;
  regressions: Regression[];
  improvements: Improvement[];
  verdict: "PASS" | "FAIL" | "WARN";
  summary: string;
}

interface Regression {
  metric: string;
  category: string | null;
  baseline: number;
  current: number;
  delta: number;
  severity: "critical" | "warning";
}

interface Improvement {
  metric: string;
  category: string | null;
  baseline: number;
  current: number;
  delta: number;
}

// ─── Golden Dataset Manager ──────────────────────────────────────────────────

class GoldenDatasetManager {
  private storagePath: string;

  constructor(storagePath: string) {
    this.storagePath = storagePath;
  }

  async initialize(): Promise<void> {
    await fs.mkdir(this.storagePath, { recursive: true });
    await fs.mkdir(path.join(this.storagePath, "datasets"), { recursive: true });
    await fs.mkdir(path.join(this.storagePath, "runs"), { recursive: true });
    await fs.mkdir(path.join(this.storagePath, "baselines"), { recursive: true });
  }

  async createDataset(
    name: string,
    description: string,
    cases: Omit<GoldenTestCase, "id" | "createdAt" | "updatedAt">[]
  ): Promise<GoldenDataset> {
    const now = new Date().toISOString();
    const dataset: GoldenDataset = {
      id: `ds_${crypto.randomUUID().slice(0, 8)}`,
      name,
      version: 1,
      createdAt: now,
      updatedAt: now,
      cases: cases.map((c) => ({
        ...c,
        id: `tc_${crypto.randomUUID().slice(0, 8)}`,
        createdAt: now,
        updatedAt: now,
      })),
      metadata: {
        description,
        categories: [...new Set(cases.map((c) => c.category))],
        totalCases: cases.length,
        lastValidated: now,
      },
    };

    await this.saveDataset(dataset);
    console.log(`Created dataset "${name}" with ${cases.length} cases (${dataset.id})`);
    return dataset;
  }

  async loadDataset(datasetId: string): Promise<GoldenDataset> {
    const filePath = path.join(this.storagePath, "datasets", `${datasetId}.json`);
    const data = await fs.readFile(filePath, "utf-8");
    return JSON.parse(data);
  }

  async saveDataset(dataset: GoldenDataset): Promise<void> {
    const filePath = path.join(
      this.storagePath,
      "datasets",
      `${dataset.id}.json`
    );
    await fs.writeFile(filePath, JSON.stringify(dataset, null, 2));
  }

  async addTestCases(
    datasetId: string,
    cases: Omit<GoldenTestCase, "id" | "createdAt" | "updatedAt">[]
  ): Promise<GoldenDataset> {
    const dataset = await this.loadDataset(datasetId);
    const now = new Date().toISOString();

    const newCases = cases.map((c) => ({
      ...c,
      id: `tc_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: now,
      updatedAt: now,
    }));

    dataset.cases.push(...newCases);
    dataset.version++;
    dataset.updatedAt = now;
    dataset.metadata.totalCases = dataset.cases.length;
    dataset.metadata.categories = [
      ...new Set(dataset.cases.map((c) => c.category)),
    ];

    await this.saveDataset(dataset);
    console.log(`Added ${cases.length} cases to dataset ${datasetId} (v${dataset.version})`);
    return dataset;
  }

  async importFromCSV(
    datasetId: string,
    csvContent: string
  ): Promise<number> {
    const lines = csvContent.trim().split("\n");
    const headers = lines[0].split(",").map((h) => h.trim());
    const cases: Omit<GoldenTestCase, "id" | "createdAt" | "updatedAt">[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => (row[h] = values[idx]));

      cases.push({
        question: row.question || "",
        expectedAnswer: row.expected_answer || "",
        category: row.category || "general",
        difficulty: (row.difficulty as "easy" | "medium" | "hard") || "medium",
        tags: row.tags ? row.tags.split(";") : [],
        metadata: {},
      });
    }

    await this.addTestCases(datasetId, cases);
    return cases.length;
  }

  async listDatasets(): Promise<{ id: string; name: string; version: number; cases: number }[]> {
    const files = await fs.readdir(path.join(this.storagePath, "datasets"));
    const datasets = [];
    for (const file of files) {
      if (file.endsWith(".json")) {
        const data = JSON.parse(
          await fs.readFile(
            path.join(this.storagePath, "datasets", file),
            "utf-8"
          )
        );
        datasets.push({
          id: data.id,
          name: data.name,
          version: data.version,
          cases: data.cases.length,
        });
      }
    }
    return datasets;
  }
}

// ─── Metric Evaluators ───────────────────────────────────────────────────────

type MetricEvaluator = (
  question: string,
  expected: string,
  actual: string,
  context?: string
) => Promise<number>;

function createMetricEvaluators(): Record<string, MetricEvaluator> {
  return {
    accuracy: async (question, expected, actual) => {
      // Semantic similarity + F1 combined score
      const [embExp, embAct] = await Promise.all([
        getEmbedding(expected),
        getEmbedding(actual),
      ]);
      const semantic = cosineSimilarity(embExp, embAct);
      const f1 = tokenF1(expected, actual);
      return 0.6 * semantic + 0.4 * f1;
    },

    faithfulness: async (_question, _expected, actual, context) => {
      if (!context) return 1; // No context to check against

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Evaluate whether the answer is faithful to the provided context. Score from 0.0 to 1.0 where 1.0 means every claim is supported by the context.

Return JSON: {"score": 0.0-1.0, "unsupported_claims": ["claim1", ...]}`,
          },
          {
            role: "user",
            content: `Context: ${context}\n\nAnswer: ${actual}`,
          },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.score || 0;
    },

    relevance: async (question, _expected, actual) => {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Evaluate whether the answer is relevant to the question. Score from 0.0 to 1.0 where 1.0 means the answer directly and completely addresses the question.

Return JSON: {"score": 0.0-1.0, "reasoning": "..."}`,
          },
          {
            role: "user",
            content: `Question: ${question}\n\nAnswer: ${actual}`,
          },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.score || 0;
    },

    completeness: async (question, expected, actual) => {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Compare the answer to the reference answer and evaluate completeness. Score from 0.0 to 1.0 where 1.0 means the answer covers everything in the reference.

Return JSON: {"score": 0.0-1.0, "missing_points": ["point1", ...]}`,
          },
          {
            role: "user",
            content: `Question: ${question}\n\nReference: ${expected}\n\nAnswer: ${actual}`,
          },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.score || 0;
    },
  };
}

// ─── Eval Runner ─────────────────────────────────────────────────────────────

class EvalRunner {
  private datasetManager: GoldenDatasetManager;
  private metricEvaluators: Record<string, MetricEvaluator>;
  private agentFn: (question: string) => Promise<string>;

  constructor(
    datasetManager: GoldenDatasetManager,
    agentFn: (question: string) => Promise<string>
  ) {
    this.datasetManager = datasetManager;
    this.metricEvaluators = createMetricEvaluators();
    this.agentFn = agentFn;
  }

  async run(config: EvalConfig): Promise<EvalRun> {
    const runId = `run_${crypto.randomUUID().slice(0, 8)}`;
    const dataset = await this.datasetManager.loadDataset(config.datasetId);
    const startedAt = new Date().toISOString();

    console.log(`\nStarting eval run ${runId}`);
    console.log(`  Config: ${config.name}`);
    console.log(`  Dataset: ${dataset.name} v${dataset.version} (${dataset.cases.length} cases)`);
    console.log(`  Metrics: ${config.metrics.map((m) => m.name).join(", ")}`);

    const results: EvalCaseResult[] = [];

    // Process test cases with configurable parallelism
    const chunks = chunkArray(dataset.cases, config.parallelism);
    for (const chunk of chunks) {
      const chunkResults = await Promise.all(
        chunk.map((testCase) =>
          this.evaluateCase(testCase, config).catch((error) => ({
            testCaseId: testCase.id,
            question: testCase.question,
            expectedAnswer: testCase.expectedAnswer,
            actualAnswer: "",
            metrics: {},
            passed: false,
            latencyMs: 0,
            tokenUsage: { input: 0, output: 0 },
            error: error.message,
          }))
        )
      );
      results.push(...chunkResults);

      // Progress update
      const completed = results.length;
      const passed = results.filter((r) => r.passed).length;
      process.stdout.write(
        `\r  Progress: ${completed}/${dataset.cases.length} | ` +
          `Passed: ${passed} | Failed: ${completed - passed}`
      );
    }
    console.log(); // New line after progress

    const summary = this.computeSummary(results, dataset);
    const completedAt = new Date().toISOString();

    // Load baseline for regression detection
    let regression: RegressionReport | null = null;
    try {
      const baseline = await this.loadBaseline(config.name);
      if (baseline) {
        regression = this.detectRegressions(
          summary,
          baseline.summary,
          config.thresholds,
          baseline.id
        );
      }
    } catch {
      // No baseline available
    }

    const run: EvalRun = {
      id: runId,
      configName: config.name,
      datasetId: config.datasetId,
      datasetVersion: dataset.version,
      startedAt,
      completedAt,
      status: "completed",
      results,
      summary,
      regression,
    };

    // Save run results
    await this.saveRun(run);

    return run;
  }

  private async evaluateCase(
    testCase: GoldenTestCase,
    config: EvalConfig
  ): Promise<EvalCaseResult> {
    const startTime = Date.now();
    let actualAnswer: string;

    // Call agent with retry
    let lastError: Error | undefined;
    for (let attempt = 0; attempt < config.retries; attempt++) {
      try {
        actualAnswer = await Promise.race([
          this.agentFn(testCase.question),
          new Promise<string>((_, reject) =>
            setTimeout(() => reject(new Error("Timeout")), config.timeoutMs)
          ),
        ]);
        break;
      } catch (error) {
        lastError = error as Error;
        if (attempt < config.retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    if (!actualAnswer!) {
      return {
        testCaseId: testCase.id,
        question: testCase.question,
        expectedAnswer: testCase.expectedAnswer,
        actualAnswer: "",
        metrics: {},
        passed: false,
        latencyMs: Date.now() - startTime,
        tokenUsage: { input: 0, output: 0 },
        error: lastError?.message || "Unknown error",
      };
    }

    const latencyMs = Date.now() - startTime;

    // Run all configured metrics
    const metrics: Record<string, number> = {};
    for (const metricConfig of config.metrics) {
      const evaluator = this.metricEvaluators[metricConfig.type];
      if (evaluator) {
        try {
          metrics[metricConfig.name] = await evaluator(
            testCase.question,
            testCase.expectedAnswer,
            actualAnswer,
            testCase.context
          );
        } catch {
          metrics[metricConfig.name] = 0;
        }
      }
    }

    // Determine pass/fail based on thresholds
    let passed = true;
    for (const [metric, threshold] of Object.entries(config.thresholds)) {
      if (metrics[metric] !== undefined && metrics[metric] < threshold) {
        passed = false;
        break;
      }
    }

    return {
      testCaseId: testCase.id,
      question: testCase.question,
      expectedAnswer: testCase.expectedAnswer,
      actualAnswer,
      metrics,
      passed,
      latencyMs,
      tokenUsage: { input: 0, output: 0 }, // Populate from API response in production
    };
  }

  private computeSummary(
    results: EvalCaseResult[],
    dataset: GoldenDataset
  ): EvalSummary {
    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed && !r.error).length;
    const errored = results.filter((r) => !!r.error).length;

    // Average metrics
    const metricAverages: Record<string, number> = {};
    const metricNames = new Set<string>();
    for (const r of results) {
      for (const name of Object.keys(r.metrics)) metricNames.add(name);
    }
    for (const name of metricNames) {
      const values = results.filter((r) => r.metrics[name] !== undefined).map((r) => r.metrics[name]);
      metricAverages[name] = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    }

    // Overall score: weighted average of all metrics
    const overallScore =
      Object.values(metricAverages).reduce((a, b) => a + b, 0) /
      Math.max(Object.values(metricAverages).length, 1);

    // By category
    const byCategory: Record<string, { total: number; passed: number; score: number }> = {};
    for (const r of results) {
      const tc = dataset.cases.find((c) => c.id === r.testCaseId);
      const cat = tc?.category || "unknown";
      if (!byCategory[cat]) byCategory[cat] = { total: 0, passed: 0, score: 0 };
      byCategory[cat].total++;
      if (r.passed) byCategory[cat].passed++;
      const caseScore =
        Object.values(r.metrics).length > 0
          ? Object.values(r.metrics).reduce((a, b) => a + b, 0) / Object.values(r.metrics).length
          : 0;
      byCategory[cat].score += caseScore;
    }
    for (const cat of Object.values(byCategory)) {
      cat.score = cat.total > 0 ? cat.score / cat.total : 0;
    }

    // By difficulty
    const byDifficulty: Record<string, { total: number; passed: number; score: number }> = {};
    for (const r of results) {
      const tc = dataset.cases.find((c) => c.id === r.testCaseId);
      const diff = tc?.difficulty || "unknown";
      if (!byDifficulty[diff]) byDifficulty[diff] = { total: 0, passed: 0, score: 0 };
      byDifficulty[diff].total++;
      if (r.passed) byDifficulty[diff].passed++;
      const caseScore =
        Object.values(r.metrics).length > 0
          ? Object.values(r.metrics).reduce((a, b) => a + b, 0) / Object.values(r.metrics).length
          : 0;
      byDifficulty[diff].score += caseScore;
    }
    for (const d of Object.values(byDifficulty)) {
      d.score = d.total > 0 ? d.score / d.total : 0;
    }

    const totalLatencyMs = results.reduce((sum, r) => sum + r.latencyMs, 0);
    const totalTokens = results.reduce(
      (sum, r) => sum + r.tokenUsage.input + r.tokenUsage.output,
      0
    );

    return {
      totalCases: results.length,
      passed,
      failed,
      errored,
      overallScore,
      metricAverages,
      byCategory,
      byDifficulty,
      totalLatencyMs,
      averageLatencyMs: totalLatencyMs / Math.max(results.length, 1),
      totalTokens,
      estimatedCost: totalTokens * 0.000003, // Rough estimate
    };
  }

  private detectRegressions(
    current: EvalSummary,
    baseline: EvalSummary,
    thresholds: Record<string, number>,
    baselineRunId: string
  ): RegressionReport {
    const regressions: Regression[] = [];
    const improvements: Improvement[] = [];

    // Check each metric for regression
    for (const [metric, baselineValue] of Object.entries(baseline.metricAverages)) {
      const currentValue = current.metricAverages[metric];
      if (currentValue === undefined) continue;

      const delta = currentValue - baselineValue;

      if (delta < -0.05) {
        // More than 5% drop
        regressions.push({
          metric,
          category: null,
          baseline: baselineValue,
          current: currentValue,
          delta,
          severity: delta < -0.1 ? "critical" : "warning",
        });
      } else if (delta > 0.05) {
        improvements.push({
          metric,
          category: null,
          baseline: baselineValue,
          current: currentValue,
          delta,
        });
      }
    }

    // Check per-category regressions
    for (const [category, baselineStats] of Object.entries(baseline.byCategory)) {
      const currentStats = current.byCategory[category];
      if (!currentStats) continue;

      const delta = currentStats.score - baselineStats.score;
      if (delta < -0.1) {
        regressions.push({
          metric: "overall_score",
          category,
          baseline: baselineStats.score,
          current: currentStats.score,
          delta,
          severity: delta < -0.15 ? "critical" : "warning",
        });
      }
    }

    const hasCritical = regressions.some((r) => r.severity === "critical");
    const hasWarning = regressions.some((r) => r.severity === "warning");

    const verdict: "PASS" | "FAIL" | "WARN" = hasCritical
      ? "FAIL"
      : hasWarning
        ? "WARN"
        : "PASS";

    const summary = hasCritical
      ? `CRITICAL: ${regressions.filter((r) => r.severity === "critical").length} critical regressions detected`
      : hasWarning
        ? `WARNING: ${regressions.length} regressions detected (non-critical)`
        : `PASS: No regressions detected. ${improvements.length} improvements found.`;

    return { baselineRunId, regressions, improvements, verdict, summary };
  }

  async saveRun(run: EvalRun): Promise<void> {
    const filePath = path.join(
      this.datasetManager["storagePath"],
      "runs",
      `${run.id}.json`
    );
    await fs.writeFile(filePath, JSON.stringify(run, null, 2));
  }

  async saveAsBaseline(runId: string, configName: string): Promise<void> {
    const runPath = path.join(
      this.datasetManager["storagePath"],
      "runs",
      `${runId}.json`
    );
    const baselinePath = path.join(
      this.datasetManager["storagePath"],
      "baselines",
      `${configName}.json`
    );
    await fs.copyFile(runPath, baselinePath);
    console.log(`Saved run ${runId} as baseline for config "${configName}"`);
  }

  async loadBaseline(configName: string): Promise<EvalRun | null> {
    try {
      const filePath = path.join(
        this.datasetManager["storagePath"],
        "baselines",
        `${configName}.json`
      );
      const data = await fs.readFile(filePath, "utf-8");
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
}

// ─── Report Generator ────────────────────────────────────────────────────────

function printEvalReport(run: EvalRun): void {
  const s = run.summary;

  console.log("\n" + "=".repeat(70));
  console.log(`EVALUATION REPORT: ${run.configName}`);
  console.log("=".repeat(70));
  console.log(`Run ID: ${run.id}`);
  console.log(`Dataset: ${run.datasetId} v${run.datasetVersion}`);
  console.log(`Started: ${run.startedAt}`);
  console.log(`Completed: ${run.completedAt}`);
  console.log(
    `Duration: ${((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000).toFixed(1)}s`
  );

  console.log(`\nRESULTS`);
  console.log(`  Total: ${s.totalCases} | Passed: ${s.passed} | Failed: ${s.failed} | Errors: ${s.errored}`);
  console.log(`  Overall Score: ${(s.overallScore * 100).toFixed(1)}%`);
  console.log(`  Pass Rate: ${((s.passed / s.totalCases) * 100).toFixed(1)}%`);

  console.log(`\nMETRICS`);
  for (const [metric, value] of Object.entries(s.metricAverages)) {
    console.log(`  ${metric}: ${(value * 100).toFixed(1)}%`);
  }

  console.log(`\nBY CATEGORY`);
  for (const [cat, stats] of Object.entries(s.byCategory)) {
    console.log(
      `  ${cat}: ${(stats.score * 100).toFixed(1)}% (${stats.passed}/${stats.total} passed)`
    );
  }

  console.log(`\nBY DIFFICULTY`);
  for (const [diff, stats] of Object.entries(s.byDifficulty)) {
    console.log(
      `  ${diff}: ${(stats.score * 100).toFixed(1)}% (${stats.passed}/${stats.total} passed)`
    );
  }

  console.log(`\nPERFORMANCE`);
  console.log(`  Avg Latency: ${s.averageLatencyMs.toFixed(0)}ms`);
  console.log(`  Total Latency: ${(s.totalLatencyMs / 1000).toFixed(1)}s`);
  console.log(`  Estimated Cost: $${s.estimatedCost.toFixed(4)}`);

  if (run.regression) {
    const r = run.regression;
    console.log(`\nREGRESSION DETECTION`);
    console.log(`  Baseline: ${r.baselineRunId}`);
    console.log(`  Verdict: ${r.verdict}`);
    console.log(`  ${r.summary}`);

    if (r.regressions.length > 0) {
      console.log(`\n  Regressions:`);
      for (const reg of r.regressions) {
        const scope = reg.category ? ` [${reg.category}]` : "";
        console.log(
          `    [${reg.severity.toUpperCase()}] ${reg.metric}${scope}: ` +
            `${(reg.baseline * 100).toFixed(1)}% -> ${(reg.current * 100).toFixed(1)}% ` +
            `(${(reg.delta * 100).toFixed(1)}%)`
        );
      }
    }

    if (r.improvements.length > 0) {
      console.log(`\n  Improvements:`);
      for (const imp of r.improvements) {
        const scope = imp.category ? ` [${imp.category}]` : "";
        console.log(
          `    ${imp.metric}${scope}: ` +
            `${(imp.baseline * 100).toFixed(1)}% -> ${(imp.current * 100).toFixed(1)}% ` +
            `(+${(imp.delta * 100).toFixed(1)}%)`
        );
      }
    }
  }

  // Show top failures
  const failures = run.results.filter((r) => !r.passed).slice(0, 5);
  if (failures.length > 0) {
    console.log(`\nTOP FAILURES (showing ${failures.length})`);
    for (const f of failures) {
      console.log(`\n  ${f.testCaseId}: "${f.question.substring(0, 60)}..."`);
      for (const [metric, value] of Object.entries(f.metrics)) {
        console.log(`    ${metric}: ${(value * 100).toFixed(1)}%`);
      }
      if (f.error) {
        console.log(`    ERROR: ${f.error}`);
      }
    }
  }
}

// ─── CI/CD Integration ───────────────────────────────────────────────────────

async function ciEvalGate(
  run: EvalRun,
  thresholds: Record<string, number>
): Promise<{ passed: boolean; exitCode: number; message: string }> {
  const failures: string[] = [];

  // Check metric thresholds
  for (const [metric, threshold] of Object.entries(thresholds)) {
    const actual = run.summary.metricAverages[metric];
    if (actual !== undefined && actual < threshold) {
      failures.push(
        `${metric}: ${(actual * 100).toFixed(1)}% < ${(threshold * 100).toFixed(1)}% threshold`
      );
    }
  }

  // Check regression verdict
  if (run.regression?.verdict === "FAIL") {
    failures.push(`Regression detected: ${run.regression.summary}`);
  }

  if (failures.length > 0) {
    return {
      passed: false,
      exitCode: 1,
      message: `EVAL GATE FAILED:\n${failures.map((f) => `  - ${f}`).join("\n")}`,
    };
  }

  return {
    passed: true,
    exitCode: 0,
    message: `EVAL GATE PASSED: All metrics meet thresholds. Overall score: ${(run.summary.overallScore * 100).toFixed(1)}%`,
  };
}

// ─── Utility Functions ───────────────────────────────────────────────────────

async function getEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, nA = 0, nB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    nA += a[i] * a[i];
    nB += b[i] * b[i];
  }
  return dot / (Math.sqrt(nA) * Math.sqrt(nB));
}

function tokenF1(expected: string, actual: string): number {
  const expTokens = new Set(expected.toLowerCase().split(/\s+/));
  const actTokens = new Set(actual.toLowerCase().split(/\s+/));
  let overlap = 0;
  for (const t of actTokens) if (expTokens.has(t)) overlap++;
  if (overlap === 0) return 0;
  const p = overlap / actTokens.size;
  const r = overlap / expTokens.size;
  return (2 * p * r) / (p + r);
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// ─── Main Example ────────────────────────────────────────────────────────────

async function main() {
  // Initialize
  const datasetManager = new GoldenDatasetManager("./eval-data");
  await datasetManager.initialize();

  // Create a golden dataset
  const dataset = await datasetManager.createDataset(
    "customer-support-v1",
    "Golden test set for customer support Q&A agent",
    [
      {
        question: "What is the maximum file upload size?",
        expectedAnswer: "10MB for free plans, 100MB for pro plans.",
        category: "product",
        difficulty: "easy",
        tags: ["upload", "limits"],
        metadata: {},
      },
      {
        question: "How do I cancel my subscription?",
        expectedAnswer:
          "Go to Settings > Billing > Cancel Subscription. Your data will be retained for 30 days.",
        category: "billing",
        difficulty: "easy",
        tags: ["billing", "cancel"],
        metadata: {},
      },
      // ... add 50-500+ test cases in production
    ]
  );

  // Define eval config
  const config: EvalConfig = {
    name: "support-agent-eval",
    datasetId: dataset.id,
    metrics: [
      { name: "accuracy", type: "accuracy", weight: 0.4 },
      { name: "relevance", type: "relevance", weight: 0.3 },
      { name: "completeness", type: "custom", weight: 0.3 },
    ],
    thresholds: {
      accuracy: 0.8,
      relevance: 0.7,
      completeness: 0.7,
    },
    parallelism: 3,
    retries: 2,
    timeoutMs: 30000,
  };

  // Define the agent under test
  const agent = async (question: string): Promise<string> => {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You are a customer support agent. Answer concisely and accurately.",
        },
        { role: "user", content: question },
      ],
      temperature: 0,
    });
    return response.choices[0].message.content || "";
  };

  // Run evaluation
  const runner = new EvalRunner(datasetManager, agent);
  const run = await runner.run(config);

  // Print report
  printEvalReport(run);

  // Save as baseline (first time) or check CI gate
  const baseline = await runner.loadBaseline(config.name);
  if (!baseline) {
    await runner.saveAsBaseline(run.id, config.name);
    console.log("\nFirst run saved as baseline.");
  }

  // CI/CD gate check
  const gate = await ciEvalGate(run, config.thresholds);
  console.log(`\n${gate.message}`);
  process.exit(gate.exitCode);
}

main().catch(console.error);
```

---

## 12. Projects

### Mini Project: Build Eval Suite for a Q&A Chatbot

**Objective:** Create a comprehensive evaluation suite for a customer support Q&A chatbot with
50 test cases, multiple metrics, and automated reporting.

**Requirements:**

1. **Golden Dataset (50 cases):**
   - 15 easy questions (single fact lookup)
   - 20 medium questions (require synthesis of multiple facts)
   - 15 hard questions (multi-hop reasoning, edge cases, ambiguity)
   - Cover at least 5 categories (billing, technical, account, product, policy)
   - Include 5 adversarial cases (out-of-scope, contradictory, ambiguous)

2. **Metrics:**
   - Accuracy (semantic similarity + F1)
   - Relevance (LLM-as-judge)
   - Latency (p50, p90, p99)
   - Pass/fail rate per category

3. **Reporting:**
   - Overall accuracy with confidence interval
   - Per-category breakdown
   - Per-difficulty breakdown
   - Top 10 failure analysis with root cause
   - Latency distribution

4. **Automation:**
   - Single command to run full suite: `npm run eval`
   - Exit code 1 if accuracy < 80%
   - JSON report output for CI integration

**Deliverables:**
- `eval/dataset.json` -- golden test set
- `eval/runner.ts` -- evaluation runner
- `eval/metrics.ts` -- metric implementations
- `eval/report.ts` -- report generator
- `eval/README.md` -- documentation

**Estimated Time:** 8-12 hours

---

### Medium Project: RAG Evaluation Pipeline

**Objective:** Build a RAG evaluation pipeline that measures retrieval quality, generation
faithfulness, and end-to-end correctness. Include both automated metrics and a human review
workflow.

**Requirements:**

1. **RAG System Under Test:**
   - Simple RAG pipeline (chunk documents, embed, retrieve, generate)
   - Use a real document corpus (product docs, knowledge base, etc.)
   - At least 100 documents in the corpus

2. **Retrieval Evaluation:**
   - Precision@K (K=3, 5, 10)
   - Recall@K
   - MRR
   - Hit Rate
   - Requires manual annotation of relevant documents per query

3. **Generation Evaluation:**
   - Faithfulness (RAGAS-style claim verification)
   - Answer Relevance
   - Hallucination Rate
   - Citation Accuracy (if citations are used)

4. **End-to-End Evaluation:**
   - Answer Correctness (vs reference answers)
   - Context Utilization (are retrieved docs actually used?)
   - Failure Mode Analysis (why does the system fail?)

5. **Human Review Workflow:**
   - Web UI for human annotators to review flagged cases
   - Annotation guidelines with examples
   - Inter-annotator agreement tracking
   - Queue management (prioritize uncertain cases)

6. **Experimentation:**
   - Compare at least 3 configurations:
     - Different chunk sizes (256, 512, 1024 tokens)
     - Different embedding models
     - Different retrieval strategies (dense, hybrid)
   - Statistical comparison with confidence intervals
   - Visualization of results

**Deliverables:**
- RAG pipeline with configurable parameters
- Evaluation framework with all metrics above
- Golden dataset with 100+ annotated test cases
- Human review web interface
- Experiment comparison report
- Documentation

**Estimated Time:** 25-35 hours

---

### Advanced Project: Full Eval Platform with CI/CD Integration

**Objective:** Build a production-grade evaluation platform that integrates into a CI/CD pipeline,
provides dashboards for tracking quality over time, and detects quality drift in production.

**Requirements:**

1. **Eval Platform Core:**
   - Golden dataset management (CRUD, versioning, import/export)
   - Configurable eval pipelines (metrics, thresholds, parallelism)
   - Multi-run statistical analysis with confidence intervals
   - Baseline management and regression detection
   - Cost tracking and optimization recommendations

2. **CI/CD Integration:**
   - GitHub Actions workflow for automated eval on PR
   - PR comment with eval report summary
   - Merge blocking on eval failure
   - Tiered evaluation (smoke test on commit, full eval on PR, extended on release)
   - Eval result caching (do not re-evaluate unchanged configurations)

3. **Dashboard:**
   - Real-time eval results visualization
   - Historical trend tracking (accuracy over time, per-category trends)
   - Regression alerts with Slack/email notification
   - Cost tracking dashboard
   - Comparison view for A/B testing results

4. **Production Monitoring:**
   - Sample production queries and evaluate in real-time
   - Drift detection (input distribution shift, output quality degradation)
   - Automated alerts when quality drops below thresholds
   - Feedback loop: production failures auto-added to golden dataset

5. **Advanced Metrics:**
   - LLM-as-judge with position bias mitigation
   - Pairwise model comparison with statistical significance
   - Hallucination detection pipeline
   - Safety evaluation (toxicity, bias, PII leakage)
   - Custom metric plugin system

**Architecture:**

```
EVAL PLATFORM ARCHITECTURE

  +-------------------+     +-------------------+     +-------------------+
  | GitHub Actions    |     | Eval API          |     | Dashboard         |
  | (CI/CD trigger)   |---->| (Express server)  |<----| (React app)       |
  +-------------------+     +--------+----------+     +-------------------+
                                     |
                            +--------+----------+
                            |                   |
                   +--------+----+    +---------+-------+
                   | Eval Engine |    | Dataset Manager  |
                   | (runners,   |    | (CRUD, version,  |
                   |  metrics)   |    |  import/export)  |
                   +--------+----+    +---------+-------+
                            |                   |
                   +--------+-------------------+-------+
                   |                                    |
              +----+-----+    +----------+    +--------+----+
              | PostgreSQL|    | Redis    |    | S3/MinIO    |
              | (results) |    | (cache)  |    | (datasets)  |
              +-----------+    +----------+    +-------------+
```

**Deliverables:**
- Eval API server (Express/Fastify)
- Eval engine with all metrics
- Dashboard web app (React)
- GitHub Actions workflow
- Production monitoring agent
- Docker Compose for local development
- Comprehensive documentation
- Demo video showing end-to-end flow

**Estimated Time:** 50-70 hours

---

## 13. Interview Questions

### Conceptual Questions

**Q1: Why can you not just use unit tests for AI systems? What makes AI evaluation
fundamentally different from traditional software testing?**

Strong answer: Traditional tests are deterministic -- `add(2,3)` always returns 5. AI outputs
are stochastic -- the same prompt can produce different outputs. This means: (1) You need
statistical thinking, not pass/fail. You need enough examples (50+) to draw conclusions, and
you should report confidence intervals, not point estimates. (2) You need fuzzy matching --
you cannot check exact string equality. You need semantic similarity, rubric scoring, or
LLM-as-judge. (3) You need multiple runs for critical evals. A single run tells you what
happened once, not what typically happens. (4) Coverage is harder to define. In traditional
software, code coverage is measurable. In AI, "eval coverage" means covering edge cases,
categories, and difficulty levels in your test set -- much harder to quantify.

**Q2: Explain the RAGAS framework. What are the four core metrics and why do they matter?**

Strong answer: RAGAS evaluates RAG systems on four dimensions: (1) Faithfulness -- is the
generated answer grounded in the retrieved context? Critical for preventing hallucination.
Measured by decomposing the answer into claims and verifying each against the context.
(2) Answer Relevance -- does the answer address the question? Measured by generating
questions from the answer and comparing to the original. (3) Context Precision -- are the
relevant documents ranked higher in the retrieval results? Measured by evaluating relevance
at each rank position. (4) Context Recall -- does the retrieved context contain all the
information needed? Measured by checking what fraction of the reference answer's facts
appear in the context. These four metrics cover both retrieval quality (precision, recall)
and generation quality (faithfulness, relevance), which is essential because RAG failures
can originate in either stage.

**Q3: What are the known biases in LLM-as-judge evaluation, and how do you mitigate each one?**

Strong answer: Four main biases: (1) Verbosity bias -- judges prefer longer answers. Mitigate
with explicit rubric dimensions for conciseness and examples where shorter answers score
higher. (2) Position bias -- judges prefer whichever response is presented first. Mitigate
by running each comparison twice with swapped positions, only counting when both orderings
agree. (3) Self-preference bias -- GPT-4 rates GPT-4 outputs higher. Mitigate by using a
different model family as judge than the model being evaluated. (4) Style bias -- judges
prefer formatted/bulleted responses. Mitigate by instructing the judge to evaluate content,
not formatting. Additionally, always use structured output to get consistent scoring, and
calibrate the judge against human ratings on a held-out set.

**Q4: How would you design an evaluation pipeline for a production customer support chatbot
that handles 10,000 queries per day?**

Strong answer: Tiered approach: (1) Pre-deployment: golden test set of 200+ questions across
all categories and difficulty levels, run on every PR with accuracy, faithfulness, and
latency thresholds gating deployment. (2) Canary evaluation: deploy to 5% of traffic first,
run automated eval on a sample of responses in real-time, compare against baseline metrics.
(3) Production monitoring: sample 1-2% of production queries, evaluate with LLM-as-judge
for quality, track metrics over time, alert on drift. (4) Feedback loop: customer thumbs
up/down, support agent corrections, and escalations feed back into the golden test set.
(5) Human review: weekly review of the worst 50 responses, quarterly review and update of
the golden test set. Cost management: use a cheaper model (GPT-4o-mini) for LLM-as-judge
on high-volume production sampling, save GPT-4o for pre-deployment evaluation.

**Q5: What is the difference between reference-based and reference-free evaluation? When
would you use each?**

Strong answer: Reference-based evaluation compares output against a known-correct answer
using metrics like exact match, F1, semantic similarity, or BERTScore. Use for factoid Q&A,
classification, entity extraction -- any task with a deterministic correct answer. Pros:
objective, reproducible, fast. Cons: requires creating reference answers (expensive), cannot
evaluate open-ended tasks. Reference-free evaluation assesses quality without a reference
using LLM-as-judge, rubric scoring, or human evaluation. Use for open-ended generation,
creative writing, summarization, conversation. Pros: works for any task, captures subjective
quality. Cons: introduces judge biases, less reproducible, more expensive. In practice, use
both: reference-based for factual dimensions, reference-free (LLM-as-judge with rubrics)
for quality dimensions.

**Q6: How do you handle non-determinism in AI evaluation? If running the same eval twice
gives different results, how do you know if a change actually improved performance?**

Strong answer: Three strategies: (1) Temperature zero -- for reproducible evaluation, set
temperature to 0. This makes outputs mostly deterministic (still some variation from
sampling at equal logits, but much less). (2) Multi-run averaging -- run each eval case
3-5 times and report the mean with standard deviation. Use confidence intervals to determine
if changes are statistically significant. (3) Statistical significance testing -- use a sign
test or paired t-test to compare two configurations. A change from 85% to 87% might not be
significant with 50 test cases but could be with 500. Always report sample size alongside
metrics. (4) Larger test sets -- more test cases reduce the impact of per-case variance on
aggregate metrics.

**Q7: Explain the concept of eval coverage. How do you know your evaluation is comprehensive
enough?**

Strong answer: Eval coverage is the AI equivalent of code coverage -- how well your test set
represents the space of possible inputs. Measure it along: (1) Category coverage -- do you
have test cases for every topic your agent handles? If 30% of production queries are billing
but 5% of your test set is billing, you have a coverage gap. (2) Difficulty coverage -- do
you test easy, medium, and hard questions? Most teams over-index on easy questions because
they are easier to create. (3) Edge case coverage -- do you test adversarial inputs, out-of-
scope requests, ambiguous queries, multi-hop reasoning? These are where failures concentrate.
(4) Distribution match -- does your test set distribution match production? Analyze production
query logs to verify. (5) Failure mode coverage -- for each known failure mode (hallucination,
wrong tool, missed context), do you have test cases that specifically target it?

**Q8: What is hallucination detection, and what are the main approaches?**

Strong answer: Hallucination is when a model generates confident, fluent, incorrect information.
Four types: factual (wrong facts), faithfulness (not grounded in context), instruction
(deviates from format/constraints), and intrinsic (self-contradictory). Detection approaches:
(1) Claim decomposition -- break output into atomic claims, verify each against source
material. Most thorough but expensive. (2) Self-consistency -- generate multiple outputs,
flag inconsistencies. Detects unreliable answers but misses consistently wrong ones.
(3) NLI-based -- use natural language inference model to check if context entails each claim.
Fast and scalable. (4) Source attribution -- require citations, verify them. Simple and
effective for RAG systems. (5) Cross-reference -- check claims against multiple sources.
Most reliable but most expensive. In practice, combine NLI for speed with claim decomposition
for flagged cases.

**Q9: How would you evaluate a multi-agent system where agents collaborate to complete tasks?**

Strong answer: Multi-agent evaluation has unique challenges: (1) Trajectory evaluation --
not just the final answer but the collaboration process. Did agents delegate tasks
appropriately? Were handoffs clean? Did agents get stuck in loops? (2) Per-agent metrics --
evaluate each agent individually on its specialized tasks, then evaluate the system as a
whole. A bad routing agent can make good specialist agents fail. (3) Communication quality --
did agents share relevant context? Were instructions clear? Was information lost in handoffs?
(4) Efficiency -- could the task have been completed with fewer agent turns? Did agents
duplicate work? (5) Failure attribution -- when the system fails, which agent caused it?
This requires tracing through the entire interaction. (6) Emergent behavior -- multi-agent
systems exhibit behaviors not predicted by individual agent testing. You need end-to-end
evaluation on realistic scenarios, not just unit testing each agent.

**Q10: What metrics would you track for an AI agent in production, and how would you set up
alerting?**

Strong answer: Track: (1) Quality metrics -- accuracy on sampled production queries, evaluated
by LLM-as-judge or customer feedback. Alert if accuracy drops below threshold. (2) Safety
metrics -- hallucination rate, toxicity, PII leakage. Alert immediately on any PII leak.
(3) Operational metrics -- latency (p50, p90, p99), error rate, timeout rate. Alert on
latency spikes. (4) Business metrics -- task completion rate, user satisfaction (CSAT),
escalation rate to human agents. (5) Cost metrics -- cost per query, total daily cost,
token usage. Alert if cost exceeds budget. (6) Distribution metrics -- input query
distribution shift (are users asking new types of questions?), output distribution shift
(are responses changing character?). Alert on significant drift. Set up: Grafana dashboard
for real-time visualization, PagerDuty for critical alerts (PII, errors), Slack for warnings
(quality drift, cost spikes). Run automated eval sample every hour on production traffic.

**Q11: Compare building a custom eval framework versus using an existing tool like DeepEval
or LangSmith. When would you choose each?**

Strong answer: Existing tools when: (1) You use the associated framework (LangSmith for
LangChain, DeepEval for general). (2) You need built-in metrics that match your use case.
(3) You want fast setup -- these tools take hours, not weeks. (4) You want dashboards and
collaboration features out of the box. Custom framework when: (1) Your metrics are domain-
specific and not covered by existing tools. (2) You need full control over the eval pipeline
(custom scoring, special preprocessing). (3) You have privacy constraints that prevent
sending data to third-party services. (4) Your system architecture does not fit existing tool
assumptions. (5) You need tight CI/CD integration with custom gates. In practice, many teams
start with an existing tool for speed, then migrate to custom as their needs become more
specific. The danger of building custom is underestimating the effort -- a production eval
framework is a significant software project.

**Q12: Explain how you would implement a CI/CD eval gate for an AI system. What thresholds
would you set and why?**

Strong answer: Implementation: (1) Eval dataset stored in git alongside code, versioned
together. (2) CI script (GitHub Actions/CircleCI) runs eval suite on PR. (3) Script outputs
structured JSON with metrics. (4) Gate logic compares metrics against thresholds and baseline.
(5) PR comment shows eval report with metric deltas. (6) Merge blocked if any threshold
fails. Thresholds depend on the application: for a customer-facing medical Q&A bot, accuracy
threshold might be 95% and hallucination threshold 0.5%. For an internal summarization tool,
accuracy might be 80% and latency under 5 seconds. Key principle: thresholds should be
evidence-based, not aspirational. Start by measuring current performance, set thresholds
slightly below current (to avoid false blocks), then ratchet up as the system improves.
Always have a "regression" threshold separate from "absolute" threshold -- even if absolute
accuracy is above the bar, a 5% drop from baseline should trigger review.

---

## 14. Common Mistakes

### Mistake 1: Evaluating with Too Few Examples

**The mistake:** Running 5-10 test cases and concluding the system works. With so few examples,
you cannot detect category-specific failures, your metrics have no statistical significance,
and a single unusual result skews everything.

**Why it happens:** Creating test cases with reference answers is tedious. Teams want to start
building, not spend days writing test data.

**The fix:** Start with 50 minimum. Use LLM generation to bootstrap: generate 200 candidate
test cases, then have a human review and correct 50 of the best ones. This takes hours, not
days. Augment over time by adding production failures to the dataset.

### Mistake 2: Only Evaluating the Happy Path

**The mistake:** All test cases are clear, well-formed questions with obvious answers. No edge
cases, no adversarial inputs, no out-of-scope requests. The system looks great on eval and
falls apart in production.

**Why it happens:** Happy path cases are easier to create. Teams unconsciously create test
cases that match how they expect the system to be used, not how it actually gets used.

**The fix:** Deliberately include at least 20% adversarial and edge cases: ambiguous questions,
questions with typos, questions that require information not in the context, questions that
test the boundaries of the agent's scope, inputs in unexpected formats.

### Mistake 3: Using Exact Match for Open-Ended Evaluation

**The mistake:** Comparing agent output to reference answer with string equality. "The API
rate limit is 100 requests per minute" and "Rate limit: 100 req/min for the API" are the
same answer but fail exact match.

**Why it happens:** Exact match is the simplest metric to implement. Teams start with it
intending to upgrade later, then never do.

**The fix:** Use semantic similarity as a baseline (embedding cosine similarity > 0.8 is
typically a match). Layer on F1 score for token overlap. Use LLM-as-judge for subjective
dimensions. Reserve exact match only for classification labels and structured outputs.

### Mistake 4: Ignoring Evaluation Cost

**The mistake:** Building an eval pipeline that costs $50 per run because it uses GPT-4 for
every metric on every test case. Teams run it once, see the bill, and stop evaluating.

**Why it happens:** During development, cost seems minor. But running evals on every PR, every
day, adds up fast.

**The fix:** Tier your evaluation. Use cheap metrics (exact match, F1, embeddings) for the
majority of evaluation. Use LLM-as-judge only for cases that need it (open-ended questions,
faithfulness checking). Use GPT-4o-mini instead of GPT-4o for judge evaluations when possible
-- it is 10x cheaper and often good enough.

### Mistake 5: Not Tracking Regressions

**The mistake:** Running eval once, getting good numbers, and never running it again. Six months
later, the system has silently degraded because of prompt changes, model updates, and data
drift.

**Why it happens:** Setting up regression tracking requires saving baselines, comparing runs,
and integrating into CI/CD. It is infrastructure work that feels separate from product work.

**The fix:** From day one, save every eval run with a timestamp and configuration hash. Compare
each new run against the previous baseline. Automate this in CI. A 2% accuracy drop is a
signal. A 5% drop is a blocker. Set up alerts for production metric drift.

### Mistake 6: Evaluating the Wrong Thing

**The mistake:** Optimizing for accuracy when the real business metric is user satisfaction.
A system that gives perfect but verbose answers scores well on accuracy but poorly on user
experience. Conversely, optimizing for conciseness might hurt completeness.

**Why it happens:** Accuracy is easy to measure. Business impact is hard to measure. Teams
optimize what they can measure, not what matters.

**The fix:** Start from business goals and work backward. If the business goal is "reduce
support ticket volume by 30%," the eval metrics should include: did the answer resolve the
issue (task completion), was the answer clear enough for a non-technical user (helpfulness),
did the user need to follow up (completeness). Map every eval metric to a business outcome.

### Mistake 7: Treating Evaluation as a One-Time Activity

**The mistake:** Building an eval suite during development, then never updating it. New features
get shipped without corresponding test cases. The golden dataset becomes stale as product
documentation changes.

**Why it happens:** The initial eval push is driven by launch pressure. Post-launch, the team
moves on to new features. Nobody owns eval maintenance.

**The fix:** Assign eval ownership. Every new feature requires corresponding eval cases (just
like every feature requires tests). Quarterly review of the golden dataset to remove stale
cases and add new ones. Automated checks for dataset freshness.

---

## 15. Production Considerations

### Cost Management

Evaluation itself costs money. A full eval suite with 200 test cases using GPT-4o-as-judge
costs roughly $5-15 per run. Running this on every PR (say, 20 PRs per week) costs $400-1200
per month just for evaluation. Strategies:

1. **Tiered evaluation:** Smoke tests (cheap metrics, 20 cases) on every commit. Full eval
   (expensive metrics, 200 cases) on PR merge. Extended eval (all cases, multi-run) before
   release.
2. **Caching:** Cache eval results for unchanged configurations. If the prompt did not change,
   retrieval eval results are still valid.
3. **Cheaper judge models:** Use GPT-4o-mini for judge evaluation during development, GPT-4o
   only for release evaluations.
4. **Selective evaluation:** Only re-evaluate categories affected by the change. A retrieval
   config change does not require re-evaluating generation quality.

### Dataset Maintenance

Golden datasets degrade over time:

- **Product changes:** New features, updated policies, changed pricing. Reference answers
  become incorrect.
- **Distribution shift:** Users start asking different types of questions. Your test set no
  longer represents reality.
- **Coverage gaps:** New failure modes discovered in production that are not in the test set.

Maintenance schedule:
- Weekly: Add production failures to the dataset
- Monthly: Check for stale reference answers
- Quarterly: Full dataset review and refresh
- Per-release: Add test cases for new features

### Scaling Evaluation

At scale (thousands of eval cases, multiple configurations, frequent runs), evaluation
infrastructure becomes a significant system:

- **Parallel execution:** Run eval cases in parallel with configurable concurrency. Watch for
  rate limits.
- **Result storage:** Store all eval runs in a database (PostgreSQL, DynamoDB) for historical
  analysis.
- **Distributed execution:** For very large eval suites, distribute across multiple workers.
- **Incremental evaluation:** Only re-evaluate cases affected by the change, not the entire
  dataset.

### Security and Privacy in Evaluation

Eval datasets often contain sensitive information:

- **PII in test cases:** If your golden dataset includes real customer queries, it may contain
  PII. Anonymize or use synthetic data.
- **Sending data to external services:** LLM-as-judge evaluation sends your data to the judge
  model provider. Ensure this is compliant with your data policies.
- **Dataset access control:** Golden datasets are valuable intellectual property. Control access
  and audit who modifies them.

### Evaluation for Regulated Industries

Healthcare, finance, and legal applications have additional evaluation requirements:

- **Audit trail:** Every eval run must be logged with inputs, outputs, metrics, and the model
  version used. Regulators may request these logs.
- **Human review mandate:** Some applications require human review of a percentage of outputs,
  not just automated evaluation.
- **Bias evaluation:** Evaluate for demographic bias in outputs. Does the system perform
  differently for different user groups?
- **Explainability:** Can you explain why the system produced a particular output? Evaluation
  should include tracing and attribution analysis.

---

## 16. Further Reading

### Papers

- **RAGAS: Automated Evaluation of Retrieval Augmented Generation** (2023) -- Defines the
  standard metrics for RAG evaluation. Essential reading for anyone building RAG systems.
- **Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena** (2023) -- Foundational paper
  on LLM-as-judge methodology, including bias analysis and mitigation strategies.
- **G-Eval: NLG Evaluation using GPT-4 with Chain-of-Thought** (2023) -- Demonstrates that
  LLM-based evaluation with chain-of-thought significantly improves correlation with human
  judgment.
- **FActScore: Fine-grained Atomic Evaluation of Factual Precision** (2023) -- Introduces
  claim-level factuality evaluation, the basis for modern hallucination detection.
- **TruthfulQA: Measuring How Models Mimic Human Falsehoods** (2022) -- Benchmark for
  evaluating hallucination resistance. Important for understanding what models get wrong.
- **SWE-bench: Can Language Models Resolve Real-World GitHub Issues?** (2024) -- The standard
  benchmark for evaluating coding agents on real software engineering tasks.
- **AgentBench: Evaluating LLMs as Agents** (2023) -- Comprehensive agent evaluation
  across multiple environments.

### Tools Documentation

- **LangSmith Documentation** -- https://docs.smith.langchain.com/
- **DeepEval Documentation** -- https://docs.confident-ai.com/
- **RAGAS Documentation** -- https://docs.ragas.io/
- **Arize Phoenix** -- https://docs.arize.com/phoenix/
- **Braintrust** -- https://www.braintrust.dev/docs

### Community Resources

- **Hamel Husain's Blog** -- Practical evaluation advice from industry experience. Start with
  "Your AI Product Needs Evals" and "LLM Evaluation Is Hard."
- **Shreya Shankar's Research** -- Academic research on LLM-as-judge evaluation methodology
  and production evaluation systems.
- **Eugene Yan's Blog** -- Practical guides on evaluation for production ML systems, including
  "Evaluation-Driven Development" and "LLM evaluation taxonomy."

---

## Key Takeaways

1. **Evaluation is not optional.** It is as essential to AI development as testing is to
   software development. Ship without eval, and you are flying blind.

2. **Start with a golden dataset.** 50 test cases with reference answers is the minimum
   viable evaluation. This alone will catch more bugs than any amount of manual testing.

3. **Measure what matters.** Map eval metrics to business outcomes. Accuracy is easy to
   measure but might not be the metric that drives business value.

4. **Automate everything.** Evals should run in CI/CD, not manually. Gate deployments on
   eval thresholds. Detect regressions automatically.

5. **LLM-as-judge is powerful but biased.** Use it, but mitigate verbosity bias, position
   bias, and self-preference bias. Validate against human judgment.

6. **RAG needs component-level evaluation.** Evaluate retrieval and generation independently.
   End-to-end metrics hide whether the problem is in retrieval or generation.

7. **Hallucination detection is a must.** For any user-facing system, systematically check
   for hallucinations using claim decomposition or NLI-based approaches.

8. **Evaluation is an ongoing process.** Datasets go stale, distributions shift, and new
   failure modes emerge. Budget for continuous maintenance.

9. **Cost matters.** Design your eval pipeline to be affordable enough to run on every PR.
   Use tiered evaluation and cheaper models where possible.

10. **Human evaluation is still the gold standard.** When automated metrics disagree with
    your intuition, trust the humans. Use automated metrics for speed and human review for
    ground truth calibration.
