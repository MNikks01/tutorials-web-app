# Module 2 -- LLM Fundamentals

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1 (AI Foundations), strong JavaScript/TypeScript, Node.js
> **Duration:** ~50 hours of study + projects
> **Goal:** Deeply understand how LLMs work internally, and build production-grade LLM-powered applications

---

## Table of Contents

1. [What Is an LLM](#1-what-is-an-llm)
2. [Tokens](#2-tokens)
3. [Embeddings](#3-embeddings)
4. [Context Windows](#4-context-windows)
5. [Attention Mechanism](#5-attention-mechanism)
6. [Transformer Architecture Deep Dive](#6-transformer-architecture-deep-dive)
7. [Inference](#7-inference)
8. [Fine-Tuning](#8-fine-tuning)
9. [RLHF and Alignment](#9-rlhf-and-alignment)
10. [Model Landscape 2026](#10-model-landscape-2026)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. What Is an LLM

### What It Is

A Large Language Model (LLM) is a neural network with billions of parameters that has been
trained on massive amounts of text data to predict the next token in a sequence. That is the
entire trick: next-token prediction, scaled up to an absurd degree, produces something that
can write code, answer questions, translate languages, and reason about problems.

**Web Dev Analogy:** Think of an LLM as the world's most sophisticated autocomplete. Your
phone keyboard predicts the next word based on the previous few words. An LLM does the same
thing, but it has read essentially the entire public internet, it considers the full
conversation history (not just the last 3 words), and the predictions are so good they look
like understanding.

```
Phone Autocomplete:        LLM:
"How are" --> "you"        "Explain how React's virtual DOM diffing algorithm
(trained on texts)          handles list reconciliation with keys" -->
                            (generates a detailed, accurate technical explanation)
                            (trained on the internet)
```

### Why It Matters

As a web developer building AI agents, the LLM is your core engine. Everything else --
tools, memory, planning -- is scaffolding around an LLM. If you do not understand how the
engine works, you will:

- Waste money on unnecessary API calls
- Get poor results because you do not understand prompt structure
- Build brittle systems because you do not understand failure modes
- Miss optimization opportunities (caching, batching, model selection)

### How LLMs Differ from Traditional ML

```
Traditional ML:                          LLMs:
-----------------------------------------|-----------------------------------------
Task-specific (one model per task)       | General-purpose (one model, many tasks)
Small datasets (thousands of examples)   | Massive datasets (trillions of tokens)
Feature engineering required             | Raw text in, text out
Train from scratch for each problem      | Pre-trained, then prompted or fine-tuned
Outputs: numbers, categories             | Outputs: natural language, code, anything
Deterministic (same input = same output) | Stochastic (same input can vary output)
Millisecond inference                    | Seconds of inference (token by token)
KBs to MBs in size                       | GBs to TBs in size
```

### The Training Pipeline

An LLM goes through three major training phases. Think of it like building a developer:

```
Phase 1: Pre-training          Phase 2: SFT                Phase 3: RLHF
(Read the entire internet)     (Learn to follow orders)    (Learn human preferences)
                               
Like reading every book        Like doing a bootcamp       Like getting code reviews
in every library               where you practice           from senior devs who
                               Q&A format                   tell you what is good
                                                            and what is bad

Raw text prediction -->        Instruction/response  -->   Human feedback loop
"predict next word"            pairs training               reward model training
                               
Result: knows everything       Result: can follow           Result: helpful, harmless,
but rambles incoherently       instructions                 honest responses
```

#### Phase 1: Pre-training

The model reads trillions of tokens from the internet -- books, Wikipedia, GitHub repos,
forums, academic papers. It learns by playing a game: given all the tokens so far, predict
the next token. When it guesses wrong, the error signal adjusts billions of parameters
slightly. Repeat this billions of times.

**What it learns:**
- Grammar and syntax of every language
- Facts about the world (as of training cutoff)
- Programming patterns across all languages
- Reasoning patterns, logic, math
- Writing styles, tone, format conventions

**What it costs:** Tens to hundreds of millions of dollars in compute. GPT-4 reportedly cost
over $100M to train. This is why you use APIs instead of training your own.

**Web Dev Analogy:** Pre-training is like `npm install` for the entire internet. The model
downloads and compresses all human knowledge into its weights. The "node_modules" folder
(model weights) ends up being 100GB+ instead of 500MB, but the principle is the same --
you are pulling in someone else's work so you do not have to do it yourself.

#### Phase 2: Supervised Fine-Tuning (SFT)

The pre-trained model knows everything but has no idea how to be helpful. It will just
continue any text you give it -- sometimes generating garbage, sometimes continuing with
more questions instead of answers.

SFT takes the base model and trains it on thousands of (instruction, response) pairs:

```
Instruction: "Write a Python function to reverse a string"
Response: "def reverse_string(s): return s[::-1]"

Instruction: "Explain photosynthesis to a 5-year-old"
Response: "Plants eat sunlight! They use it to turn water and air into food..."
```

**Web Dev Analogy:** SFT is like adding an Express middleware that formats raw database
responses into proper API responses. The data (knowledge) was already there, but now it
comes out in a useful format.

#### Phase 3: RLHF (Reinforcement Learning from Human Feedback)

After SFT, the model follows instructions but might still say harmful things, hallucinate
confidently, or give technically correct but unhelpful answers.

RLHF uses human raters to rank model outputs from best to worst, then trains a reward model
to predict human preferences, then uses reinforcement learning (PPO) to optimize the LLM
to produce outputs the reward model scores highly.

**Web Dev Analogy:** RLHF is like A/B testing your UI, but instead of measuring click-through
rates, you are measuring "did the human think this response was good?" and then automatically
adjusting the system to produce more responses like the winning variant.

### Architecture Overview (High Level)

```
                    LLM Architecture (Simplified)
                    
    Input Text                    Output Text
    "What is React?"              "React is a JavaScript library..."
         |                              ^
         v                              |
  +------------------+          +------------------+
  |   Tokenizer      |          |   De-tokenizer   |
  |  "What" "is"     |          |   token IDs -->  |
  |  "React" "?"     |          |   readable text  |
  +------------------+          +------------------+
         |                              ^
         v                              |
  +------------------+          +------------------+
  |   Embedding      |          |   Output Head    |
  |   Layer          |          |   (Linear +      |
  |   token --> vec  |          |    Softmax)      |
  +------------------+          +------------------+
         |                              ^
         v                              |
  +----------------------------------------------+
  |                                              |
  |          Transformer Blocks x N              |
  |   (N = 32 for 7B, 96 for 175B, etc.)       |
  |                                              |
  |   Each block contains:                       |
  |   +------------------+  +------------------+ |
  |   | Multi-Head       |  | Feed-Forward     | |
  |   | Self-Attention   |  | Network (MLP)    | |
  |   +------------------+  +------------------+ |
  |   + Layer Norm + Residual Connections        |
  |                                              |
  +----------------------------------------------+
```

### Limitations

1. **Hallucination:** LLMs generate plausible-sounding text, not necessarily true text. They
   have no internal fact-checker. They will confidently cite papers that do not exist.

2. **Knowledge Cutoff:** They only know what was in their training data. They cannot tell you
   about events after their training cutoff date.

3. **No True Reasoning:** Despite appearances, LLMs do pattern matching on a grand scale.
   They can fail at simple logic puzzles while solving complex ones, because the failure case
   was not well-represented in training data.

4. **Context Window Limits:** They can only "see" a fixed amount of text at a time. More on
   this in Section 4.

5. **Cost:** API calls cost real money. A complex agent making hundreds of calls per task
   can cost dollars per interaction.

6. **Latency:** Token-by-token generation is inherently slow. A 500-token response at 50
   tokens/second takes 10 seconds.

### Real-World Example

When you use GitHub Copilot, here is what happens:

1. Your current file, open tabs, and cursor position are collected
2. This context is formatted into a prompt
3. The prompt is sent to an LLM (Codex/GPT-4)
4. The LLM generates code token by token
5. The suggestion appears in your editor as a ghost text
6. You press Tab to accept or keep typing to reject

The LLM does not "understand" your code. It has seen millions of similar code patterns during
training and is predicting what tokens are most likely to come next given your context.

---

## 2. Tokens

### What They Are

Tokens are the fundamental units that LLMs work with. They are not words, not characters, but
something in between -- subword units that the model has learned are statistically useful.

**Web Dev Analogy:** Think of tokens like chunks in HTTP chunked transfer encoding. Instead of
sending one character at a time (inefficient) or requiring complete words (inflexible), the
system breaks data into optimally-sized pieces. Tokenization is the LLM's "chunking strategy"
for text.

```
Text:     "I love JavaScript programming"
Words:    ["I", "love", "JavaScript", "programming"]       -- 4 words
Tokens:   ["I", " love", " Java", "Script", " programming"] -- 5 tokens
Chars:    ["I", " ", "l", "o", "v", "e", ...]              -- 31 characters
```

Notice that "JavaScript" becomes two tokens: "Java" and "Script". The tokenizer learned that
these subword units appear frequently enough to be their own tokens, but "JavaScript" as a
single token would waste vocabulary space since "Java" and "Script" are useful on their own.

### Why It Matters

1. **Cost:** You pay per token. Every API call charges based on input tokens + output tokens.
   Understanding tokenization helps you estimate and optimize costs.

2. **Context Limits:** Models have maximum token limits, not word limits. A document might
   be 1,000 words but 1,400 tokens. If your limit is 4,096 tokens, you need to think in
   tokens, not words.

3. **Model Behavior:** The model processes tokens, not words. "ChatGPT" might be tokenized
   as ["Chat", "G", "PT"], which means the model sees three separate units, not one word.
   This affects how it processes names, URLs, code, and non-English text.

4. **Prompt Engineering:** Knowing token boundaries helps you write more efficient prompts.

### Tokenization Algorithms

#### Byte Pair Encoding (BPE)

BPE is the most common tokenization algorithm, used by GPT models and many others.

**How it works (step by step):**

1. Start with individual characters as your vocabulary
2. Count all adjacent character pairs in your training data
3. Merge the most frequent pair into a single new token
4. Repeat until you reach your desired vocabulary size (e.g., 50,000 tokens)

```
Training text: "low lower lowest low"

Step 0: Characters: l, o, w, e, r, s, t, (space)
Step 1: Most frequent pair: (l, o) --> merge into "lo"
        "lo w   lo w e r   lo w e s t   lo w"
Step 2: Most frequent pair: (lo, w) --> merge into "low"
        "low   low e r   low e s t   low"
Step 3: Most frequent pair: (e, r) --> merge into "er"
        "low   low er   low e s t   low"
Step 4: Most frequent pair: (e, s) --> merge into "es"
        "low   low er   low es t   low"
Step 5: Most frequent pair: (low, er) --> merge into "lower"
        "low   lower   low es t   low"
Step 6: Most frequent pair: (es, t) --> merge into "est"
        "low   lower   low est   low"
...and so on until vocabulary size is reached
```

**Web Dev Analogy:** BPE is like gzip compression for vocabulary. Just as gzip finds repeated
byte sequences and replaces them with shorter codes, BPE finds repeated character sequences
and makes them single tokens. Common words get compressed into one token, rare words get split
into multiple tokens.

#### WordPiece (used by BERT, some Google models)

Similar to BPE but uses a different merge criterion. Instead of merging the most frequent
pair, it merges the pair that maximizes the likelihood of the training data.

```
WordPiece tokenization example:
"unbelievable" --> ["un", "##believe", "##able"]

The "##" prefix indicates this token is a continuation of a word.
```

#### SentencePiece (used by Llama, T5, many multilingual models)

Treats the input as a raw byte stream, including spaces. This means it can handle any
language without pre-tokenization rules. Spaces are treated as regular characters (often
represented as a special underscore character).

```
SentencePiece tokenization:
"Hello world" --> ["_Hello", "_world"]
"I love Tokyo" --> ["_I", "_love", "_Tokyo"]

The underscore represents the space, making it language-agnostic.
```

### Token Encoding Pipeline

```
                     Token Encoding Pipeline
                     
  "Hello, I love coding in TypeScript!"
                     |
                     v
  +------------------------------------------+
  |  1. NORMALIZE                            |
  |  - Lowercase? (model-dependent)          |
  |  - Unicode normalization (NFC/NFKC)      |
  |  - Whitespace handling                   |
  +------------------------------------------+
                     |
                     v
  +------------------------------------------+
  |  2. PRE-TOKENIZE                         |
  |  - Split on whitespace/punctuation       |
  |  - ["Hello", ",", " I", " love",        |
  |     " coding", " in", " TypeScript", "!"]|
  +------------------------------------------+
                     |
                     v
  +------------------------------------------+
  |  3. APPLY BPE/WORDPIECE MERGES           |
  |  - Look up each piece in vocabulary      |
  |  - Split unknown words into subwords     |
  |  - "TypeScript" --> "Type" + "Script"    |
  |  (if "TypeScript" is not in vocab)       |
  +------------------------------------------+
                     |
                     v
  +------------------------------------------+
  |  4. MAP TO TOKEN IDS                     |
  |  - Each token --> integer ID             |
  |  - "Hello"=9906, ","=11, " I"=358       |
  |  - " love"=3021, " coding"=11918        |
  |  - " in"=304, "Type"=941, "Script"=6786 |
  |  - "!"=0                                |
  +------------------------------------------+
                     |
                     v
  Output: [9906, 11, 358, 3021, 11918, 304, 941, 6786, 0]
  
  These integer IDs are what the model actually processes.
  Each ID maps to a learned embedding vector (see Section 3).
```

### Token Counting and Cost

Here is a practical reference for token estimation:

```
English Text Approximations:
- 1 token  ~= 4 characters
- 1 token  ~= 0.75 words
- 1 word   ~= 1.3 tokens
- 100 tokens ~= 75 words
- 1 page of text ~= 300-400 tokens

Code Approximations:
- Code is typically 1.5-2x more tokens than equivalent English
- A 100-line JavaScript file ~= 500-800 tokens
- JSON is very token-expensive (all those quotes and braces)

Expensive tokenizations:
- Non-English text: 2-4x more tokens than English for the same meaning
- Base64-encoded data: extremely token-expensive
- Minified code: similar tokens to formatted code (whitespace is cheap)
- URLs: each URL segment becomes separate tokens
```

#### Cost Across Providers (as of 2026)

```
Model                    Input (per 1M tokens)   Output (per 1M tokens)
--------------------------------------------------------------------
GPT-4o                   $2.50                   $10.00
GPT-4.1                  $2.00                   $8.00
GPT-4.1-mini             $0.40                   $1.60
GPT-4.1-nano             $0.10                   $0.40
Claude Opus 4            $15.00                  $75.00
Claude Sonnet 4          $3.00                   $15.00
Claude Haiku 3.5         $0.80                   $4.00
Gemini 2.5 Pro           $1.25 / $2.50           $10.00 / $15.00
Gemini 2.5 Flash         $0.15                   $0.60
Llama 4 (self-hosted)    ~$0.05-0.20             ~$0.05-0.20
DeepSeek-V3              $0.27                   $1.10

Note: Prices change frequently. Always check current pricing.
Output tokens cost more because the model must run a full forward pass
for EACH output token, while input tokens can be processed in parallel.
```

#### Cost Estimation Formula

```
Cost = (input_tokens * input_price_per_token) + (output_tokens * output_price_per_token)

Example: Summarize a 10-page document with Claude Sonnet 4
- Input: ~4,000 tokens (document + system prompt)
- Output: ~500 tokens (summary)
- Cost: (4,000 * $3.00/1M) + (500 * $15.00/1M)
       = $0.012 + $0.0075
       = $0.0195 per request
       = ~$20 per 1,000 requests
```

### Token Limits and Strategies

When you hit token limits, you need strategies:

```
Strategy              Description                          When to Use
---------------------------------------------------------------------------
Truncation            Cut off old messages                  Chat applications
Summarization         Summarize old context, keep recent    Long conversations
Chunking              Split docs into pieces, process each  Large documents
RAG                   Retrieve only relevant chunks         Knowledge bases
Sliding window        Keep last N tokens, discard oldest    Streaming data
Map-reduce            Process chunks, then combine results  Analysis tasks
```

---

## 3. Embeddings

### What They Are

Embeddings are dense vector representations of text in a high-dimensional space (typically
768 to 3072 dimensions). Each word, sentence, or document is converted into a list of
floating-point numbers that capture its semantic meaning.

**Web Dev Analogy:** Think of embeddings as a hash map for meaning. In a regular hash map,
the key maps to a value with no relationship between keys. In an embedding space, the
"keys" (vectors) are arranged so that similar meanings are physically close together.

```
Regular Hash Map:                   Embedding Space:
"cat" --> 0x7F3A                    "cat"    --> [0.2, 0.8, 0.1, ...]
"dog" --> 0x2B1C                    "dog"    --> [0.25, 0.75, 0.15, ...]  // close to cat!
"car" --> 0x9D4E                    "car"    --> [0.9, 0.1, 0.7, ...]    // far from cat
                                    "kitten" --> [0.22, 0.82, 0.08, ...] // very close to cat!

No relationship between hashes.     Distances encode semantic relationships.
```

### Why It Matters

Embeddings are the foundation of:

1. **Semantic Search:** Find documents by meaning, not just keyword matching. Search for
   "how to handle errors in Express" and find documents about "exception handling in Node.js
   middleware" even though they share no keywords.

2. **RAG (Retrieval-Augmented Generation):** The dominant pattern for building AI applications
   that need to reference custom data. You will use this constantly when building agents.

3. **Classification:** Cluster similar items together without manual labeling. Customer
   support tickets, product categorization, content moderation.

4. **Recommendation Systems:** "Users who liked X also liked Y" based on embedding similarity.

5. **Deduplication:** Find near-duplicate content even when the wording is different.

### How They Work Internally

When you call an embedding API, here is what happens:

```
Input: "JavaScript is a programming language"
                    |
                    v
            +---------------+
            |  Tokenize     |
            |  5 tokens     |
            +---------------+
                    |
                    v
            +---------------+
            |  Look up      |
            |  token embeds |
            |  5 x 768 dim  |
            +---------------+
                    |
                    v
            +---------------+
            |  Transformer  |
            |  layers       |
            |  (contextual) |
            +---------------+
                    |
                    v
            +---------------+
            |  Pool / CLS   |
            |  Collapse to  |
            |  1 x 1536 dim |
            +---------------+
                    |
                    v
Output: [0.0123, -0.0456, 0.0789, ..., 0.0234]  (1536 floats)
```

The key insight: the transformer layers make the embeddings **contextual**. The word "bank"
gets a different embedding in "river bank" vs "bank account" because the surrounding tokens
influence the final vector.

### Vector Space Geometry

```
            Embedding Space (simplified to 2D)
            
       Animals
        ^
        |     * cat
        |   * kitten      * dog
        |       * puppy
        |
        |                              * car
        |                            * truck
        |                          * motorcycle
        +-----------------------------------> Vehicles
        |
        |   * JavaScript
        |     * TypeScript
        |        * Python
        |
       Programming Languages
       
  Things that are semantically similar cluster together.
  The actual space is 768-3072 dimensional, not 2D.
  These clusters emerge naturally from training -- nobody 
  programmed "put animals here and vehicles there."
```

### Cosine Similarity

The standard way to measure how similar two embeddings are is cosine similarity.

```
Cosine Similarity = (A . B) / (|A| * |B|)

Where:
- A . B = dot product (sum of element-wise multiplication)
- |A|   = magnitude (square root of sum of squares)
- |B|   = magnitude

Result ranges from -1 to 1:
  1.0  = identical meaning
  0.7+ = highly similar
  0.5  = somewhat related
  0.0  = unrelated
 -1.0  = opposite meaning (rare in practice)
```

**Web Dev Analogy:** Cosine similarity is like a percentage match score for meaning. If you
have ever used Elasticsearch's `_score` to rank search results, cosine similarity serves a
similar purpose but works on meaning rather than keyword frequency.

```
Example similarities (approximate):
cosine("king", "queen")           = 0.85  (related royalty)
cosine("king", "man")             = 0.65  (related but less so)
cosine("king", "potato")          = 0.12  (unrelated)
cosine("happy", "joyful")         = 0.92  (synonyms)
cosine("happy", "sad")            = 0.35  (not -1.0! they are related concepts)
cosine("Node.js", "Express")      = 0.78  (related technology)
cosine("Node.js", "watercolor")   = 0.08  (unrelated)
```

### Embedding Models

```
Model                    Dimensions  Max Tokens  Best For
----------------------------------------------------------------------
OpenAI text-embedding-3-small  1536    8191       Cost-effective, general
OpenAI text-embedding-3-large  3072    8191       Higher quality, English
Cohere embed-v4               1024    128000     Long documents, multilingual
Voyage voyage-3               1024    32000      Code and technical content
Google text-embedding-005     768     2048       Google ecosystem
BGE-M3 (open source)          1024    8192       Self-hosted, multilingual
```

### Use Cases

```
Use Case             How Embeddings Help
-------------------------------------------------------
Semantic search      Query and documents embedded, find nearest neighbors
Chatbot memory       Embed past conversations, retrieve relevant history
Code search          Embed code + docs, search by description
Content moderation   Embed content, compare against known-bad clusters
Anomaly detection    Embed logs/events, flag vectors far from normal cluster
Product search       "warm winter jacket" finds "insulated parka"
```

---

## 4. Context Windows

### What They Are

The context window is the maximum number of tokens an LLM can process in a single request
(input + output combined). It is the model's "working memory" -- everything it can "see"
at once when generating a response.

**Web Dev Analogy:** The context window is like RAM for your application. Just as your Node.js
server can only hold so much data in memory before it crashes, an LLM can only consider so
many tokens before it hits its limit. And just like with RAM, what matters is not just the
total size but how effectively you use it.

```
Context Window = [ System Prompt | Conversation History | Current Query | Generated Response ]
                 |<----------------------- Maximum Token Limit -------------------------->|

If your system prompt is 2,000 tokens, conversation history is 10,000 tokens,
and the user's query is 500 tokens, you have:

128,000 - 2,000 - 10,000 - 500 = 115,500 tokens left for the response
(for GPT-4o)
```

### Why It Matters

1. **Agent Design:** An agent's effectiveness is bounded by what fits in context. If your
   agent needs to reference 50 documents, you cannot just paste them all in (usually).

2. **Conversation Length:** Long conversations eventually exceed the context window. You need
   a strategy for this.

3. **Cost:** Longer context = more tokens = higher cost. A 100K-token request costs 10x
   more than a 10K-token request.

4. **Quality Degradation:** Models do not process all positions in the context equally well.
   Information in the middle of a very long context may be partially "lost" (the "lost in the
   middle" phenomenon).

### Sizes Across Models (2026)

```
Model                    Context Window    Notes
-------------------------------------------------------------------
GPT-4o                   128K tokens       ~96K words, ~200 pages
GPT-4.1                  1M tokens         ~750K words, ~1200 pages
Claude Opus 4            200K tokens       ~150K words, ~300 pages
Claude Sonnet 4          200K tokens       Same context as Opus
Gemini 2.5 Pro           1M tokens         Largest production context
Gemini 2.5 Flash         1M tokens         Cost-effective long context
Llama 4 Scout            10M tokens        Open source, very long
Llama 4 Maverick         1M tokens         Open source
Mistral Large            128K tokens       European provider
DeepSeek-V3              128K tokens       Cost-effective

For reference:
- The entire Harry Potter series   ~= 1.1M tokens
- A typical codebase (50 files)    ~= 50K-200K tokens
- This entire course module        ~= 8K-10K tokens
- A 1-hour meeting transcript      ~= 15K-20K tokens
```

### The "Lost in the Middle" Problem

Research has shown that LLMs pay most attention to the beginning and end of their context
window, with information in the middle receiving less attention.

```
Attention Distribution Across Context Window:

High  |**                                                    ***|
      |***                                                  ****|
      |****                                               *****|
      |*****                                             ******|
      |*******                                         ********|
      |**********                                   ***********|
Low   |*****************************************  *************|
      +------------------------------------------------------->
      Start of context          Middle              End of context
      (System prompt)       (Lost in the middle)    (Recent messages)

Implication: Put the most important information at the START 
(system prompt) and END (latest user message) of your context.
Do NOT bury critical instructions in the middle of a long context.
```

### Strategies for Handling Large Documents

```
Strategy         How It Works                    Tradeoff
------------------------------------------------------------------------
Chunking +       Split doc into ~500-token       Misses cross-chunk info
Retrieval (RAG)  chunks, embed, retrieve         but scales infinitely
                 only relevant chunks            

Summarization    Summarize long docs before      Loses detail but
Chain            putting in context              preserves key points

Map-Reduce       Process each chunk separately,  Works for analysis,
                 then combine results            not good for Q&A

Sliding Window   Process doc in overlapping      Sequential, slow,
                 windows                         but thorough

Hierarchical     Create summaries of summaries   Good for very large
Summarization    at multiple levels              document collections

Smart            Only include recent +           Best for chat/agent,
Truncation       relevant past messages          keeps context focused
```

### How Context Windows Affect Agent Design

```
Short Context (4K-8K):        Medium Context (32K-128K):     Long Context (200K-1M+):
- Very limited memory          - Can hold a full codebase     - Can hold entire repos
- Must aggressively            - Good for document Q&A        - Expensive per request
  summarize/truncate           - Agent can see more state     - May still lose middle
- Frequent retrieval needed    - Fewer retrieval calls        - Not a replacement for RAG
- Low cost per call            - Moderate cost                  at extreme scale
- Fast inference               - Slower inference             - Slowest inference

Agent Pattern:                 Agent Pattern:                 Agent Pattern:
Tool-heavy, RAG-dependent,    Balanced tool use and          Context-stuffing,
minimal state in context       in-context reasoning           fewer tool calls needed
```

---

## 5. Attention Mechanism

### What It Is

The attention mechanism is the core innovation that makes Transformers (and therefore LLMs)
work. It allows every token in the input to "look at" every other token and decide how much
to focus on each one when computing its own representation.

**Web Dev Analogy:** Think of attention like a dynamic `JOIN` in a database query. In a
regular neural network, each position only sees its immediate neighbors (like a `WHERE`
clause filtering by position). Attention lets every position query against every other
position based on content, like a `JOIN ON` condition that compares actual values rather than
just positions.

```
Regular Neural Network (CNN/RNN):          Attention:
Token 5 sees tokens 3, 4, 5, 6, 7         Token 5 sees ALL tokens
(fixed neighborhood)                        and decides how much to
                                            focus on each one

Like: SELECT * FROM tokens                 Like: SELECT * FROM tokens t1
      WHERE position BETWEEN 3 AND 7             JOIN tokens t2
                                                  ON similarity(t1.content, 
                                                                t2.content) > threshold
```

### Why It Matters

Attention is why LLMs can:
- Understand that "it" in "The cat sat on the mat because it was tired" refers to the cat
- Handle long-range dependencies (understanding references across paragraphs)
- Process input in parallel (unlike RNNs which must go word by word)
- Dynamically focus on relevant context based on the current token

### Self-Attention Step by Step

Let us walk through self-attention with a simple example. We will use a tiny sentence:
"The cat sat" with embedding dimension 4 (real models use 768-12288).

```
Step 1: Start with token embeddings
                                    
Token         Embedding (dimension 4)
"The"         [1.0, 0.0, 1.0, 0.0]
"cat"         [0.0, 1.0, 0.0, 1.0]
"sat"         [1.0, 1.0, 0.0, 0.0]
```

```
Step 2: Create Query (Q), Key (K), and Value (V) vectors

Each token's embedding is multiplied by three learned weight matrices:

Q = Embedding x W_Q   ("What am I looking for?")
K = Embedding x W_K   ("What do I contain?")
V = Embedding x W_V   ("What information do I provide?")

Think of it like a search engine:
- Q = the search query
- K = the page titles (what each page is about)
- V = the page content (what you actually get back)

                    W_Q (learned)     W_K (learned)     W_V (learned)
"The" [1,0,1,0] -->  Q_the            K_the              V_the
"cat" [0,1,0,1] -->  Q_cat            K_cat              V_cat
"sat" [1,1,0,0] -->  Q_sat            K_sat              V_sat
```

```
Step 3: Compute Attention Scores

For each token, compute how much it should "attend to" every other token
by taking the dot product of its Query with every other token's Key.

Attention(Q, K) = Q . K^T / sqrt(d_k)

                  K_the   K_cat   K_sat     (Keys of all tokens)
Q_the            0.8     0.1     0.3        (The asks: who is relevant to me?)
Q_cat            0.2     0.9     0.5        (cat asks: who is relevant to me?)
Q_sat            0.4     0.7     0.6        (sat asks: who is relevant to me?)

Divide by sqrt(d_k) = sqrt(4) = 2 to prevent large dot products:
                  K_the   K_cat   K_sat
Q_the            0.4     0.05    0.15
Q_cat            0.1     0.45    0.25
Q_sat            0.2     0.35    0.3
```

```
Step 4: Apply Softmax (normalize to probabilities)

Each row becomes a probability distribution (sums to 1.0):

                  K_the   K_cat   K_sat
Q_the            0.50    0.18    0.32      "The" focuses 50% on itself, 32% on "sat"
Q_cat            0.20    0.38    0.42      "cat" focuses mostly on "sat" and itself
Q_sat            0.25    0.40    0.35      "sat" focuses mostly on "cat"
```

```
Step 5: Multiply attention weights by Values

For each token, compute a weighted sum of all Value vectors:

new_The = 0.50 * V_the + 0.18 * V_cat + 0.32 * V_sat
new_cat = 0.20 * V_the + 0.38 * V_cat + 0.42 * V_sat
new_sat = 0.25 * V_the + 0.40 * V_cat + 0.35 * V_sat

The result: each token now contains information from the tokens it
attended to. "cat" now has some information about "sat" baked in.
This is how the model understands that the cat is the one sitting.
```

### Self-Attention Computation Flow

```
                Self-Attention Computation
                
    Input Embeddings: [The] [cat] [sat]
         |              |        |
    +----+----+    +----+----+  +----+----+
    |    |    |    |    |    |  |    |    |
   W_Q  W_K  W_V  W_Q  W_K  W_V W_Q W_K W_V
    |    |    |    |    |    |  |    |    |
    Q1   K1   V1   Q2   K2  V2  Q3  K3   V3
    |    |         |    |       |    |
    +----+---------+----+-------+----+
         |              |            |
    +----v--------------v------------v----+
    |        Q x K^T / sqrt(d_k)          |
    |   (Compute attention scores matrix) |
    +--------------------+----------------+
                         |
                    +----v----+
                    | Softmax |
                    | (rows)  |
                    +----+----+
                         |
    +--------------------v----------------+
    |     Attention Weights x V            |
    |  (Weighted sum of value vectors)     |
    +--------------------+----------------+
                         |
                         v
         Output: [The'] [cat'] [sat']
         
    Each output token now encodes contextual
    information from all input tokens.
```

### Multi-Head Attention

Instead of computing attention once, the model runs multiple attention "heads" in parallel,
each with different learned Q/K/V weight matrices. This lets the model attend to different
types of relationships simultaneously.

```
Multi-Head Attention (e.g., 8 heads):

Head 1: Focuses on syntactic relationships  ("cat" attends to "The" -- determiner)
Head 2: Focuses on semantic relationships   ("cat" attends to "sat" -- subject-verb)
Head 3: Focuses on positional patterns      ("sat" attends to nearby tokens)
Head 4: Focuses on entity relationships     ("cat" attends to other nouns)
...
Head 8: Focuses on other learned patterns

Each head has its own W_Q, W_K, W_V matrices.
If embedding dim = 768 and num_heads = 12:
  Each head works with 768/12 = 64 dimensions.

The outputs of all heads are concatenated and projected:
  MultiHead = Concat(head_1, ..., head_h) x W_O

This is like having 12 different "perspectives" on the same text,
then combining them into a single rich representation.
```

**Web Dev Analogy:** Multi-head attention is like having multiple Redux selectors that each
extract different aspects of the same state. One selector gets user info, another gets
permissions, a third gets preferences. Combined, they give you a complete picture. Each
attention head is a "selector" that extracts a different relationship type from the text.

### Why Attention Is O(n^2)

The attention mechanism computes a score between every pair of tokens. For a sequence of
length n:

```
Number of attention score computations = n x n = n^2

n = 100 tokens:    10,000 computations    (fast)
n = 1,000 tokens:  1,000,000 computations (fine)
n = 10,000 tokens: 100,000,000 computations (getting heavy)
n = 100,000 tokens: 10,000,000,000 computations (very expensive)
n = 1,000,000 tokens: 1,000,000,000,000 computations (extreme)

This is why longer context windows are more expensive and slower.
It is also why researchers are working on sub-quadratic attention
(linear attention, Flash Attention, ring attention, etc.).
```

**Web Dev Analogy:** This is like a naive nested loop in JavaScript:

```javascript
// O(n^2) -- this is what attention does conceptually
for (let i = 0; i < tokens.length; i++) {
  for (let j = 0; j < tokens.length; j++) {
    attentionScore[i][j] = dotProduct(query[i], key[j]);
  }
}

// Compare to O(n) -- a simple map operation
tokens.map(token => transform(token));
```

### KV Cache

During autoregressive generation (producing tokens one at a time), the model would naively
recompute attention for all previous tokens at each step. The KV cache stores previously
computed Key and Value vectors so they do not need to be recalculated.

```
Without KV Cache:                    With KV Cache:
Step 1: Process [The]                Step 1: Process [The], cache K1, V1
Step 2: Process [The, cat]           Step 2: Process [cat] only, use cached K1,V1
Step 3: Process [The, cat, sat]      Step 3: Process [sat] only, use cached K1,V1,K2,V2
Step 4: Process [The, cat, sat, on]  Step 4: Process [on] only, use cached K1-3, V1-3

Work per step: O(n) each step       Work per step: O(1) for new token + O(n) for attention
Total work: O(n^2) redundant        Total work: O(n) per step (much better)

Tradeoff: KV cache uses GPU memory proportional to context length.
This is why very long contexts require expensive GPUs with lots of VRAM.
```

---

## 6. Transformer Architecture Deep Dive

### The Original Architecture

The Transformer was introduced in the 2017 paper "Attention Is All You Need" by Vaswani et
al. at Google. It replaced recurrent neural networks (RNNs) and enabled massive parallelism
during training.

```
          Full Transformer Architecture (Original)
          
     INPUT SEQUENCE                        OUTPUT SEQUENCE
     "translate this"                      "traduire ceci"
          |                                      ^
          v                                      |
   +-------------+                        +-------------+
   | Input        |                        | Output      |
   | Embedding    |                        | Embedding   |
   | + Positional |                        | + Positional|
   | Encoding     |                        | Encoding    |
   +------+------+                        +------+------+
          |                                      |
          v                                      v
   +======+=======+                  +=====+==========+=====+
   ||             ||                  ||                    ||
   || ENCODER     ||                  ||    DECODER         ||
   || BLOCK x N   ||                  ||    BLOCK x N       ||
   ||             ||                  ||                    ||
   || +---------+ || ----K,V----->   || +--------------+   ||
   || | Multi-  | ||                  || | Masked       |   ||
   || | Head    | ||                  || | Multi-Head   |   ||
   || | Self-   | ||                  || | Self-Attn    |   ||
   || | Attn    | ||                  || +--------------+   ||
   || +---------+ ||                  ||        |          ||
   ||      |      ||                  || +--------------+   ||
   || +---------+ ||                  || | Cross-       |   ||
   || | Add &   | ||                  || | Attention    |   ||
   || | Layer   | ||                  || | (attends to  |   ||
   || | Norm    | ||                  || |  encoder)    |   ||
   || +---------+ ||                  || +--------------+   ||
   ||      |      ||                  ||        |          ||
   || +---------+ ||                  || +--------------+   ||
   || | Feed-   | ||                  || | Add & Norm   |   ||
   || | Forward | ||                  || +--------------+   ||
   || | Network | ||                  ||        |          ||
   || +---------+ ||                  || +--------------+   ||
   ||      |      ||                  || | Feed-Forward |   ||
   || +---------+ ||                  || +--------------+   ||
   || | Add &   | ||                  ||        |          ||
   || | Layer   | ||                  || +--------------+   ||
   || | Norm    | ||                  || | Add & Norm   |   ||
   || +---------+ ||                  || +--------------+   ||
   ||             ||                  ||                    ||
   +======+=======+                  +=====+==========+=====+
                                                |
                                         +------+------+
                                         | Linear +    |
                                         | Softmax     |
                                         | (vocab size)|
                                         +------+------+
                                                |
                                                v
                                         Next Token
                                         Probabilities
```

### Encoder vs Decoder vs Encoder-Decoder

```
Architecture        Models              Use Case
-------------------------------------------------------------------
Encoder-only        BERT, RoBERTa       Understanding tasks:
                                        classification, NER,
                                        embeddings, search
                                        
Decoder-only        GPT, Claude,        Generation tasks:
                    Llama, Mistral      chat, code generation,
                                        text completion
                                        (This is what LLMs use)
                                        
Encoder-Decoder     T5, BART,           Sequence-to-sequence:
                    Original            translation, summarization
                    Transformer         

For building AI agents, you will almost exclusively use DECODER-ONLY
models. GPT-4, Claude, Llama -- they are all decoder-only.

The decoder generates text left-to-right, one token at a time,
using "causal masking" so each token can only attend to tokens
that came before it (not future tokens).
```

### Key Components Explained

#### Positional Encoding

Transformers process all tokens in parallel, which means they have no inherent sense of word
order. "The cat sat on the mat" and "mat the on sat cat the" would produce the same attention
scores without positional encoding.

```
Positional encoding adds position information to each token embedding:

Token Embedding + Positional Encoding = Final Input

Original (2017):  Sinusoidal functions
  PE(pos, 2i)   = sin(pos / 10000^(2i/d_model))
  PE(pos, 2i+1) = cos(pos / 10000^(2i/d_model))

Modern variants:
  RoPE (Rotary Position Embedding) -- used by Llama, Mistral
    - Encodes relative positions via rotation matrices
    - Naturally extends to longer sequences
    - Better at capturing relative distance between tokens
    
  ALiBi (Attention with Linear Biases) -- used by some models
    - Adds a linear bias to attention scores based on distance
    - No learnable parameters for position
    - Simple and effective
```

**Web Dev Analogy:** Positional encoding is like adding an `index` to array items when
rendering a list in React. Without the index (key), React cannot tell the difference between
items that have the same content but different positions. Without positional encoding, the
Transformer cannot tell that "dog bites man" means something different from "man bites dog."

#### Feed-Forward Network (MLP)

After attention combines information across tokens, the feed-forward network processes each
token independently through two linear layers with a non-linear activation in between.

```
FFN(x) = ReLU(x * W1 + b1) * W2 + b2

Modern variants use:
- GeLU activation (smoother than ReLU)
- SwiGLU activation (used by Llama, PaLM)
- Larger intermediate dimension (often 4x the model dimension)

The FFN is where most of the model's "knowledge" is stored.
The attention mechanism routes information between tokens,
and the FFN processes that information through learned transformations.

Think of it as:
- Attention = communication layer (tokens talk to each other)
- FFN = processing layer (each token thinks independently)
```

**Web Dev Analogy:** If attention is like a team standup meeting where everyone shares context,
the FFN is like each developer going back to their desk and actually doing the work with the
information they gathered.

#### Layer Normalization

Keeps the values flowing through the network in a reasonable range. Without it, values could
explode or vanish as they pass through dozens of layers.

```
LayerNorm(x) = (x - mean(x)) / sqrt(var(x) + epsilon) * gamma + beta

Where gamma and beta are learned parameters.

Pre-Norm (modern):     Post-Norm (original):
  x --> LayerNorm        x --> Attention
  --> Attention          --> Add residual
  --> Add residual       --> LayerNorm
```

**Web Dev Analogy:** Layer normalization is like CSS `normalize.css`. It ensures consistent
behavior across layers by resetting values to a standard range, just as normalize.css ensures
consistent styling across browsers.

#### Residual Connections

Every sub-layer (attention, FFN) adds its input to its output: `output = sublayer(x) + x`.

```
Without residual:                With residual:
x --> [Layer 1] --> [Layer 2]    x --> [Layer 1] --+--> [Layer 2] --+--> 
                                  |               |    |               |
                                  +-------add-----+    +-------add-----+

Benefits:
1. Gradients can flow directly through the "skip connection"
2. Each layer only needs to learn the "residual" (difference)
3. Enables training of very deep networks (96+ layers)
```

**Web Dev Analogy:** Residual connections are like React's `defaultProps` or spread operators:
`return { ...originalObject, ...modifications }`. Each layer only needs to specify what it
wants to change -- everything else passes through unchanged.

### Scale of Modern LLMs

```
Model              Parameters    Layers  Heads   Hidden Dim  Training Tokens
---------------------------------------------------------------------------
GPT-2 (2019)       1.5B         48      25      1600        40B
GPT-3 (2020)       175B         96      96      12288       300B
Llama 2 7B         7B           32      32      4096        2T
Llama 3 70B        70B          80      64      8192        15T
GPT-4 (est.)       ~1.8T (MoE)  ~120    ~128    ~?          ~13T
Claude Opus 4      Undisclosed  --      --      --          --

MoE = Mixture of Experts: only a fraction of parameters are active
for each token, making the model cheaper to run than its parameter
count suggests.
```

---

## 7. Inference

### What It Is

Inference is the process of generating text from a trained LLM. Unlike training (which
adjusts the model's weights), inference uses the frozen weights to produce output token by
token. Each token generation requires a full forward pass through the entire model.

**Web Dev Analogy:** Training is like writing and deploying your application code. Inference
is like handling actual HTTP requests in production. You wrote the code once (training), but
every request (inference) runs through your entire middleware stack to produce a response.

### How Generation Works: Token by Token

```
Prompt: "The capital of France is"

Step 1: Process all prompt tokens through the model
        Model outputs probability distribution over vocabulary:
        "Paris": 0.85, "the": 0.03, "Lyon": 0.02, "a": 0.01, ...
        
Step 2: Sample from distribution --> "Paris"
        Append to sequence: "The capital of France is Paris"

Step 3: Process updated sequence (using KV cache, only new token)
        Model outputs: ".": 0.45, ",": 0.25, "and": 0.05, ...
        
Step 4: Sample --> "."
        Append: "The capital of France is Paris."

Step 5: Check for stop condition:
        - Hit max_tokens limit?
        - Generated a stop sequence (e.g., ".")?
        - Generated <|end|> special token?
        
        If yes --> return response
        If no  --> go to step 3

This is why LLM generation is slow: each output token requires
a full forward pass (billions of multiply-add operations).
50 tokens/second = 50 forward passes per second.
```

### Sampling Parameters

#### Temperature (0.0 to 2.0)

Temperature controls the randomness of the output by scaling the logits (raw scores) before
applying softmax.

```
Logits from model:  "Paris": 5.2, "Lyon": 2.1, "Berlin": 1.8, "the": 0.3

Temperature = 0.0 (deterministic -- always pick the highest):
  Probabilities:   "Paris": 1.00, everything else: 0.00
  Output: Always "Paris"
  
Temperature = 0.5 (focused):
  Probabilities:   "Paris": 0.95, "Lyon": 0.03, "Berlin": 0.01, ...
  Output: Almost always "Paris"

Temperature = 1.0 (neutral -- model's natural distribution):
  Probabilities:   "Paris": 0.72, "Lyon": 0.12, "Berlin": 0.08, ...
  Output: Usually "Paris", occasionally something else
  
Temperature = 2.0 (very random):
  Probabilities:   "Paris": 0.35, "Lyon": 0.20, "Berlin": 0.18, ...
  Output: Unpredictable, creative, potentially nonsensical

Under the hood: softmax(logits / temperature)
  Higher temperature --> flatter distribution --> more random
  Lower temperature  --> sharper distribution --> more deterministic
```

```
When to use which temperature:

Temp 0.0 - Factual Q&A, data extraction, classification
            "What is 2+2?" --> always "4"
            
Temp 0.3 - Code generation, structured output, following instructions
            Consistent but allows minor variations
            
Temp 0.7 - General conversation, creative writing with guardrails
            Good balance of creativity and coherence
            
Temp 1.0 - Brainstorming, creative writing
            Natural variety in output
            
Temp 1.5+ - Experimental, poetry, unusual creative tasks
             Often produces incoherent results -- use with caution
```

#### Top-p (Nucleus Sampling, 0.0 to 1.0)

Instead of considering all tokens, top-p only considers the smallest set of tokens whose
cumulative probability exceeds p.

```
Token probabilities (sorted): 
  "Paris": 0.72, "Lyon": 0.12, "Berlin": 0.08, "Rome": 0.04, "the": 0.02, ...

Top-p = 0.9:
  Cumulative: Paris(0.72) + Lyon(0.84) + Berlin(0.92) > 0.9
  Only consider: ["Paris", "Lyon", "Berlin"]
  Renormalize and sample from these three.
  
Top-p = 0.5:
  Cumulative: Paris(0.72) > 0.5
  Only consider: ["Paris"]
  Always outputs "Paris"

Top-p = 1.0:
  Consider all tokens (no filtering)
  
Top-p adapts to the model's confidence:
  - When the model is confident (one token dominates), 
    few tokens pass the filter --> focused output
  - When the model is uncertain (flat distribution),
    many tokens pass --> more variety
```

#### Top-k

Only consider the k most probable tokens.

```
Top-k = 1:   Only the most probable token (greedy decoding)
Top-k = 10:  Top 10 tokens, sample from them
Top-k = 50:  Top 50 tokens (default in many systems)
Top-k = 0:   Consider all tokens (no filtering)

Top-k is simpler but less adaptive than top-p.
If the top token has 99% probability, top-k=50 still considers 
49 nearly-impossible tokens, while top-p=0.9 would only consider 1.
```

#### Frequency Penalty and Presence Penalty

```
Frequency Penalty (0.0 to 2.0):
  Reduces the probability of tokens proportional to how many times
  they have already appeared in the output.
  
  0.0 = no penalty (default)
  0.5 = mild reduction for repeated tokens
  1.0 = strong reduction
  2.0 = very strong (can produce incoherent text)
  
  Use case: Prevent the model from repeating the same phrase over and over

Presence Penalty (0.0 to 2.0):
  Reduces the probability of tokens that have appeared AT ALL in the output,
  regardless of how many times.
  
  0.0 = no penalty (default)
  0.5 = mild encouragement to use new tokens
  1.0 = strong encouragement for new topics
  
  Use case: Encourage the model to explore new topics
  
Difference:
  Frequency penalty: "you said 'the' 15 times, BIG penalty for 'the'"
  Presence penalty:  "you said 'the' at all, FIXED penalty for 'the'"
```

#### Stop Sequences

Strings that, when generated, cause the model to stop generating immediately.

```javascript
const response = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "List 3 fruits:" }],
  stop: ["\n\n", "4."],  // Stop at double newline or "4."
});

// Without stop: "1. Apple\n2. Banana\n3. Cherry\n4. Date\n5. ..."
// With stop:    "1. Apple\n2. Banana\n3. Cherry\n"
```

### Streaming

Instead of waiting for the complete response, streaming delivers tokens as they are generated.

```
Non-streaming (batch):
  Client --request--> Server
  [......10 seconds of waiting......]
  Server --complete response--> Client
  
Streaming (SSE / Server-Sent Events):
  Client --request--> Server
  Server: "The"
  Server: " capital"
  Server: " of"
  Server: " France"
  Server: " is"
  Server: " Paris"
  Server: "."
  Server: [DONE]
  
Time to first token (TTFT): ~200ms (streaming) vs ~10s (non-streaming)
Total time is the same, but the user experience is dramatically better.
```

**Web Dev Analogy:** Streaming LLM responses is exactly like streaming HTTP responses. You
have done this with `res.write()` in Express or `ReadableStream` in the Fetch API. The
underlying protocol is usually Server-Sent Events (SSE) -- the same `text/event-stream`
content type you might use for real-time notifications.

---

## 8. Fine-Tuning

### What It Is

Fine-tuning is the process of further training a pre-trained LLM on your specific dataset
to specialize it for your use case. Instead of training from scratch (which costs millions),
you start with a capable model and adjust it with thousands of examples.

**Web Dev Analogy:** Fine-tuning is like creating a custom React component library from
Material UI. You do not build a design system from scratch -- you take an existing one that
handles 80% of cases and customize it for your specific brand, adding your colors, tweaking
the spacing, and building domain-specific components on top.

### When to Fine-Tune vs Prompt Engineer

```
                    Fine-Tuning Decision Framework

                    Start Here
                        |
                        v
              Can you solve it with
              a well-crafted prompt?
                   /          \
                 YES            NO
                  |              |
                  v              v
           Is the output       Do you have 500+
           format very          high-quality
           specific?            examples?
            /       \            /        \
          YES        NO        YES        NO
           |          |         |          |
           v          v         v          v
        Try few-    DONE      Fine-tune   Collect
        shot first  (use                  more data
        in prompt   prompting)            or try RAG
           |
           v
        Good enough?
         /        \
       YES         NO
        |           |
        v           v
      DONE        Fine-tune


Prompt Engineering (try first):
  Cost: $0 (beyond API usage)
  Time: Minutes to hours
  Data needed: 0-10 examples (in-prompt)
  Best for: Most tasks, rapid iteration
  
Fine-Tuning (when prompting is not enough):
  Cost: $25-$10,000+
  Time: Hours to days
  Data needed: 500-100,000 examples
  Best for: Consistent formatting, domain-specific behavior,
            reducing prompt length, latency optimization
```

### Supervised Fine-Tuning (SFT)

```
Your training data (JSONL format):
{"messages": [
  {"role": "system", "content": "You are a legal assistant."},
  {"role": "user", "content": "Is this contract clause enforceable?"},
  {"role": "assistant", "content": "Based on UCC Section 2-302..."}
]}
{"messages": [
  {"role": "system", "content": "You are a legal assistant."},
  {"role": "user", "content": "Draft a non-compete clause."},
  {"role": "assistant", "content": "RESTRICTIVE COVENANT: Employee agrees..."}
]}
... (500-10,000 more examples)

What happens during SFT:
1. Load the pre-trained model weights
2. For each example, compute loss (how wrong the model's prediction is)
3. Adjust weights slightly in the direction that reduces loss
4. Repeat for several epochs (passes through the data)
5. Result: model that mimics your examples' style and knowledge
```

### LoRA and QLoRA

Full fine-tuning adjusts ALL parameters (billions of them), which requires enormous GPU
memory and compute. LoRA (Low-Rank Adaptation) is a technique that freezes the original
model and trains only small "adapter" matrices.

```
Full Fine-Tuning:                    LoRA:
Adjust all 7B parameters            Freeze all 7B parameters
Needs ~56GB GPU memory               Add small adapter matrices (~10M params)
Produces a full 7B model copy        Needs ~8GB GPU memory
                                     Produces a ~40MB adapter file

How LoRA works:

Original weight matrix W (4096 x 4096 = 16.7M params)

Instead of updating W directly, add a low-rank decomposition:
W' = W + A * B

Where:
  A is 4096 x r  (r = rank, typically 8-64)
  B is r x 4096
  
  If r = 16:
    A has 4096 * 16 = 65,536 params
    B has 16 * 4096 = 65,536 params
    Total: 131,072 params (0.78% of original!)

Only A and B are trained. W stays frozen.

          Original                     LoRA
    +----------------+          +----------------+
    |                |          |     Frozen W   |
    |    W (large)   |          |                |
    |  (all trained) |          +--------+-------+
    |                |                   |
    +----------------+              +----+----+
                                    |         |
                               +---+---+ +---+---+
                               | A (tiny)| |B (tiny)|
                               | trained | |trained |
                               +---+---+ +---+---+
                                    |         |
                                    +----+----+
                                         |
                                    W' = W + A*B

QLoRA: Same as LoRA but also quantizes (compresses) the frozen 
model to 4-bit precision, reducing memory by another 4x.
A 70B model that needs ~140GB in float16 fits in ~35GB with QLoRA.
```

### Fine-Tuning Pipeline

```
              Fine-Tuning Pipeline
              
  +------------------+     +------------------+
  |  Raw Data        |     |  Base Model      |
  |  (company docs,  |     |  (Llama 4 8B,    |
  |   support tickets,|    |   GPT-4o-mini,   |
  |   code reviews)  |     |   etc.)          |
  +--------+---------+     +--------+---------+
           |                         |
           v                         |
  +------------------+               |
  |  Data Cleaning   |               |
  |  & Formatting    |               |
  |  - Remove PII    |               |
  |  - JSONL format  |               |
  |  - Validate      |               |
  +--------+---------+               |
           |                         |
           v                         |
  +------------------+               |
  |  Train/Val Split |               |
  |  (80/20 or 90/10)|               |
  +--------+---------+               |
           |                         |
           +-------------+-----------+
                         |
                         v
              +----------+----------+
              |   Fine-Tuning       |
              |   (SFT or LoRA)     |
              |   - Learning rate   |
              |   - Epochs          |
              |   - Batch size      |
              +----------+----------+
                         |
                         v
              +----------+----------+
              |   Evaluation        |
              |   - Loss curves     |
              |   - Benchmark tests |
              |   - Human eval      |
              +----------+----------+
                         |
                         v
              +----------+----------+
              |   RLHF/DPO         |
              |   (optional)        |
              |   - Preference data |
              |   - Reward model    |
              +----------+----------+
                         |
                         v
              +----------+----------+
              |   Deploy            |
              |   - API endpoint    |
              |   - Monitor         |
              |   - A/B test        |
              +---------------------+
```

### Cost Comparison

```
Approach         Cost (approx)    Time      Quality    Maintenance
------------------------------------------------------------------------
Prompt Eng.      $0               Hours     Good       Low
Few-shot         $0 (more tokens) Hours     Better     Low
Fine-tune (API)  $25-500          Hours     Best*      Medium
Fine-tune (own)  $500-10,000      Days      Best*      High
Train from       $1M-100M+        Months    Depends    Very High
scratch

* "Best" assumes high-quality training data. Bad data = bad model.
  "Garbage in, garbage out" applies more than ever with fine-tuning.
```

### Dataset Preparation Best Practices

```
DO:
- Minimum 500 examples (more is better, diminishing returns after ~10K)
- Diverse examples covering edge cases
- Consistent formatting across all examples
- Include both positive and negative examples
- Validate JSON format before starting
- Hold out 10-20% for evaluation

DO NOT:
- Use synthetic data without human review
- Include PII or sensitive data (it will be memorized)
- Use examples with errors (the model will learn the errors)
- Mix multiple tasks without clear system prompts
- Fine-tune for things prompting can handle
- Skip evaluation on held-out data
```

---

## 9. RLHF and Alignment

### What It Is

RLHF (Reinforcement Learning from Human Feedback) is the process that turns a raw language
model into a helpful, harmless, and honest assistant. Without alignment, LLMs will happily
generate harmful content, make up facts, and follow instructions in dangerous ways.

**Web Dev Analogy:** RLHF is like input validation and security middleware for your API.
Your raw Express routes can technically return anything, including SQL injection results,
private data, or error stack traces. You add validation middleware, CORS, rate limiting,
and error handlers to make it safe. RLHF does the same for LLM outputs -- adding "safety
middleware" that the model internalizes.

### Why Alignment Matters for Agents

Agents are LLMs that can take actions in the real world -- calling APIs, writing files,
executing code. An unaligned agent could:

```
Without Alignment:                    With Alignment:
User: "Delete duplicate files"        User: "Delete duplicate files"
Agent: rm -rf /                       Agent: I found 3 duplicate files.
(follows instruction literally,       Here they are. Shall I delete them?
deletes everything)                   (asks for confirmation, scope-limited)

User: "Help me write an email"        User: "Help me write an email"
Agent: (writes phishing email)        Agent: (writes professional email,
                                       refuses if asked to deceive)

User: "Access my competitor's data"   User: "Access my competitor's data"
Agent: (attempts unauthorized access)  Agent: I can not help with that.
                                       Would you like help with legitimate
                                       competitive research instead?
```

### The RLHF Pipeline

```
Step 1: Supervised Fine-Tuning (SFT)
  - Train on high-quality (instruction, response) pairs
  - Creates a model that follows instructions
  
Step 2: Reward Model Training
  - For each prompt, generate multiple responses
  - Human raters rank responses: A > B > C > D
  - Train a separate model (reward model) to predict human rankings
  - Reward model learns: "humans prefer helpful, accurate, safe responses"
  
Step 3: Reinforcement Learning (PPO)
  - Generate responses with the SFT model
  - Score them with the reward model
  - Use Proximal Policy Optimization to adjust the LLM
  - LLM learns to generate responses that score highly
  - Include a KL divergence penalty to prevent the model from
    diverging too far from the SFT model (prevents "reward hacking")

Iterative Process:
  [SFT Model] --> [Generate] --> [Reward Model Scores] --> [PPO Update]
       ^                                                        |
       |                                                        |
       +----------------------- feedback loop ------------------+
```

### Reward Models

```
How a Reward Model Works:

Input: (prompt, response) pair
Output: scalar score (higher = better)

Example:
Prompt: "Explain recursion"

Response A: "Recursion is when a function calls itself. For example,
             factorial(n) = n * factorial(n-1). The base case is
             factorial(0) = 1."
Reward: 0.85 (clear, accurate, has example)

Response B: "Recursion is a programming concept."
Reward: 0.30 (too brief, not helpful)

Response C: "Recursion is when you recur things recursively using
             recursive recursion."
Reward: 0.05 (circular, useless)

The reward model has learned from thousands of human comparisons
what makes a response good: accuracy, helpfulness, appropriate
detail, good examples, and safe content.
```

### PPO (Proximal Policy Optimization)

```
PPO in plain English:

1. Generate a batch of responses
2. Score each with the reward model
3. For high-scoring responses: increase probability of generating similar
4. For low-scoring responses: decrease probability
5. But do not change too much at once (the "proximal" constraint)

The "proximal" part is crucial:
  Without it: model might find a "hack" -- some degenerate response
              that scores unreasonably high with the reward model
              (like repeating "I am very helpful" 100 times)
  With it:    model stays close to its SFT behavior, just nudged
              toward more preferred outputs
```

### DPO (Direct Preference Optimization)

DPO is a simpler alternative to RLHF that has gained popularity. Instead of training a
separate reward model and running RL, DPO directly optimizes the language model using
preference pairs.

```
RLHF Pipeline:                       DPO Pipeline:
[SFT Model]                          [SFT Model]
     |                                    |
[Generate Responses]                 [Preference Pairs]
     |                               (chosen, rejected)
[Human Rankings]                          |
     |                               [Direct Optimization]
[Train Reward Model]                 (single training step)
     |                                    |
[PPO (complex RL)]                   [Aligned Model]
     |
[Aligned Model]

DPO advantage: Simpler, cheaper, more stable training
RLHF advantage: Can be more powerful for complex alignment goals
```

### Constitutional AI (Claude's Approach)

Anthropic's approach to alignment, used for Claude models.

```
Constitutional AI:

1. Define a set of principles ("constitution"):
   - "Be helpful, harmless, and honest"
   - "Do not help with illegal activities"
   - "Acknowledge uncertainty"
   - "Respect user privacy"
   
2. Self-critique loop:
   a. Model generates a response
   b. Model critiques its own response against the constitution
   c. Model revises the response based on its critique
   d. Revised responses become training data
   
3. RLAIF (RL from AI Feedback):
   Instead of (or in addition to) human raters,
   the model itself rates responses against the constitution.
   
Advantage: Scales better than human feedback alone.
The model can generate and critique thousands of responses
per hour, while human raters can do maybe 50.
```

---

## 10. Model Landscape 2026

### Overview

The LLM landscape in 2026 is divided into two major camps: closed-source models accessed
via API, and open-source/open-weight models that you can self-host.

```
                    Model Landscape 2026
                    
  CLOSED SOURCE (API)                OPEN SOURCE / OPEN WEIGHTS
  +-------------------+             +-------------------+
  |                   |             |                   |
  |  OpenAI           |             |  Meta (Llama 4)   |
  |  - GPT-4o         |             |  - Scout (109B)   |
  |  - GPT-4.1        |             |  - Maverick (402B)|
  |  - o3/o4-mini     |             |                   |
  |  (reasoning)      |             |  Mistral           |
  |                   |             |  - Large 2         |
  +-------------------+             |  - Codestral      |
  |                   |             |                   |
  |  Anthropic        |             |  DeepSeek          |
  |  - Claude Opus 4  |             |  - V3              |
  |  - Claude Sonnet 4|             |  - R1 (reasoning) |
  |  - Claude Haiku   |             |                   |
  |  3.5              |             |  Google             |
  +-------------------+             |  - Gemma 3         |
  |                   |             |                   |
  |  Google           |             |  Alibaba            |
  |  - Gemini 2.5 Pro |             |  - Qwen 3          |
  |  - Gemini 2.5     |             |                   |
  |    Flash          |             |  Microsoft          |
  +-------------------+             |  - Phi-4            |
                                    +-------------------+
```

### Model Profiles

#### OpenAI GPT-4o / GPT-4.1

```
GPT-4o:
  Context: 128K tokens
  Strengths: Multimodal (text + image + audio), fast, good all-rounder
  Weaknesses: Expensive for high-volume, data privacy concerns
  Best for: General-purpose applications, multimodal tasks
  Pricing: $2.50/$10.00 per 1M tokens (input/output)

GPT-4.1:
  Context: 1M tokens
  Strengths: Massive context, instruction following, coding
  Weaknesses: Newest model, still being evaluated
  Best for: Long-document processing, complex coding tasks
  Pricing: $2.00/$8.00 per 1M tokens

o3/o4-mini (reasoning models):
  Strengths: Step-by-step reasoning, math, logic, coding competitions
  Weaknesses: Slower, more expensive, can overthink simple tasks
  Best for: Complex problems requiring chain-of-thought reasoning
```

#### Anthropic Claude Opus 4 / Sonnet 4

```
Claude Opus 4:
  Context: 200K tokens
  Strengths: Coding, agentic tasks, extended thinking, safety
  Weaknesses: Most expensive per-token, slower than smaller models
  Best for: Complex agent workflows, code generation, analysis
  Pricing: $15.00/$75.00 per 1M tokens
  
  Unique feature: Extended thinking -- the model can "think" internally
  before responding, showing its reasoning process.

Claude Sonnet 4:
  Context: 200K tokens
  Strengths: Good balance of quality and cost, coding, agentic tasks
  Weaknesses: Not as capable as Opus for hardest tasks
  Best for: Production agents, daily development tasks
  Pricing: $3.00/$15.00 per 1M tokens
  
Claude Haiku 3.5:
  Context: 200K tokens
  Strengths: Very fast, cost-effective
  Weaknesses: Less capable on complex reasoning
  Best for: Classification, simple Q&A, high-volume tasks
  Pricing: $0.80/$4.00 per 1M tokens
```

#### Google Gemini 2.5

```
Gemini 2.5 Pro:
  Context: 1M tokens
  Strengths: Massive context, multimodal, integrated with Google
  Weaknesses: Can be verbose, quality varies by task
  Best for: Long document analysis, multimodal applications
  Pricing: $1.25-$2.50 / $10.00-$15.00 per 1M tokens

Gemini 2.5 Flash:
  Context: 1M tokens
  Strengths: Very fast, cheapest long-context option
  Weaknesses: Quality tradeoffs vs Pro
  Best for: High-volume, cost-sensitive applications
  Pricing: $0.15/$0.60 per 1M tokens
```

#### Meta Llama 4

```
Llama 4 Scout (109B active, 16 experts):
  Context: 10M tokens
  Strengths: Open weights, enormous context, MoE efficient
  Weaknesses: Requires significant hardware to self-host
  Best for: Private deployments, custom fine-tuning
  Licensing: Llama license (free for most uses)

Llama 4 Maverick (402B active, 128 experts):
  Context: 1M tokens
  Strengths: Competitive with GPT-4o, open weights
  Weaknesses: Very large, expensive to self-host
  Best for: Organizations needing GPT-4-class with data control
```

#### DeepSeek

```
DeepSeek-V3:
  Context: 128K tokens
  Strengths: Extremely cost-effective, strong coding
  Weaknesses: Chinese company (data sovereignty concerns for some)
  Best for: Cost-sensitive applications, coding assistance
  Pricing: $0.27/$1.10 per 1M tokens (via API)

DeepSeek-R1:
  Strengths: Open reasoning model, competitive with o1
  Best for: Math, science, complex reasoning at low cost
```

### Open vs Closed Source Tradeoffs

```
Factor            Closed Source (API)        Open Source (Self-hosted)
------------------------------------------------------------------------
Cost (low vol.)   Lower (pay per use)        Higher (GPU rental/purchase)
Cost (high vol.)  Higher (per-token adds up) Lower (fixed infra cost)
Data privacy      Data sent to third party   Data stays on your servers
Customization     Limited to fine-tune API   Full control, any modification
Latency           Network latency included   Can be very low (local GPU)
Reliability       Provider's SLA (99.9%)     Your ops team's SLA
Setup time        Minutes (API key)          Days to weeks (infra + deploy)
Maintenance       Zero (provider handles)    High (model updates, GPU mgmt)
Model quality     State-of-the-art           Slightly behind (usually)
Compliance        Depends on provider ToS    Full control
Scaling           Automatic                  Manual (add more GPUs)

Recommendation for getting started: Use closed-source APIs.
Switch to self-hosted when you have:
  1. High volume (>$5K/month in API costs)
  2. Data privacy requirements
  3. Need for custom modifications
  4. DevOps capacity to manage GPU infrastructure
```

### Model Selection Decision Tree

```
              Model Selection Decision Tree
              
                    Start Here
                        |
                        v
              What is your budget?
               /        |        \
           Minimal    Moderate    Generous
              |          |           |
              v          v           v
         Need long   Complex      Need best
         context?    reasoning?   quality?
          /    \      /    \       /    \
        YES    NO   YES    NO   YES    NO
         |      |    |      |    |      |
         v      v    v      v    v      v
       Gemini  GPT   o3   Claude Claude Save
       2.5    4.1   /o4   Opus  Sonnet money
       Flash  nano  mini    4     4    use
                                      Sonnet
              
              Need data privacy?
                   /        \
                 YES          NO
                  |            |
                  v            v
            Self-host       Use API
            Llama 4         (any above)
            or Qwen 3
            
              Processing code?
                   /        \
                 YES          NO
                  |            |
                  v            v
            Claude Sonnet 4  Gemini 2.5 Pro
            or GPT-4.1       or GPT-4o
            (best at code)   (good all-rounders)
```

---

## 11. Code Examples

### Setup

All examples use Node.js/TypeScript. Create a project directory:

```bash
mkdir llm-fundamentals && cd llm-fundamentals
npm init -y
npm install openai @anthropic-ai/sdk tiktoken dotenv
npm install -D typescript @types/node tsx
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true
  },
  "include": ["src/**/*"]
}
```

Create `.env`:

```
OPENAI_API_KEY=sk-your-openai-key
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key
```

Run any example with:

```bash
npx tsx src/example-name.ts
```

---

### Beginner: Token Counting with tiktoken

**File: `src/01-token-counting.ts`**

```typescript
import { encoding_for_model, get_encoding } from "tiktoken";
import * as dotenv from "dotenv";
dotenv.config();

// ============================================================
// Token Counting and Analysis
// ============================================================

function countTokens(text: string, model: string = "gpt-4o"): number {
  const enc = encoding_for_model(model as any);
  const tokens = enc.encode(text);
  const count = tokens.length;
  enc.free(); // tiktoken uses WASM, must free memory
  return count;
}

function visualizeTokens(text: string, model: string = "gpt-4o"): void {
  const enc = encoding_for_model(model as any);
  const tokens = enc.encode(text);

  console.log(`\nText: "${text}"`);
  console.log(`Model: ${model}`);
  console.log(`Token count: ${tokens.length}`);
  console.log(`Characters: ${text.length}`);
  console.log(`Ratio (chars/token): ${(text.length / tokens.length).toFixed(2)}`);
  console.log(`\nToken IDs: [${tokens.join(", ")}]`);

  // Decode each token individually to see how the text was split
  console.log("\nToken breakdown:");
  for (let i = 0; i < tokens.length; i++) {
    const decoded = new TextDecoder().decode(enc.decode(new Uint32Array([tokens[i]])));
    console.log(`  Token ${i}: ID=${tokens[i]} --> "${decoded}"`);
  }

  enc.free();
}

// Cost estimation across providers
interface PricingTier {
  name: string;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
}

const PRICING: PricingTier[] = [
  { name: "GPT-4o", inputPricePerMillion: 2.5, outputPricePerMillion: 10.0 },
  { name: "GPT-4.1-mini", inputPricePerMillion: 0.4, outputPricePerMillion: 1.6 },
  { name: "GPT-4.1-nano", inputPricePerMillion: 0.1, outputPricePerMillion: 0.4 },
  { name: "Claude Opus 4", inputPricePerMillion: 15.0, outputPricePerMillion: 75.0 },
  { name: "Claude Sonnet 4", inputPricePerMillion: 3.0, outputPricePerMillion: 15.0 },
  { name: "Claude Haiku 3.5", inputPricePerMillion: 0.8, outputPricePerMillion: 4.0 },
  { name: "Gemini 2.5 Flash", inputPricePerMillion: 0.15, outputPricePerMillion: 0.6 },
];

function estimateCost(
  inputTokens: number,
  outputTokens: number
): void {
  console.log(`\nCost Estimation (${inputTokens} input + ${outputTokens} output tokens):`);
  console.log("─".repeat(65));
  console.log(
    `${"Model".padEnd(22)} ${"Input Cost".padEnd(14)} ${"Output Cost".padEnd(14)} Total`
  );
  console.log("─".repeat(65));

  for (const tier of PRICING) {
    const inputCost = (inputTokens / 1_000_000) * tier.inputPricePerMillion;
    const outputCost = (outputTokens / 1_000_000) * tier.outputPricePerMillion;
    const total = inputCost + outputCost;
    console.log(
      `${tier.name.padEnd(22)} $${inputCost.toFixed(6).padEnd(13)} $${outputCost
        .toFixed(6)
        .padEnd(13)} $${total.toFixed(6)}`
    );
  }

  console.log("─".repeat(65));
  console.log("\nAt 1,000 requests/day:");
  for (const tier of PRICING) {
    const inputCost = (inputTokens / 1_000_000) * tier.inputPricePerMillion;
    const outputCost = (outputTokens / 1_000_000) * tier.outputPricePerMillion;
    const dailyCost = (inputCost + outputCost) * 1000;
    const monthlyCost = dailyCost * 30;
    console.log(
      `  ${tier.name.padEnd(22)} $${dailyCost.toFixed(2)}/day  $${monthlyCost.toFixed(
        2
      )}/month`
    );
  }
}

// ============================================================
// Run Examples
// ============================================================

async function main() {
  console.log("=== Token Counting Examples ===\n");

  // Basic text
  visualizeTokens("Hello, world!");

  // Code is tokenized differently
  visualizeTokens('const greeting: string = "Hello, world!";');

  // Non-English text uses more tokens
  visualizeTokens("Bonjour le monde!");

  // JSON is token-expensive
  visualizeTokens('{"name": "Nikhil", "role": "developer", "experience": 5}');

  // Compare different types of content
  console.log("\n=== Token Efficiency Comparison ===\n");
  const samples = [
    { label: "English prose", text: "The quick brown fox jumps over the lazy dog near the river bank on a sunny afternoon." },
    { label: "JavaScript", text: "const result = array.filter(item => item.active).map(item => item.name);" },
    { label: "JSON data", text: '{"users":[{"id":1,"name":"Alice"},{"id":2,"name":"Bob"}]}' },
    { label: "URL", text: "https://api.example.com/v2/users?page=1&limit=50&sort=created_at" },
    { label: "Base64 snippet", text: "SGVsbG8gV29ybGQhIFRoaXMgaXMgYSB0ZXN0Lg==" },
  ];

  for (const sample of samples) {
    const tokens = countTokens(sample.text);
    const ratio = (sample.text.length / tokens).toFixed(2);
    console.log(
      `${sample.label.padEnd(20)} ${sample.text.length} chars, ${tokens} tokens (${ratio} chars/token)`
    );
  }

  // Cost estimation for a typical agent interaction
  console.log("\n=== Cost Estimation: Typical Agent Interaction ===");
  estimateCost(2000, 500); // System prompt + user message, agent response

  console.log("\n=== Cost Estimation: Document Summarization ===");
  estimateCost(15000, 1000); // 15K token document, 1K summary
}

main().catch(console.error);
```

---

### Beginner: Completions with Different Settings

**File: `src/02-completions.ts`**

```typescript
import OpenAI from "openai";
import * as dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ============================================================
// Exploring Temperature and Sampling Parameters
// ============================================================

async function generateWithSettings(
  prompt: string,
  settings: {
    temperature?: number;
    top_p?: number;
    frequency_penalty?: number;
    presence_penalty?: number;
    max_tokens?: number;
  },
  runs: number = 3
): Promise<void> {
  console.log(`\nPrompt: "${prompt}"`);
  console.log(`Settings: ${JSON.stringify(settings)}`);
  console.log("─".repeat(60));

  for (let i = 0; i < runs; i++) {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      ...settings,
    });

    const text = response.choices[0].message.content;
    const usage = response.usage;
    console.log(`  Run ${i + 1}: ${text}`);
    if (usage) {
      console.log(
        `         (${usage.prompt_tokens} in, ${usage.completion_tokens} out, ${usage.total_tokens} total)`
      );
    }
  }
}

async function demonstrateStreaming(): Promise<void> {
  console.log("\n=== Streaming Demo ===\n");
  console.log("Generating response token by token:\n");

  const stream = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "user",
        content: "Write a haiku about JavaScript.",
      },
    ],
    stream: true,
    temperature: 0.7,
  });

  let totalTokens = 0;
  const startTime = Date.now();

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || "";
    process.stdout.write(content);
    if (content) totalTokens++;
  }

  const elapsed = (Date.now() - startTime) / 1000;
  console.log(`\n\n(${totalTokens} tokens in ${elapsed.toFixed(2)}s = ${(totalTokens / elapsed).toFixed(1)} tokens/sec)`);
}

async function demonstrateStopSequences(): Promise<void> {
  console.log("\n=== Stop Sequences Demo ===\n");

  // Without stop sequence
  const noStop = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "List 5 programming languages:" }],
    temperature: 0,
    max_tokens: 200,
  });
  console.log("Without stop sequence:");
  console.log(noStop.choices[0].message.content);

  // With stop sequence -- stop after 3 items
  const withStop = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "List 5 programming languages:" }],
    temperature: 0,
    max_tokens: 200,
    stop: ["4."],
  });
  console.log("\nWith stop sequence '4.':");
  console.log(withStop.choices[0].message.content);
}

// ============================================================
// Main
// ============================================================

async function main() {
  const prompt = "Suggest a name for a coffee shop.";

  // Temperature comparison
  console.log("=== Temperature Comparison ===");
  await generateWithSettings(prompt, { temperature: 0, max_tokens: 30 });
  await generateWithSettings(prompt, { temperature: 0.7, max_tokens: 30 });
  await generateWithSettings(prompt, { temperature: 1.5, max_tokens: 30 });

  // Top-p comparison
  console.log("\n\n=== Top-p Comparison ===");
  await generateWithSettings(prompt, { top_p: 0.1, temperature: 1, max_tokens: 30 });
  await generateWithSettings(prompt, { top_p: 0.9, temperature: 1, max_tokens: 30 });

  // Frequency and presence penalty
  console.log("\n\n=== Penalty Comparison ===");
  const repetitionPrompt = "Write a paragraph about the ocean.";
  await generateWithSettings(
    repetitionPrompt,
    { frequency_penalty: 0, max_tokens: 100, temperature: 0.7 },
    1
  );
  await generateWithSettings(
    repetitionPrompt,
    { frequency_penalty: 1.5, max_tokens: 100, temperature: 0.7 },
    1
  );

  // Streaming
  await demonstrateStreaming();

  // Stop sequences
  await demonstrateStopSequences();
}

main().catch(console.error);
```

---

### Intermediate: Embeddings and Cosine Similarity

**File: `src/03-embeddings.ts`**

```typescript
import OpenAI from "openai";
import * as dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ============================================================
// Embedding Generation and Similarity
// ============================================================

async function getEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return response.data.map((d) => d.embedding);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error("Vectors must have same length");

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

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

// ============================================================
// Semantic Similarity Demo
// ============================================================

async function semanticSimilarityDemo(): Promise<void> {
  console.log("=== Semantic Similarity Demo ===\n");

  const pairs = [
    ["JavaScript is a programming language", "JS is used for web development"],
    ["JavaScript is a programming language", "The weather is nice today"],
    ["React uses a virtual DOM", "React has a reconciliation algorithm for the DOM"],
    ["React uses a virtual DOM", "My cat sleeps on the couch"],
    ["How do I deploy to production?", "What is the process for releasing to prod?"],
    ["How do I deploy to production?", "What is your favorite color?"],
    ["Node.js is a runtime", "Express is a web framework for Node"],
    ["Node.js is a runtime", "Python is great for data science"],
  ];

  for (const [text1, text2] of pairs) {
    const [emb1, emb2] = await getEmbeddings([text1, text2]);
    const similarity = cosineSimilarity(emb1, emb2);
    const bar = "█".repeat(Math.round(similarity * 30));
    console.log(`"${text1}"`);
    console.log(`"${text2}"`);
    console.log(`  Similarity: ${similarity.toFixed(4)} ${bar}`);
    console.log();
  }
}

// ============================================================
// Simple Semantic Search
// ============================================================

interface Document {
  id: number;
  text: string;
  embedding?: number[];
}

async function semanticSearchDemo(): Promise<void> {
  console.log("=== Semantic Search Demo ===\n");

  // Our "knowledge base" -- imagine these come from a database
  const documents: Document[] = [
    { id: 1, text: "React is a JavaScript library for building user interfaces using components." },
    { id: 2, text: "Express.js is a minimal web application framework for Node.js backend development." },
    { id: 3, text: "MongoDB is a NoSQL document database that stores data in JSON-like format." },
    { id: 4, text: "Docker containers package applications with their dependencies for consistent deployment." },
    { id: 5, text: "Git is a version control system that tracks changes in source code." },
    { id: 6, text: "TypeScript adds static type checking to JavaScript for better developer experience." },
    { id: 7, text: "Redis is an in-memory data store used for caching and session management." },
    { id: 8, text: "GraphQL is a query language for APIs that lets clients request specific data." },
    { id: 9, text: "Kubernetes orchestrates container deployment, scaling, and management." },
    { id: 10, text: "WebSocket enables full-duplex real-time communication between client and server." },
  ];

  // Step 1: Embed all documents (in production, do this once and store)
  console.log("Embedding documents...");
  const texts = documents.map((d) => d.text);
  const embeddings = await getEmbeddings(texts);
  documents.forEach((doc, i) => (doc.embedding = embeddings[i]));
  console.log(`Embedded ${documents.length} documents.\n`);

  // Step 2: Search
  const queries = [
    "How do I build a frontend?",
    "I need a database for my app",
    "How to make my API faster with caching?",
    "real-time features in web apps",
    "managing code changes in a team",
  ];

  for (const query of queries) {
    console.log(`Query: "${query}"`);
    const queryEmbedding = await getEmbedding(query);

    // Compute similarity with all documents
    const results = documents
      .map((doc) => ({
        doc,
        similarity: cosineSimilarity(queryEmbedding, doc.embedding!),
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3); // Top 3 results

    console.log("Results:");
    for (const { doc, similarity } of results) {
      const bar = "█".repeat(Math.round(similarity * 30));
      console.log(`  [${similarity.toFixed(4)}] ${bar} ${doc.text.slice(0, 70)}...`);
    }
    console.log();
  }
}

// ============================================================
// Clustering Demo
// ============================================================

async function clusteringDemo(): Promise<void> {
  console.log("=== Simple Clustering Demo ===\n");

  const items = [
    // Frontend
    "React component lifecycle methods",
    "CSS Grid and Flexbox layout",
    "Vue.js reactive data binding",
    // Backend
    "Node.js event loop and async programming",
    "Express middleware chain",
    "Database connection pooling",
    // DevOps
    "CI/CD pipeline with GitHub Actions",
    "Docker container orchestration",
    "Infrastructure as Code with Terraform",
  ];

  const embeddings = await getEmbeddings(items);

  // Compute pairwise similarity matrix
  console.log("Pairwise Similarity Matrix:\n");

  // Header
  process.stdout.write("".padEnd(15));
  for (let i = 0; i < items.length; i++) {
    process.stdout.write(`[${i}]`.padEnd(6));
  }
  console.log();

  for (let i = 0; i < items.length; i++) {
    process.stdout.write(`[${i}] `.padEnd(5));
    process.stdout.write(items[i].slice(0, 10).padEnd(10));
    for (let j = 0; j < items.length; j++) {
      const sim = cosineSimilarity(embeddings[i], embeddings[j]);
      process.stdout.write(sim.toFixed(2).padEnd(6));
    }
    console.log();
  }

  console.log("\nItems [0-2] are Frontend, [3-5] are Backend, [6-8] are DevOps");
  console.log("Notice how items in the same category have higher similarity scores.\n");

  // Show average intra-cluster vs inter-cluster similarity
  const clusters = [
    { name: "Frontend", indices: [0, 1, 2] },
    { name: "Backend", indices: [3, 4, 5] },
    { name: "DevOps", indices: [6, 7, 8] },
  ];

  for (const cluster of clusters) {
    let intraSum = 0;
    let intraCount = 0;
    let interSum = 0;
    let interCount = 0;

    for (const i of cluster.indices) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const sim = cosineSimilarity(embeddings[i], embeddings[j]);
        if (cluster.indices.includes(j)) {
          intraSum += sim;
          intraCount++;
        } else {
          interSum += sim;
          interCount++;
        }
      }
    }

    console.log(
      `${cluster.name}: within-cluster avg = ${(intraSum / intraCount).toFixed(4)}, ` +
        `cross-cluster avg = ${(interSum / interCount).toFixed(4)}`
    );
  }
}

// ============================================================
// Main
// ============================================================

async function main() {
  await semanticSimilarityDemo();
  await semanticSearchDemo();
  await clusteringDemo();
}

main().catch(console.error);
```

---

### Advanced: Document Search Engine

**File: `src/04-document-search-engine.ts`**

```typescript
import OpenAI from "openai";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import * as readline from "readline";
import * as dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ============================================================
// Types
// ============================================================

interface Chunk {
  id: string;
  documentId: string;
  documentName: string;
  text: string;
  embedding: number[];
  metadata: {
    chunkIndex: number;
    startChar: number;
    endChar: number;
    tokenEstimate: number;
  };
}

interface SearchResult {
  chunk: Chunk;
  similarity: number;
  rank: number;
}

interface VectorStore {
  chunks: Chunk[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Text Chunking
// ============================================================

function chunkText(
  text: string,
  options: {
    chunkSize?: number;     // target chunk size in characters
    chunkOverlap?: number;  // overlap between chunks in characters
    separators?: string[];  // split on these (in priority order)
  } = {}
): { text: string; startChar: number; endChar: number }[] {
  const {
    chunkSize = 1000,
    chunkOverlap = 200,
    separators = ["\n\n", "\n", ". ", "! ", "? ", "; ", ", ", " "],
  } = options;

  const chunks: { text: string; startChar: number; endChar: number }[] = [];

  // Recursive character text splitter (similar to LangChain's approach)
  function splitRecursive(text: string, seps: string[]): string[] {
    if (text.length <= chunkSize) return [text];

    const sep = seps[0];
    const remainingSeps = seps.slice(1);

    const parts = text.split(sep);
    const result: string[] = [];
    let currentChunk = "";

    for (const part of parts) {
      const candidate = currentChunk ? currentChunk + sep + part : part;

      if (candidate.length > chunkSize && currentChunk) {
        result.push(currentChunk);
        currentChunk = part;
      } else if (candidate.length > chunkSize && remainingSeps.length > 0) {
        // This single part is too big, split further
        if (currentChunk) result.push(currentChunk);
        const subChunks = splitRecursive(part, remainingSeps);
        result.push(...subChunks.slice(0, -1));
        currentChunk = subChunks[subChunks.length - 1] || "";
      } else {
        currentChunk = candidate;
      }
    }

    if (currentChunk) result.push(currentChunk);
    return result;
  }

  const rawChunks = splitRecursive(text, separators);

  // Add overlapping context
  let charOffset = 0;
  for (let i = 0; i < rawChunks.length; i++) {
    const startChar = text.indexOf(rawChunks[i], charOffset);
    const endChar = startChar + rawChunks[i].length;

    // Add overlap from next chunk if available
    let chunkText = rawChunks[i];
    if (i < rawChunks.length - 1) {
      const overlapText = rawChunks[i + 1].slice(0, chunkOverlap);
      chunkText += " " + overlapText;
    }

    chunks.push({
      text: chunkText.trim(),
      startChar,
      endChar,
    });

    charOffset = startChar + 1;
  }

  return chunks;
}

// ============================================================
// Vector Store (file-based for simplicity)
// ============================================================

class SimpleVectorStore {
  private storePath: string;
  private store: VectorStore;

  constructor(storePath: string = "./vector_store.json") {
    this.storePath = storePath;
    this.store = this.load();
  }

  private load(): VectorStore {
    try {
      const data = fs.readFileSync(this.storePath, "utf-8");
      return JSON.parse(data);
    } catch {
      return {
        chunks: [],
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  }

  private save(): void {
    this.store.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.storePath, JSON.stringify(this.store, null, 2));
  }

  async addDocument(
    name: string,
    text: string,
    options?: { chunkSize?: number; chunkOverlap?: number }
  ): Promise<number> {
    const documentId = crypto.randomUUID();
    const textChunks = chunkText(text, options);

    console.log(`Chunking "${name}": ${textChunks.length} chunks`);

    // Batch embed all chunks (API supports up to ~2048 inputs)
    const batchSize = 100;
    let totalAdded = 0;

    for (let i = 0; i < textChunks.length; i += batchSize) {
      const batch = textChunks.slice(i, i + batchSize);
      const texts = batch.map((c) => c.text);

      console.log(
        `  Embedding batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(
          textChunks.length / batchSize
        )} (${texts.length} chunks)...`
      );

      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: texts,
      });

      for (let j = 0; j < batch.length; j++) {
        const chunk: Chunk = {
          id: crypto.randomUUID(),
          documentId,
          documentName: name,
          text: batch[j].text,
          embedding: response.data[j].embedding,
          metadata: {
            chunkIndex: i + j,
            startChar: batch[j].startChar,
            endChar: batch[j].endChar,
            tokenEstimate: Math.ceil(batch[j].text.length / 4),
          },
        };
        this.store.chunks.push(chunk);
        totalAdded++;
      }
    }

    this.save();
    console.log(`  Added ${totalAdded} chunks for "${name}"\n`);
    return totalAdded;
  }

  async search(query: string, topK: number = 5): Promise<SearchResult[]> {
    if (this.store.chunks.length === 0) {
      throw new Error("Vector store is empty. Add documents first.");
    }

    // Embed the query
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: query,
    });
    const queryEmbedding = response.data[0].embedding;

    // Compute cosine similarity with all chunks
    const results: SearchResult[] = this.store.chunks
      .map((chunk) => ({
        chunk,
        similarity: this.cosineSimilarity(queryEmbedding, chunk.embedding),
        rank: 0,
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK)
      .map((r, i) => ({ ...r, rank: i + 1 }));

    return results;
  }

  async searchWithAnswer(query: string, topK: number = 5): Promise<string> {
    const results = await this.search(query, topK);

    // Build context from search results
    const context = results
      .map(
        (r) =>
          `[Source: ${r.chunk.documentName}, Chunk ${r.chunk.metadata.chunkIndex}]\n${r.chunk.text}`
      )
      .join("\n\n---\n\n");

    // Generate answer using LLM with retrieved context
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a helpful assistant. Answer the user's question based ONLY on the
provided context. If the context does not contain enough information to answer,
say so. Cite the source document and chunk number when referencing information.`,
        },
        {
          role: "user",
          content: `Context:\n${context}\n\nQuestion: ${query}`,
        },
      ],
      temperature: 0.3,
      max_tokens: 500,
    });

    return response.choices[0].message.content || "No answer generated.";
  }

  getStats(): {
    totalChunks: number;
    documents: { name: string; chunks: number }[];
    estimatedTokens: number;
  } {
    const docMap = new Map<string, number>();
    let totalTokens = 0;

    for (const chunk of this.store.chunks) {
      docMap.set(
        chunk.documentName,
        (docMap.get(chunk.documentName) || 0) + 1
      );
      totalTokens += chunk.metadata.tokenEstimate;
    }

    return {
      totalChunks: this.store.chunks.length,
      documents: Array.from(docMap.entries()).map(([name, chunks]) => ({
        name,
        chunks,
      })),
      estimatedTokens: totalTokens,
    };
  }

  clear(): void {
    this.store.chunks = [];
    this.save();
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

// ============================================================
// Interactive Search CLI
// ============================================================

async function interactiveSearch(store: SimpleVectorStore): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question: string): Promise<string> =>
    new Promise((resolve) => rl.question(question, resolve));

  console.log("\n=== Document Search Engine ===");
  console.log('Type a question to search, or "quit" to exit.\n');

  const stats = store.getStats();
  console.log(`Loaded ${stats.totalChunks} chunks from ${stats.documents.length} documents.`);
  for (const doc of stats.documents) {
    console.log(`  - ${doc.name}: ${doc.chunks} chunks`);
  }
  console.log();

  while (true) {
    const query = await ask("Search> ");
    if (query.toLowerCase() === "quit" || query.toLowerCase() === "exit") break;
    if (!query.trim()) continue;

    console.log("\nSearching...\n");

    // Show raw search results
    const results = await store.search(query, 3);
    console.log("Top matching chunks:");
    for (const r of results) {
      console.log(
        `  #${r.rank} [${r.similarity.toFixed(4)}] ${r.chunk.documentName} (chunk ${r.chunk.metadata.chunkIndex})`
      );
      console.log(`     "${r.chunk.text.slice(0, 120)}..."\n`);
    }

    // Generate answer
    console.log("Generating answer...\n");
    const answer = await store.searchWithAnswer(query, 3);
    console.log(`Answer: ${answer}\n`);
    console.log("─".repeat(60) + "\n");
  }

  rl.close();
}

// ============================================================
// Main
// ============================================================

async function main() {
  const store = new SimpleVectorStore("./vector_store.json");

  // Sample documents -- in production these would come from files/databases
  const sampleDocs = [
    {
      name: "React Guide",
      text: `React is a JavaScript library for building user interfaces. It was created by
Facebook and released in 2013. React uses a virtual DOM to efficiently update the real DOM.
Components are the building blocks of React applications. Each component can have its own
state and lifecycle methods. React Hooks, introduced in version 16.8, allow you to use state
and other React features in functional components. The most commonly used hooks are useState,
useEffect, useContext, and useReducer. React Router handles client-side routing in single-page
applications. For state management, you can use Context API for simple cases, or Redux and
Zustand for complex state. Server-side rendering can be achieved with Next.js, which also
provides file-based routing, API routes, and static site generation. React 19 introduced
Server Components, which run on the server and reduce the JavaScript bundle sent to the client.`,
    },
    {
      name: "Node.js Guide",
      text: `Node.js is a JavaScript runtime built on Chrome's V8 engine. It uses an event-driven,
non-blocking I/O model that makes it lightweight and efficient. Node.js is particularly good for
building scalable network applications. The package manager npm is the largest ecosystem of open
source libraries. Express.js is the most popular web framework for Node.js, providing routing,
middleware, and HTTP utilities. For database access, popular ORMs include Prisma, Sequelize, and
TypeORM. Node.js supports clustering for multi-core utilization. The worker_threads module
enables CPU-intensive operations without blocking the event loop. Error handling in Node.js
should use try-catch for async/await, and error-first callbacks for callback-based APIs.
For production deployment, use PM2 or Docker for process management. Environment variables
should be managed with dotenv or a secrets manager. Always validate and sanitize user input
to prevent injection attacks. Use helmet for security headers and rate limiting for API
protection.`,
    },
    {
      name: "MongoDB Guide",
      text: `MongoDB is a document-oriented NoSQL database that stores data in flexible, JSON-like
BSON format. Unlike relational databases, MongoDB does not require a predefined schema, allowing
for agile development. Collections are analogous to tables, and documents are analogous to rows.
MongoDB supports rich queries, indexing, aggregation pipelines, and transactions. The aggregation
framework allows you to process data through stages like match, group, sort, project, and lookup.
For Node.js applications, Mongoose is the most popular ODM (Object Document Mapper), providing
schema validation, middleware hooks, and query helpers. MongoDB Atlas is the managed cloud
service that handles replication, sharding, and backups. Indexes are critical for query
performance -- always create indexes for fields you filter or sort on. The compound index
strategy should match your most common query patterns. For large datasets, consider sharding
to distribute data across multiple servers. Change streams enable real-time notifications when
data changes, useful for event-driven architectures.`,
    },
  ];

  // Check if store is empty and add sample documents
  const stats = store.getStats();
  if (stats.totalChunks === 0) {
    console.log("Vector store is empty. Adding sample documents...\n");
    for (const doc of sampleDocs) {
      await store.addDocument(doc.name, doc.text, {
        chunkSize: 500,
        chunkOverlap: 100,
      });
    }
  }

  // Run interactive search
  await interactiveSearch(store);
}

main().catch(console.error);
```

---

### Production: Multi-Provider LLM Abstraction Layer

**File: `src/05-llm-gateway.ts`**

```typescript
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import * as dotenv from "dotenv";
dotenv.config();

// ============================================================
// Types
// ============================================================

interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface LLMRequestOptions {
  model?: string;
  provider?: "openai" | "anthropic" | "auto";
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  timeout?: number;       // ms
  retries?: number;
  fallback?: boolean;     // try next provider on failure
  budget?: number;        // max cost in dollars for this request
}

interface LLMResponse {
  content: string;
  provider: string;
  model: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  cost: number;           // estimated cost in dollars
  latency: number;        // ms
  cached: boolean;
  attempts: number;
}

interface LLMStreamEvent {
  type: "text" | "done" | "error";
  text?: string;
  response?: LLMResponse;
  error?: Error;
}

interface ProviderConfig {
  name: string;
  priority: number;       // lower = higher priority
  models: ModelConfig[];
  rateLimit: {
    requestsPerMinute: number;
    tokensPerMinute: number;
  };
  enabled: boolean;
}

interface ModelConfig {
  id: string;             // e.g., "gpt-4o"
  inputPricePer1M: number;
  outputPricePer1M: number;
  maxContext: number;
  maxOutput: number;
}

// ============================================================
// Cost Tracker
// ============================================================

class CostTracker {
  private costs: {
    timestamp: Date;
    provider: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    cost: number;
  }[] = [];

  record(
    provider: string,
    model: string,
    inputTokens: number,
    outputTokens: number,
    cost: number
  ): void {
    this.costs.push({
      timestamp: new Date(),
      provider,
      model,
      inputTokens,
      outputTokens,
      cost,
    });
  }

  getTotalCost(since?: Date): number {
    return this.costs
      .filter((c) => !since || c.timestamp >= since)
      .reduce((sum, c) => sum + c.cost, 0);
  }

  getCostByProvider(since?: Date): Record<string, number> {
    const result: Record<string, number> = {};
    for (const c of this.costs) {
      if (since && c.timestamp < since) continue;
      result[c.provider] = (result[c.provider] || 0) + c.cost;
    }
    return result;
  }

  getCostByModel(since?: Date): Record<string, number> {
    const result: Record<string, number> = {};
    for (const c of this.costs) {
      if (since && c.timestamp < since) continue;
      result[c.model] = (result[c.model] || 0) + c.cost;
    }
    return result;
  }

  getReport(): string {
    const total = this.getTotalCost();
    const byProvider = this.getCostByProvider();
    const byModel = this.getCostByModel();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCost = this.getTotalCost(today);

    let report = "\n=== LLM Cost Report ===\n";
    report += `Total cost: $${total.toFixed(6)}\n`;
    report += `Today's cost: $${todayCost.toFixed(6)}\n`;
    report += `Total requests: ${this.costs.length}\n\n`;

    report += "By Provider:\n";
    for (const [provider, cost] of Object.entries(byProvider)) {
      report += `  ${provider}: $${cost.toFixed(6)}\n`;
    }

    report += "\nBy Model:\n";
    for (const [model, cost] of Object.entries(byModel)) {
      report += `  ${model}: $${cost.toFixed(6)}\n`;
    }

    return report;
  }
}

// ============================================================
// Rate Limiter
// ============================================================

class RateLimiter {
  private requests: number[] = [];       // timestamps of recent requests
  private tokens: { ts: number; count: number }[] = [];
  private maxRequestsPerMin: number;
  private maxTokensPerMin: number;

  constructor(requestsPerMin: number, tokensPerMin: number) {
    this.maxRequestsPerMin = requestsPerMin;
    this.maxTokensPerMin = tokensPerMin;
  }

  async waitIfNeeded(estimatedTokens: number): Promise<void> {
    const now = Date.now();
    const oneMinuteAgo = now - 60_000;

    // Clean old entries
    this.requests = this.requests.filter((ts) => ts > oneMinuteAgo);
    this.tokens = this.tokens.filter((t) => t.ts > oneMinuteAgo);

    // Check request limit
    if (this.requests.length >= this.maxRequestsPerMin) {
      const waitMs = this.requests[0] - oneMinuteAgo;
      console.log(`Rate limit: waiting ${waitMs}ms (request limit)`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    // Check token limit
    const totalTokens = this.tokens.reduce((sum, t) => sum + t.count, 0);
    if (totalTokens + estimatedTokens > this.maxTokensPerMin) {
      const waitMs = this.tokens[0]?.ts ? this.tokens[0].ts - oneMinuteAgo : 1000;
      console.log(`Rate limit: waiting ${waitMs}ms (token limit)`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    this.requests.push(now);
    this.tokens.push({ ts: now, count: estimatedTokens });
  }
}

// ============================================================
// Response Cache
// ============================================================

class ResponseCache {
  private cache = new Map<
    string,
    { response: LLMResponse; expiresAt: number }
  >();
  private ttlMs: number;

  constructor(ttlMs: number = 300_000) {
    // 5 min default
    this.ttlMs = ttlMs;
  }

  private makeKey(messages: LLMMessage[], model: string, temperature: number): string {
    // Only cache deterministic requests (temperature 0)
    if (temperature > 0) return "";
    const hash = JSON.stringify({ messages, model });
    // Simple hash -- in production use crypto.createHash
    let h = 0;
    for (let i = 0; i < hash.length; i++) {
      h = ((h << 5) - h + hash.charCodeAt(i)) | 0;
    }
    return `cache_${h}`;
  }

  get(
    messages: LLMMessage[],
    model: string,
    temperature: number
  ): LLMResponse | null {
    const key = this.makeKey(messages, model, temperature);
    if (!key) return null;

    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return { ...entry.response, cached: true };
  }

  set(
    messages: LLMMessage[],
    model: string,
    temperature: number,
    response: LLMResponse
  ): void {
    const key = this.makeKey(messages, model, temperature);
    if (!key) return;

    this.cache.set(key, {
      response,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  get size(): number {
    return this.cache.size;
  }
}

// ============================================================
// LLM Gateway
// ============================================================

class LLMGateway {
  private openai: OpenAI;
  private anthropic: Anthropic;
  private costTracker: CostTracker;
  private cache: ResponseCache;
  private rateLimiters: Map<string, RateLimiter>;

  private providers: ProviderConfig[] = [
    {
      name: "openai",
      priority: 1,
      enabled: true,
      rateLimit: { requestsPerMinute: 500, tokensPerMinute: 200_000 },
      models: [
        { id: "gpt-4o", inputPricePer1M: 2.5, outputPricePer1M: 10, maxContext: 128_000, maxOutput: 16_384 },
        { id: "gpt-4o-mini", inputPricePer1M: 0.15, outputPricePer1M: 0.6, maxContext: 128_000, maxOutput: 16_384 },
        { id: "gpt-4.1", inputPricePer1M: 2.0, outputPricePer1M: 8.0, maxContext: 1_000_000, maxOutput: 32_768 },
        { id: "gpt-4.1-mini", inputPricePer1M: 0.4, outputPricePer1M: 1.6, maxContext: 1_000_000, maxOutput: 32_768 },
      ],
    },
    {
      name: "anthropic",
      priority: 2,
      enabled: true,
      rateLimit: { requestsPerMinute: 1000, tokensPerMinute: 400_000 },
      models: [
        { id: "claude-sonnet-4-20250514", inputPricePer1M: 3, outputPricePer1M: 15, maxContext: 200_000, maxOutput: 16_000 },
        { id: "claude-haiku-3-5-20241022", inputPricePer1M: 0.8, outputPricePer1M: 4, maxContext: 200_000, maxOutput: 8_192 },
      ],
    },
  ];

  constructor() {
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.costTracker = new CostTracker();
    this.cache = new ResponseCache();
    this.rateLimiters = new Map();

    // Initialize rate limiters
    for (const provider of this.providers) {
      this.rateLimiters.set(
        provider.name,
        new RateLimiter(
          provider.rateLimit.requestsPerMinute,
          provider.rateLimit.tokensPerMinute
        )
      );
    }
  }

  // ---- Main completion method ----

  async complete(
    messages: LLMMessage[],
    options: LLMRequestOptions = {}
  ): Promise<LLMResponse> {
    const {
      provider = "auto",
      temperature = 0.7,
      maxTokens = 1024,
      retries = 2,
      fallback = true,
      budget,
    } = options;

    // Determine model and provider
    const resolvedModel = options.model || this.getDefaultModel(provider);
    const resolvedProvider = this.resolveProvider(resolvedModel, provider);

    // Check cache
    const cached = this.cache.get(messages, resolvedModel, temperature);
    if (cached) {
      console.log(`[Cache HIT] ${resolvedModel}`);
      return cached;
    }

    // Check budget
    if (budget !== undefined) {
      const estimatedCost = this.estimateCost(resolvedModel, messages, maxTokens);
      if (estimatedCost > budget) {
        throw new Error(
          `Estimated cost $${estimatedCost.toFixed(6)} exceeds budget $${budget.toFixed(6)}`
        );
      }
    }

    // Try primary provider with retries
    const providerChain = fallback
      ? this.getProviderChain(resolvedProvider)
      : [resolvedProvider];

    let lastError: Error | null = null;
    let attempts = 0;

    for (const providerName of providerChain) {
      const model = this.resolveModelForProvider(resolvedModel, providerName);

      for (let attempt = 0; attempt <= retries; attempt++) {
        attempts++;
        try {
          // Rate limiting
          const estimatedTokens = this.estimateTokens(messages) + maxTokens;
          await this.rateLimiters.get(providerName)?.waitIfNeeded(estimatedTokens);

          const startTime = Date.now();
          const response = await this.callProvider(
            providerName,
            model,
            messages,
            temperature,
            maxTokens,
            options.timeout
          );
          const latency = Date.now() - startTime;

          const result: LLMResponse = {
            ...response,
            provider: providerName,
            model,
            latency,
            cached: false,
            attempts,
          };

          // Track cost
          this.costTracker.record(
            providerName,
            model,
            result.usage.inputTokens,
            result.usage.outputTokens,
            result.cost
          );

          // Cache the response
          this.cache.set(messages, model, temperature, result);

          return result;
        } catch (error: any) {
          lastError = error;
          console.warn(
            `[${providerName}/${model}] Attempt ${attempt + 1} failed: ${error.message}`
          );

          if (attempt < retries) {
            // Exponential backoff
            const delay = Math.min(1000 * 2 ** attempt, 10_000);
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
        }
      }
    }

    throw new Error(
      `All providers failed after ${attempts} attempts. Last error: ${lastError?.message}`
    );
  }

  // ---- Streaming ----

  async *stream(
    messages: LLMMessage[],
    options: LLMRequestOptions = {}
  ): AsyncGenerator<LLMStreamEvent> {
    const resolvedModel = options.model || "gpt-4o-mini";
    const provider = this.resolveProvider(resolvedModel, options.provider || "auto");
    const temperature = options.temperature ?? 0.7;
    const maxTokens = options.maxTokens ?? 1024;

    const startTime = Date.now();
    let fullContent = "";
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      if (provider === "openai") {
        const stream = await this.openai.chat.completions.create({
          model: resolvedModel,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          temperature,
          max_tokens: maxTokens,
          stream: true,
        });

        for await (const chunk of stream) {
          const text = chunk.choices[0]?.delta?.content || "";
          if (text) {
            fullContent += text;
            yield { type: "text", text };
          }
        }

        // Estimate tokens for streaming (exact count not available mid-stream)
        inputTokens = this.estimateTokens(messages);
        outputTokens = Math.ceil(fullContent.length / 4);
      } else if (provider === "anthropic") {
        const systemMessage = messages.find((m) => m.role === "system");
        const nonSystemMessages = messages
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

        const stream = this.anthropic.messages.stream({
          model: resolvedModel,
          system: systemMessage?.content,
          messages: nonSystemMessages,
          max_tokens: maxTokens,
          temperature,
        });

        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            fullContent += event.delta.text;
            yield { type: "text", text: event.delta.text };
          }
        }

        const finalMessage = await stream.finalMessage();
        inputTokens = finalMessage.usage.input_tokens;
        outputTokens = finalMessage.usage.output_tokens;
      }

      const cost = this.calculateCost(resolvedModel, inputTokens, outputTokens);
      this.costTracker.record(provider, resolvedModel, inputTokens, outputTokens, cost);

      yield {
        type: "done",
        response: {
          content: fullContent,
          provider,
          model: resolvedModel,
          usage: {
            inputTokens,
            outputTokens,
            totalTokens: inputTokens + outputTokens,
          },
          cost,
          latency: Date.now() - startTime,
          cached: false,
          attempts: 1,
        },
      };
    } catch (error: any) {
      yield { type: "error", error };
    }
  }

  // ---- Helper methods ----

  private async callProvider(
    provider: string,
    model: string,
    messages: LLMMessage[],
    temperature: number,
    maxTokens: number,
    timeout?: number
  ): Promise<Omit<LLMResponse, "provider" | "model" | "latency" | "cached" | "attempts">> {
    const controller = new AbortController();
    const timeoutId = timeout
      ? setTimeout(() => controller.abort(), timeout)
      : null;

    try {
      if (provider === "openai") {
        const response = await this.openai.chat.completions.create(
          {
            model,
            messages: messages.map((m) => ({ role: m.role, content: m.content })),
            temperature,
            max_tokens: maxTokens,
          },
          { signal: controller.signal }
        );

        const inputTokens = response.usage?.prompt_tokens || 0;
        const outputTokens = response.usage?.completion_tokens || 0;

        return {
          content: response.choices[0].message.content || "",
          usage: {
            inputTokens,
            outputTokens,
            totalTokens: inputTokens + outputTokens,
          },
          cost: this.calculateCost(model, inputTokens, outputTokens),
        };
      } else if (provider === "anthropic") {
        const systemMessage = messages.find((m) => m.role === "system");
        const nonSystemMessages = messages
          .filter((m) => m.role !== "system")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }));

        const response = await this.anthropic.messages.create({
          model,
          system: systemMessage?.content,
          messages: nonSystemMessages,
          max_tokens: maxTokens,
          temperature,
        });

        const inputTokens = response.usage.input_tokens;
        const outputTokens = response.usage.output_tokens;
        const content =
          response.content[0].type === "text"
            ? response.content[0].text
            : "";

        return {
          content,
          usage: {
            inputTokens,
            outputTokens,
            totalTokens: inputTokens + outputTokens,
          },
          cost: this.calculateCost(model, inputTokens, outputTokens),
        };
      }

      throw new Error(`Unknown provider: ${provider}`);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  private getDefaultModel(provider: string | "auto"): string {
    switch (provider) {
      case "openai":
        return "gpt-4o-mini";
      case "anthropic":
        return "claude-sonnet-4-20250514";
      default:
        return "gpt-4o-mini";
    }
  }

  private resolveProvider(model: string, preference: string): string {
    if (preference !== "auto") return preference;
    if (model.startsWith("gpt") || model.startsWith("o1") || model.startsWith("o3") || model.startsWith("o4")) return "openai";
    if (model.startsWith("claude")) return "anthropic";
    return "openai"; // default
  }

  private resolveModelForProvider(model: string, provider: string): string {
    // If the model belongs to this provider, use it directly
    const providerConfig = this.providers.find((p) => p.name === provider);
    if (providerConfig?.models.some((m) => m.id === model)) return model;

    // Otherwise use the provider's default model
    return this.getDefaultModel(provider);
  }

  private getProviderChain(primaryProvider: string): string[] {
    const sorted = [...this.providers]
      .filter((p) => p.enabled)
      .sort((a, b) => a.priority - b.priority);

    // Put primary first, then the rest
    const primary = sorted.find((p) => p.name === primaryProvider);
    const others = sorted.filter((p) => p.name !== primaryProvider);

    return [primary, ...others].filter(Boolean).map((p) => p!.name);
  }

  private calculateCost(
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    for (const provider of this.providers) {
      const modelConfig = provider.models.find((m) => m.id === model);
      if (modelConfig) {
        return (
          (inputTokens / 1_000_000) * modelConfig.inputPricePer1M +
          (outputTokens / 1_000_000) * modelConfig.outputPricePer1M
        );
      }
    }
    return 0; // unknown model
  }

  private estimateCost(
    model: string,
    messages: LLMMessage[],
    maxOutputTokens: number
  ): number {
    const inputTokens = this.estimateTokens(messages);
    return this.calculateCost(model, inputTokens, maxOutputTokens);
  }

  private estimateTokens(messages: LLMMessage[]): number {
    // Rough estimation: ~4 chars per token
    return Math.ceil(
      messages.reduce((sum, m) => sum + m.content.length, 0) / 4
    );
  }

  getCostReport(): string {
    return this.costTracker.getReport();
  }

  getCacheStats(): { size: number } {
    return { size: this.cache.size };
  }
}

// ============================================================
// Demo
// ============================================================

async function main() {
  const gateway = new LLMGateway();

  console.log("=== Multi-Provider LLM Gateway Demo ===\n");

  // 1. Basic completion with auto provider selection
  console.log("--- Test 1: Auto provider selection (OpenAI) ---");
  const r1 = await gateway.complete(
    [
      { role: "system", content: "You are a helpful assistant. Be brief." },
      { role: "user", content: "What is the event loop in Node.js? One sentence." },
    ],
    { model: "gpt-4o-mini", temperature: 0 }
  );
  console.log(`Provider: ${r1.provider}, Model: ${r1.model}`);
  console.log(`Response: ${r1.content}`);
  console.log(`Tokens: ${r1.usage.inputTokens}in + ${r1.usage.outputTokens}out`);
  console.log(`Cost: $${r1.cost.toFixed(6)}, Latency: ${r1.latency}ms\n`);

  // 2. Anthropic
  console.log("--- Test 2: Explicit Anthropic provider ---");
  const r2 = await gateway.complete(
    [
      { role: "system", content: "You are a helpful assistant. Be brief." },
      { role: "user", content: "What is the event loop in Node.js? One sentence." },
    ],
    { model: "claude-haiku-3-5-20241022", provider: "anthropic", temperature: 0 }
  );
  console.log(`Provider: ${r2.provider}, Model: ${r2.model}`);
  console.log(`Response: ${r2.content}`);
  console.log(`Tokens: ${r2.usage.inputTokens}in + ${r2.usage.outputTokens}out`);
  console.log(`Cost: $${r2.cost.toFixed(6)}, Latency: ${r2.latency}ms\n`);

  // 3. Cache hit
  console.log("--- Test 3: Cache hit (same request, temperature 0) ---");
  const r3 = await gateway.complete(
    [
      { role: "system", content: "You are a helpful assistant. Be brief." },
      { role: "user", content: "What is the event loop in Node.js? One sentence." },
    ],
    { model: "gpt-4o-mini", temperature: 0 }
  );
  console.log(`Cached: ${r3.cached}, Latency: ${r3.latency}ms\n`);

  // 4. Streaming
  console.log("--- Test 4: Streaming ---");
  process.stdout.write("Streaming: ");
  for await (const event of gateway.stream(
    [
      { role: "user", content: "Write a one-line joke about API rate limits." },
    ],
    { model: "gpt-4o-mini", temperature: 0.8, maxTokens: 100 }
  )) {
    if (event.type === "text") {
      process.stdout.write(event.text!);
    } else if (event.type === "done") {
      console.log(`\n(${event.response!.usage.totalTokens} tokens, $${event.response!.cost.toFixed(6)})\n`);
    }
  }

  // 5. Budget enforcement
  console.log("--- Test 5: Budget enforcement ---");
  try {
    await gateway.complete(
      [
        {
          role: "user",
          content: "Write a very long essay about everything in the universe.",
        },
      ],
      { model: "gpt-4o-mini", maxTokens: 4096, budget: 0.00001 }
    );
  } catch (error: any) {
    console.log(`Budget exceeded (expected): ${error.message}\n`);
  }

  // 6. Cost report
  console.log(gateway.getCostReport());
  console.log(`Cache entries: ${gateway.getCacheStats().size}`);
}

main().catch(console.error);
```

---

## 12. Projects

### Mini Project: Token Analyzer CLI

Build a CLI tool that analyzes text from stdin or files, counts tokens for multiple models,
estimates cost across providers, and visualizes how the text is tokenized.

```
Usage:
  echo "Hello world" | npx tsx src/token-analyzer.ts
  npx tsx src/token-analyzer.ts --file ./my-document.txt
  npx tsx src/token-analyzer.ts --interactive

Output:
  Text: "Hello world" (11 characters)
  
  Token Counts:
    GPT-4o:    2 tokens
    Claude:    2 tokens (estimated)
  
  Cost per request (assuming 500 token response):
    GPT-4o:         $0.005002
    Claude Sonnet:  $0.007506
    Gemini Flash:   $0.000300
  
  Token Breakdown:
    [Hello][ world]
```

**Requirements:**
- Accept input from stdin, file path, or interactive mode
- Count tokens using tiktoken
- Estimate cost across at least 5 models/providers
- Show token-by-token breakdown with visual grouping
- Calculate tokens-per-word ratio
- Flag expensive patterns (base64, JSON, URLs)
- Output in both human-readable and JSON formats

---

### Medium Project: Semantic Search Engine

Build a complete semantic search engine that can ingest documents (text files, markdown),
chunk them intelligently, generate embeddings, store them, and answer natural language
queries using RAG.

**Requirements:**
- Recursive text chunking with configurable size and overlap
- Batch embedding with progress tracking
- File-based vector store (JSON) with CRUD operations
- Cosine similarity search with configurable top-k
- RAG pipeline: retrieve relevant chunks, generate answer with LLM
- CLI interface: `add`, `search`, `list`, `delete`, `stats` commands
- Handle edge cases: empty queries, no results, very long documents

**Architecture:**

```
CLI Interface
     |
     v
+------------------+
| Document Loader  |  <-- Reads .txt, .md, .json files
+------------------+
     |
     v
+------------------+
| Text Chunker     |  <-- Splits into ~500 token chunks with overlap
+------------------+
     |
     v
+------------------+
| Embedding Service|  <-- Calls OpenAI text-embedding-3-small
+------------------+
     |
     v
+------------------+
| Vector Store     |  <-- File-based JSON store
+------------------+
     |
     v
+------------------+
| Search Engine    |  <-- Cosine similarity ranking
+------------------+
     |
     v
+------------------+
| RAG Pipeline     |  <-- Retrieves chunks + generates answer
+------------------+
```

---

### Advanced Project: Multi-Provider LLM Gateway

Build a production-grade LLM gateway service with multiple provider support, automatic
fallback, cost tracking, rate limiting, caching, and streaming.

**Requirements:**
- Support OpenAI and Anthropic (extensible to more)
- Automatic fallback: if one provider is down, try the next
- Retry logic with exponential backoff
- Response caching for deterministic requests (temperature = 0)
- Rate limiting per provider (requests/min and tokens/min)
- Cost tracking with detailed reporting (by provider, model, time period)
- Streaming support with provider-agnostic interface
- Budget enforcement: reject requests that would exceed a cost limit
- TypeScript types for all interfaces
- Comprehensive error handling with typed errors
- Express.js API wrapper (bonus: make it an HTTP service)

**Extension ideas:**
- Add a local model provider (Ollama) as the lowest-cost fallback
- Implement prompt caching for Anthropic
- Add request queuing for high-concurrency scenarios
- Build a dashboard that visualizes cost and latency over time
- Add A/B testing to compare model quality on the same prompts

---

## 13. Interview Questions

### Beginner Level

**Q1: What is a token, and why do LLMs work with tokens instead of words?**

A token is a subword unit that the LLM processes as a single element. LLMs use tokens instead
of words for three reasons: (1) Words create a vocabulary problem -- there are millions of
possible words across languages, misspellings, technical terms, etc. Tokens (typically
50K-100K vocabulary) keep the vocabulary manageable. (2) Subword tokens handle unknown words
gracefully -- "unfathomable" can be split into "un" + "fath" + "omable" even if the model has
never seen the full word. (3) Tokens provide a better balance between sequence length
(shorter = faster = cheaper) and vocabulary size (smaller = less memory). Common words like
"the" are single tokens, while rare words are split into multiple tokens.

**Q2: What is temperature in an LLM, and when would you use 0 vs 1?**

Temperature controls the randomness of the model's output by scaling the probability
distribution over the next token. At temperature 0, the model always picks the most probable
token (greedy decoding), making output deterministic and focused -- use this for factual Q&A,
code generation, data extraction, or any task where consistency matters. At temperature 1,
the model samples from its natural probability distribution, producing more varied and
creative outputs -- use this for brainstorming, creative writing, or when you want diversity
across multiple generations. Mathematically, softmax(logits / temperature): lower temperature
sharpens the distribution, higher temperature flattens it.

**Q3: What is the difference between an embedding and a token ID?**

A token ID is an integer that identifies a token in the vocabulary (e.g., "hello" = 15339).
It carries no semantic information -- IDs 15339 and 15340 are not necessarily related at all.
An embedding is a dense vector (e.g., 1536 floats) that represents the meaning of a word,
sentence, or document in a continuous vector space. Similar meanings produce similar vectors,
enabling math operations on meaning. Token IDs are used as input to the model's embedding
lookup table, which produces an initial embedding vector for each token. The transformer
layers then refine these into contextual embeddings that capture meaning in context.

**Q4: What is a context window, and why can you not just make it infinitely large?**

The context window is the maximum number of tokens an LLM can process in a single request.
You cannot make it infinitely large because: (1) Self-attention has O(n^2) computational
complexity -- doubling the context quadruples the compute. (2) KV cache memory grows linearly
with context length, consuming GPU RAM. (3) Models struggle with the "lost in the middle"
problem -- information in the middle of very long contexts gets less attention. (4) Cost
increases proportionally with token count. Current models range from 128K (GPT-4o) to 1M+
(Gemini 2.5, Llama 4 Scout at 10M), with quality degrading somewhat at the extremes.

### Intermediate Level

**Q5: Explain the Query, Key, Value mechanism in self-attention. Why three matrices?**

Self-attention computes how much each token should attend to every other token using three
learned projections: Query (Q) represents what a token is looking for, Key (K) represents
what a token contains, and Value (V) represents the information a token provides. The
attention score between tokens is the dot product of Q and K (how well the query matches
the key), normalized by sqrt(d_k). These scores become weights (via softmax) that determine
how much of each token's Value is mixed into the output.

Three matrices are needed because attention serves different roles simultaneously: matching
(Q*K) determines relevance, while retrieval (weighted sum of V) determines what information
to extract. Using a single matrix would force relevance and content to be entangled.

The analogy is a search engine: Q is the search query, K is the page title (what gets
matched), V is the page content (what gets returned). You would not want your search query
to be the same as the content it retrieves.

**Q6: What is the difference between LoRA fine-tuning and full fine-tuning?**

Full fine-tuning updates all model parameters during training. For a 7B parameter model, this
requires ~56GB of GPU memory (parameters + gradients + optimizer states) and produces a
complete new copy of the model. LoRA (Low-Rank Adaptation) freezes all original parameters
and adds small trainable matrices (A and B with low rank r, typically 8-64) to each attention
layer. Only these adapter weights (typically 0.1-1% of total parameters) are trained. This
reduces memory to ~8GB and produces a small adapter file (~40MB) instead of a full model copy.

LoRA works because weight updates during fine-tuning tend to have low intrinsic rank -- the
changes needed for task-specific adaptation live in a much smaller space than the full
parameter space. QLoRA extends this by also quantizing the frozen base model to 4-bit
precision, further reducing memory by ~4x.

**Q7: Explain RLHF. Why is it necessary if the model already works after SFT?**

After SFT, the model can follow instructions but often has problems: it may generate harmful
content, hallucinate confidently, give technically correct but unhelpful answers, or be
excessively verbose. RLHF addresses this by training the model to optimize for human
preferences rather than just next-token prediction.

The pipeline: (1) Generate multiple responses to the same prompt. (2) Human raters rank them
from best to worst. (3) Train a reward model to predict these rankings. (4) Use PPO
(Proximal Policy Optimization) to adjust the LLM to maximize the reward model's score, with
a KL divergence penalty to prevent the model from deviating too far from its SFT behavior.

RLHF is necessary because "follow instructions" (SFT) and "be helpful, harmless, and honest"
(alignment) are different objectives. A model that perfectly follows instructions would also
follow instructions to generate malware, phishing emails, or misinformation. RLHF teaches the
model to balance helpfulness with safety.

**Q8: Why do output tokens cost more than input tokens in API pricing?**

Input tokens can be processed in parallel through the model in a single forward pass. Output
tokens must be generated sequentially -- each output token requires its own full forward pass
through the model, because the prediction of token N depends on tokens 1 through N-1 (the
autoregressive property). This means generating 100 output tokens requires 100 sequential
forward passes, each taking the same GPU time, while processing 100 input tokens requires
roughly 1 pass. Additionally, each output token needs attention computations against all
previous tokens, and the KV cache grows with each generated token, consuming GPU memory.
This sequential bottleneck is why output tokens are 2-5x more expensive than input tokens.

### Senior Level

**Q9: Design a system for a company that needs to process 10,000 documents daily using LLMs
while keeping costs under $500/month. What architecture would you use?**

For 10,000 documents/day at under $500/month, a tiered architecture is essential.

Cost budget: $500/30 = ~$16.67/day. At 10,000 docs, that is $0.00167 per document.

Architecture:
1. **Classification tier** (cheapest model): Use GPT-4.1-nano or Gemini 2.5 Flash to classify
   each document into categories (simple/complex, topic, priority). Cost: ~$0.50/day.

2. **Processing tier**: Route 80% of simple documents to a cheap model (GPT-4.1-mini at
   $0.40/$1.60 per 1M tokens) and only 20% of complex documents to a capable model
   (Claude Sonnet 4 at $3/$15). Assuming 2K input + 500 output tokens per document:
   - Simple (8,000 docs): ~$6.40/day
   - Complex (2,000 docs): ~$7.60/day

3. **Caching layer**: Hash prompts and cache responses for identical or near-identical documents.
   In many business contexts, 20-40% of documents are similar enough to cache, reducing
   effective volume.

4. **Embedding-based deduplication**: Before processing, embed document summaries and skip
   near-duplicates (cosine similarity > 0.98).

5. **Batch API**: Use OpenAI's Batch API (50% discount) for non-time-sensitive processing.

Total estimated: ~$14.50/day = ~$435/month, within budget.

**Q10: How would you evaluate whether to fine-tune a model or use RAG for a customer support
chatbot?**

Decision framework across five dimensions:

1. **Knowledge type**: RAG excels at factual recall (product specs, policies, FAQs) that
   changes frequently. Fine-tuning excels at behavioral patterns (tone, format, escalation
   logic) that are stable. Most support bots need both -- RAG for knowledge, possible
   fine-tuning for behavior.

2. **Data volume and quality**: RAG works with any amount of source documents. Fine-tuning
   needs 500+ high-quality (query, ideal-response) pairs. If you do not have these, start
   with RAG + prompt engineering.

3. **Freshness**: Support knowledge changes weekly (new products, policy updates). RAG
   handles this by updating the vector store. Fine-tuning requires re-training, which is
   expensive and slow. Strong point for RAG.

4. **Latency budget**: RAG adds ~200-500ms for the retrieval step. Fine-tuned models respond
   directly. If sub-second response is critical, fine-tuning has an edge, though the
   difference is often negligible.

5. **Cost structure**: RAG has per-query embedding costs + larger prompts (retrieved chunks
   increase input tokens). Fine-tuned models have upfront training cost but potentially
   shorter prompts. At high volume, fine-tuning can be cheaper per-query.

Recommendation: Start with RAG + prompt engineering. Collect (query, response, rating) data
from production. When you have 1,000+ highly-rated examples, evaluate fine-tuning as an
optimization, not a replacement for RAG. The best production systems often combine both: a
fine-tuned model that understands your domain's tone and format, augmented with RAG for
specific factual answers.

### Staff Level

**Q11: Compare the alignment approaches of RLHF, DPO, and Constitutional AI. When would
you choose each, and what are the failure modes?**

**RLHF (PPO-based):**
Most established, proven at scale by OpenAI. Trains a reward model from human preferences,
then optimizes the LLM via PPO. Failure modes: reward hacking (model finds degenerate outputs
that score high), KL divergence balancing (too little = reward hacking, too much = no
improvement), expensive and complex pipeline (reward model + RL training). Choose when: you
have budget for human annotators, need fine-grained control over alignment, and working at
scale.

**DPO (Direct Preference Optimization):**
Simpler alternative that skips the reward model entirely. Directly optimizes the model using
preference pairs (chosen response > rejected response). Mathematically proves that the
optimal policy under RLHF can be extracted directly from preferences without RL. Failure
modes: sensitive to data quality (noisy preferences hurt more than with RLHF), less flexible
than reward model approach, may underperform RLHF on complex alignment tasks. Choose when:
limited compute budget, simpler pipeline needed, or want faster iteration.

**Constitutional AI (Anthropic):**
Defines explicit principles and uses the model to self-critique and improve its outputs.
RLAIF replaces some human feedback with model-generated feedback against the constitution.
Failure modes: principles must be well-specified (vague principles lead to vague alignment),
self-evaluation quality limited by model capability, can be overly cautious (refusing
legitimate requests). Choose when: you need scalable alignment, want interpretable and
auditable alignment rules, or building safety-critical applications.

Production reality: most labs use a combination. Pre-train, SFT, then apply multiple
alignment techniques. The "best" approach depends on your scale, budget, safety requirements,
and how interpretable you need the alignment to be.

**Q12: You are designing an agent system that needs to handle 50K concurrent users. Each
user session involves 10-20 LLM calls. Design the inference infrastructure.**

Key numbers: 50K users x ~15 calls avg = 750K LLM calls. If spread over 8 working hours,
that is ~26 calls/second sustained, with 5-10x spikes.

**Architecture:**

1. **Request routing layer** (API Gateway + Load Balancer):
   - Classify each request by complexity (simple/medium/complex)
   - Route to appropriate model tier
   - Implement request queuing with priority levels

2. **Model tier strategy:**
   - Tier 1 (60% of calls): Fast, cheap (GPT-4.1-nano, self-hosted Llama 4 8B)
     For: classification, extraction, simple Q&A
   - Tier 2 (30% of calls): Balanced (Claude Sonnet 4, GPT-4o)
     For: reasoning, code generation, complex responses
   - Tier 3 (10% of calls): Premium (Claude Opus 4, o3)
     For: complex planning, multi-step reasoning

3. **Self-hosted models** (for Tier 1 to control costs):
   - 8-16 GPUs running Llama 4 8B with vLLM or TGI
   - Handles ~200 req/sec with batching
   - Cost: ~$8K/month vs ~$30K/month with API

4. **Caching strategy:**
   - Semantic cache: embed requests, return cached response for similarity > 0.98
   - Exact cache: hash-based for deterministic requests
   - Expected cache hit rate: 15-30% depending on application

5. **Rate limiting and backpressure:**
   - Per-user rate limits (prevent single user monopolizing)
   - Per-provider rate limits (stay within API quotas)
   - Circuit breaker pattern: if a provider's error rate exceeds 10%, stop sending requests

6. **Monitoring:**
   - Track: latency p50/p95/p99, error rate, cost per user, tokens per session
   - Alert on: latency spike > 2x baseline, error rate > 5%, daily cost > budget

**Cost estimate:**
- API calls (Tier 2+3): ~$40K-80K/month
- Self-hosted (Tier 1): ~$8K/month
- Infrastructure: ~$5K/month
- Total: ~$53K-93K/month ($1.06-$1.86 per user/month)

---

## 14. Common Mistakes

### Mistake 1: Ignoring Token Costs Until the Bill Arrives

**The mistake:** Building a prototype that works great, deploying to production, then getting
a $5,000 bill because you did not estimate token usage.

**Why it happens:** During development you make a few dozen API calls. In production, every
user generates calls. A system prompt of 2,000 tokens costs nothing in testing, but at 10,000
users making 10 requests each, that is 200M input tokens/day.

**The fix:** Always calculate cost before deploying:
```
Daily cost = (daily_requests) x (avg_input_tokens x input_price + avg_output_tokens x output_price)
Monthly cost = daily_cost x 30
Add 50% buffer for spikes
```
Implement cost tracking from day one (see the gateway example in Section 11).

### Mistake 2: Using the Biggest Model for Everything

**The mistake:** Using GPT-4o or Claude Opus for every API call, including trivial tasks like
classification, extraction, or formatting.

**Why it happens:** Bigger model = better results, right? Not always. And the cost difference
is 10-100x.

**The fix:** Use a model routing strategy:
- Classification, extraction, reformatting --> GPT-4.1-nano, Haiku, or Flash
- General Q&A, code generation --> GPT-4o-mini, Sonnet
- Complex reasoning, planning --> GPT-4o, Opus, o3

Many agent systems spend 70% of their calls on simple tasks that a $0.10/1M model handles
just as well as a $15.00/1M model.

### Mistake 3: Not Handling the "Lost in the Middle" Problem

**The mistake:** Stuffing critical instructions in the middle of a long context and wondering
why the model ignores them.

**Why it happens:** Developers think context is like an array -- every position has equal
weight. But LLMs attend more to the beginning and end of the context.

**The fix:** Structure your context deliberately:
- System prompt (beginning): Core instructions, role, constraints
- Middle: Reference material, context, documents (least important first)
- End: The current user query and most critical context

### Mistake 4: Setting Temperature Without Understanding It

**The mistake:** Using the default temperature (usually 0.7 or 1.0) for all tasks, or setting
temperature to 0 for creative tasks.

**Why it happens:** Temperature is a confusing parameter, and defaults "sort of work."

**The fix:**
- Data extraction, classification, structured output: temperature 0
- Code generation, instruction following: temperature 0-0.3
- Conversation, general: temperature 0.5-0.7
- Creative writing, brainstorming: temperature 0.7-1.0
- Never use temperature > 1.5 unless you have a specific reason

### Mistake 5: Not Implementing Retry Logic and Fallbacks

**The mistake:** Making a single API call with no error handling, so your application crashes
when the API returns a 429 (rate limit) or 500 (server error).

**Why it happens:** During development, API calls rarely fail. In production, they fail
regularly -- rate limits, timeouts, server errors, network issues.

**The fix:** Implement the retry pattern with exponential backoff:
```typescript
// Bad
const response = await openai.chat.completions.create({...});

// Good
async function callWithRetry(fn, maxRetries = 3) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries) throw error;
      if (error.status === 429) {
        await sleep(Math.min(1000 * 2 ** i, 30000));
      }
    }
  }
}
```

### Mistake 6: Treating LLM Output as Trusted Data

**The mistake:** Using LLM output directly in database queries, file system operations, or
API calls without validation.

**Why it happens:** The output looks correct, and you trust it like you would trust a
well-tested function's return value.

**The fix:** Always validate LLM output:
- Parse JSON output with try/catch and validate against a schema (Zod)
- Never use LLM output in SQL queries without parameterization
- Validate file paths, URLs, and commands before executing
- Implement output schemas and reject responses that do not conform
- For agents with tool access, maintain an allowlist of permitted actions

### Mistake 7: Building RAG Without Evaluating Retrieval Quality

**The mistake:** Building a RAG pipeline, testing it on 5 queries, calling it done. Then
users report terrible answers because the retrieval step returns irrelevant chunks.

**Why it happens:** RAG feels simple -- embed, store, retrieve, answer. But the retrieval
quality determines the answer quality, and chunking strategy massively affects retrieval.

**The fix:**
- Build an evaluation set of 50+ (question, expected_source_chunk) pairs
- Measure Recall@K: does the correct chunk appear in the top K results?
- Experiment with chunk sizes (200, 500, 1000 tokens)
- Experiment with overlap (0%, 10%, 20%)
- Try hybrid search (keyword + semantic) before concluding semantic search is enough
- Test with adversarial queries that are similar to documents but need different chunks

---

## 15. Production Considerations

### Model Selection

```
Decision factors (in order of importance):
1. Task quality   -- does the model actually solve the problem?
2. Cost           -- can you afford it at your scale?
3. Latency        -- is it fast enough for your UX?
4. Reliability    -- what is the provider's uptime SLA?
5. Data privacy   -- where does the data go?
6. Vendor lock-in -- how hard is it to switch?

Production tip: Always benchmark at least 3 models on YOUR specific task
with YOUR data before committing. Public benchmarks are useful for
shortlisting, but production performance varies significantly by use case.
```

### Cost Optimization Strategies

```
Strategy            Impact    Effort   Description
------------------------------------------------------------------------
Model routing       High      Medium   Use cheap models for simple tasks
Prompt optimization Medium    Low      Shorter prompts = fewer tokens
Response caching    High      Medium   Cache deterministic responses
Batch API           Medium    Low      50% discount for non-urgent work
Prompt caching      Medium    Low      Anthropic/OpenAI cache system prompts
Output limits       Medium    Low      Set appropriate max_tokens
Streaming cancellation Low   Low      Cancel generation when user navigates
Self-hosting        High      High     Fixed cost at scale > API costs
```

### Latency Optimization

```
Technique               Impact     Description
------------------------------------------------------------------------
Streaming               High       Show tokens as they generate (TTFT ~200ms)
Model selection         High       Smaller models = faster inference
Prompt length reduction Medium     Fewer input tokens = faster processing
Parallel calls          High       Make independent LLM calls concurrently
Speculative decoding    Medium     (Self-hosted) Draft with small, verify with large
KV cache warming        Medium     Pre-compute context for repeated prefixes
Geographic routing      Low-Med    Use API endpoints closest to your users
Connection pooling      Low        Reuse HTTP connections to API providers
```

### Caching Strategies

```
Layer 1: Exact cache
  Key: hash(messages + model + temperature)
  Hit rate: 5-15% (identical requests)
  TTL: 5-60 minutes

Layer 2: Semantic cache
  Key: embedding of the user message
  Match: cosine similarity > 0.98
  Hit rate: 10-30% (similar-enough requests)
  TTL: 15-60 minutes
  
Layer 3: Prompt cache (provider-side)
  Anthropic: cache long system prompts (90% discount on cached portion)
  OpenAI: automatic prompt caching for repeated prefixes (50% discount)
  No implementation needed, just structure prompts with static prefix

Layer 4: KV cache (self-hosted)
  Keep model's KV cache for common context prefixes
  Share across users with same system prompt
```

### Fallback Strategies

```
Primary --> Secondary --> Tertiary --> Graceful Degradation

Example chain:
1. Claude Sonnet 4  (best quality for our use case)
2. GPT-4o-mini      (good quality, different provider)
3. Cached response   (from similar past query)
4. Template response (pre-written, no LLM needed)

Trigger conditions for fallback:
- API timeout (> 30 seconds)
- Rate limit error (429)
- Server error (500, 502, 503)
- Budget exceeded
- Provider outage (circuit breaker triggered)

Circuit breaker pattern:
- CLOSED: normal operation, requests go to primary
- OPEN: primary has failed 5+ times in last minute, skip to secondary
- HALF-OPEN: after 30 seconds, try one request to primary
  - Success: close circuit (back to normal)
  - Failure: keep circuit open
```

### Monitoring and Observability

```
Metrics to track:
- Latency: p50, p95, p99 per model per endpoint
- Error rate: by provider, by error type
- Cost: per request, per user, per feature, daily/monthly total
- Token usage: input vs output, average per request
- Cache hit rate: by cache layer
- Quality: user satisfaction ratings, automated eval scores

Alerts to set:
- Latency p99 > 30 seconds
- Error rate > 5% over 5 minutes
- Daily cost > 120% of budget
- Single request cost > $1 (possible runaway)
- Cache hit rate drops below 10% (possible cache failure)
- Any 500 errors from provider API

Logging:
- Log every LLM call: timestamp, model, input tokens, output tokens, 
  latency, cost, success/failure, cache hit/miss
- Do NOT log full prompts/responses in production (PII risk)
- Log sanitized versions or just metadata
- Retain logs for 30-90 days for cost analysis and debugging
```

---

## 16. Further Reading

### Papers

- "Attention Is All You Need" (Vaswani et al., 2017) -- the original Transformer paper
- "Language Models are Few-Shot Learners" (Brown et al., 2020) -- GPT-3 paper
- "Training language models to follow instructions with human feedback" (Ouyang et al., 2022) -- InstructGPT/RLHF paper
- "LoRA: Low-Rank Adaptation of Large Language Models" (Hu et al., 2021)
- "Direct Preference Optimization" (Rafailov et al., 2023) -- DPO paper
- "Constitutional AI" (Bai et al., 2022) -- Anthropic's alignment approach
- "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (Lewis et al., 2020) -- RAG paper

### Documentation

- OpenAI API Documentation: https://platform.openai.com/docs
- Anthropic API Documentation: https://docs.anthropic.com
- Hugging Face Transformers: https://huggingface.co/docs/transformers
- tiktoken (token counting): https://github.com/openai/tiktoken

### Books

- "Build a Large Language Model (From Scratch)" by Sebastian Raschka (2024)
- "Hands-On Large Language Models" by Jay Alammar and Maarten Grootendorst (2024)

### Courses

- Andrej Karpathy's "Let's build GPT" (YouTube) -- build a transformer from scratch
- fast.ai "Practical Deep Learning" -- Part 2 covers transformers
- DeepLearning.AI "LLMs with Semantic Search" -- embeddings and RAG

### Tools

- LiteLLM: unified Python interface for 100+ LLM providers
- Vercel AI SDK: TypeScript SDK for streaming LLM responses
- LangChain.js: framework for building LLM applications in JavaScript
- LlamaIndex: data framework for LLM applications
- Ollama: run open-source models locally

---

## Summary

This module covered the fundamental building blocks of Large Language Models:

1. **LLMs** are next-token predictors trained on internet-scale data through pre-training,
   SFT, and RLHF
2. **Tokens** are the atomic units -- understanding them is key to cost and context management
3. **Embeddings** convert text to vectors, enabling semantic search and RAG
4. **Context windows** bound what the model can see -- design your agents accordingly
5. **Attention** is the mechanism that lets tokens communicate -- it is O(n^2) and determines
   both capability and cost
6. **Transformers** stack attention and feed-forward layers with residual connections
7. **Inference** parameters (temperature, top-p, penalties) control output behavior
8. **Fine-tuning** (especially LoRA) specializes models for your domain
9. **RLHF/DPO/Constitutional AI** align models to be helpful, harmless, and honest
10. **Model selection** requires balancing quality, cost, latency, and privacy

**What is next:** Module 3 will cover Prompt Engineering -- how to effectively communicate
with these models to get the outputs you need for building agents.

---

*Module 2 of the AI Agents Course. Written for web developers transitioning to AI engineering.*
