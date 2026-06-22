# Module 6 -- Agent Memory

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1 (AI Foundations), Module 2 (LLM Fundamentals), Module 3 (Prompt Engineering), Module 4 (RAG), Module 5 (Tools and Function Calling)
> **Duration:** ~50 hours of study + projects
> **Goal:** Master the memory systems that separate a stateless chatbot from a persistent, learning agent. Memory is what makes agents feel intelligent -- they remember who you are, what you like, and what happened before.

---

## Why This Module Changes Everything

Every module before this one gave the agent capabilities: understanding language, following
instructions, retrieving documents, calling tools. But without memory, every conversation
starts from zero. The agent does not know who you are. It does not remember what you asked
five minutes ago. It cannot learn from its mistakes.

Here is the reality:

- Without memory, an AI agent is like a brilliant employee with amnesia. Every morning they
  forget everything -- your name, your preferences, what you discussed yesterday, the
  decisions you made together.
- With memory, an agent becomes a persistent collaborator. It remembers your coding style
  preferences, knows you prefer MongoDB over PostgreSQL, recalls that the last time it
  suggested a certain architecture you rejected it and why.
- Every production agent system -- ChatGPT, Claude, Google Gemini, Copilot -- invests
  heavily in memory. It is the difference between a demo and a product.

**The web dev analogy that makes this click:** Think about building a web application without
any state management. No cookies, no sessions, no databases. Every page load is a fresh
start. The user has to log in every time, re-enter their preferences, re-add items to cart.
That is what a memoryless agent feels like.

Memory is to agents what state management is to web applications. And just like you evolved
from simple `useState` to Redux to server-side state, agent memory has its own progression
from simple buffers to sophisticated multi-tier architectures.

---

## Table of Contents

1. [Why Agents Need Memory](#1-why-agents-need-memory)
2. [Short-Term Memory](#2-short-term-memory)
3. [Long-Term Memory](#3-long-term-memory)
4. [Episodic Memory](#4-episodic-memory)
5. [Semantic Memory](#5-semantic-memory)
6. [Procedural Memory](#6-procedural-memory)
7. [Vector Memory](#7-vector-memory)
8. [Memory Retrieval Strategies](#8-memory-retrieval-strategies)
9. [Memory Architecture Patterns](#9-memory-architecture-patterns)
10. [Production Memory Systems](#10-production-memory-systems)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Why Agents Need Memory

### The Stateless Problem

LLMs are fundamentally stateless. Every API call is independent. The model does not
"remember" anything from previous calls. Here is what that looks like in practice:

```
Call 1: User says "My name is Nikhil"
        LLM responds "Hello Nikhil!"

Call 2: User says "What is my name?"
        LLM responds "I don't know your name. Could you tell me?"
```

The model has no memory between calls. It is not being rude -- it literally has zero
information from Call 1 when processing Call 2.

**Web dev analogy:** This is exactly like HTTP. HTTP is stateless -- each request is
independent. Just as you solved HTTP statelessness with cookies, sessions, and databases,
you solve LLM statelessness with memory systems.

### The Context Window Bottleneck

You might think: "Just send the entire conversation history with every API call." That
works... until it does not.

```
Context Window Limits (as of 2025):
┌──────────────────────────────────────────────────────┐
│ GPT-4o:        128K tokens (~96K words)              │
│ Claude 3.5:    200K tokens (~150K words)             │
│ Gemini 1.5:    2M tokens (~1.5M words)               │
│                                                      │
│ Sounds huge, but consider:                           │
│ - A week of customer support chats: ~500K tokens     │
│ - A month of Slack messages: ~2M tokens              │
│ - A year of interactions: ~25M tokens                │
│                                                      │
│ Even 2M tokens cannot hold a year of history.        │
│ And sending 200K tokens per call = $$$               │
└──────────────────────────────────────────────────────┘
```

Even if the context window could hold everything, there are three more problems:

1. **Cost.** You pay per token. Sending 100K tokens of history with every request when the
   user asks "What time is it?" is absurdly wasteful.
2. **Latency.** More tokens = slower responses. Time-to-first-token increases linearly with
   input length.
3. **Lost in the middle.** Research shows LLMs perform worse at retrieving information from
   the middle of long contexts. Relevant information buried in 100K tokens of history may
   be missed entirely.

### What Memory Enables

Memory is not just "remembering conversation history." A proper memory system enables:

| Capability | Without Memory | With Memory |
|------------|---------------|-------------|
| Personalization | Generic responses | Adapts to user preferences |
| Continuity | Every session starts fresh | Picks up where you left off |
| Learning | Repeats same mistakes | Avoids past failures |
| Efficiency | Resends everything | Retrieves only relevant context |
| Relationships | No entity tracking | Knows people, projects, preferences |
| Growth | Static behavior | Improves over time |

### The Memory Taxonomy

```
┌─────────────────────────────────────────────────────────────────────┐
│                     AGENT MEMORY TAXONOMY                           │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    MEMORY SYSTEMS                            │    │
│  │                                                              │    │
│  │  ┌─────────────────────┐   ┌──────────────────────────┐     │    │
│  │  │   SHORT-TERM        │   │     LONG-TERM             │     │    │
│  │  │                     │   │                            │     │    │
│  │  │  - Conversation     │   │  ┌──────────┐             │     │    │
│  │  │    buffer            │   │  │ Episodic │             │     │    │
│  │  │  - Working context  │   │  │ (events) │             │     │    │
│  │  │  - Active entities  │   │  └──────────┘             │     │    │
│  │  │                     │   │  ┌──────────┐             │     │    │
│  │  │  Duration: single   │   │  │ Semantic │             │     │    │
│  │  │  conversation       │   │  │ (facts)  │             │     │    │
│  │  │                     │   │  └──────────┘             │     │    │
│  │  │  Analogy:           │   │  ┌────────────┐           │     │    │
│  │  │  React useState()   │   │  │ Procedural │           │     │    │
│  │  │                     │   │  │ (skills)   │           │     │    │
│  │  └─────────────────────┘   │  └────────────┘           │     │    │
│  │                            │                            │     │    │
│  │                            │  Duration: across sessions │     │    │
│  │                            │  Analogy: MongoDB database │     │    │
│  │                            └──────────────────────────┘      │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                     │
│  Storage Backends:                                                  │
│  ┌──────┐  ┌────────────┐  ┌───────────┐  ┌──────────────────┐     │
│  │Redis │  │ PostgreSQL │  │  MongoDB   │  │ Vector DB        │     │
│  │(fast)│  │(relational)│  │ (document) │  │ (Qdrant/Pinecone)│     │
│  └──────┘  └────────────┘  └───────────┘  └──────────────────┘     │
└─────────────────────────────────────────────────────────────────────┘
```

### The Human Memory Parallel

Agent memory types are directly inspired by how human memory works:

| Human Memory | Agent Memory | What It Stores | Example |
|-------------|-------------|----------------|---------|
| Working memory | Short-term / conversation buffer | Current conversation | "User just asked about React hooks" |
| Episodic memory | Episodic memory | Specific past events | "Last Tuesday, user debugged a CORS error" |
| Semantic memory | Semantic memory | Facts and knowledge | "User prefers TypeScript over JavaScript" |
| Procedural memory | Procedural memory | How to do things | "When user asks to deploy, run tests first" |
| Muscle memory | Tool usage patterns | Automatic actions | "Always check MongoDB connection before querying" |

This is not a coincidence. Cognitive science research on human memory directly informed
the design of agent memory architectures. Understanding the human model makes the
engineering choices intuitive.

---

## 2. Short-Term Memory

### What Short-Term Memory Is

Short-term memory (STM) is the conversation history maintained during a single session.
It is the most basic form of agent memory and what makes a chatbot conversational rather
than a stateless Q&A system.

**Web dev analogy:** Short-term memory is like React component state (`useState`). It
exists for the lifetime of the component (conversation), holds the current working data,
and is lost when the component unmounts (session ends).

### How It Works Internally

When you use the OpenAI or Anthropic API, you manage short-term memory yourself by
maintaining an array of messages:

```typescript
// This is YOUR responsibility, not the LLM's
const conversationHistory: Message[] = [
  { role: "system", content: "You are a helpful coding assistant." },
  { role: "user", content: "How do I use useEffect?" },
  { role: "assistant", content: "useEffect is a React hook that..." },
  { role: "user", content: "Can you show me an example with cleanup?" },
  // The LLM can now reference "useEffect" because it sees the full history
];
```

Every API call sends this entire array. The LLM appears to "remember" the conversation
because you are explicitly providing the context each time.

### The Sliding Window Problem

As conversations grow, you hit the context window limit. The naive solution is a sliding
window that drops old messages:

```
┌─────────────────────────────────────────────────────────────────┐
│                SLIDING WINDOW MEMORY                            │
│                                                                 │
│  Full History:  [M1] [M2] [M3] [M4] [M5] [M6] [M7] [M8]      │
│                                                                 │
│  Window Size = 5:                                               │
│                                                                 │
│  Turn 5:       [M1] [M2] [M3] [M4] [M5]                       │
│                 ────────────────────────                         │
│  Turn 6:            [M2] [M3] [M4] [M5] [M6]                  │
│                      ────────────────────────                   │
│  Turn 7:                 [M3] [M4] [M5] [M6] [M7]             │
│                           ────────────────────────              │
│  Turn 8:                      [M4] [M5] [M6] [M7] [M8]        │
│                                ────────────────────────         │
│                                                                 │
│  Problem: M1 contained "My name is Nikhil" -- now lost!        │
└─────────────────────────────────────────────────────────────────┘
```

A simple sliding window drops important context. Better approaches:

1. **Token-aware truncation** -- count actual tokens, not messages
2. **Importance-based retention** -- keep system messages and important user messages
3. **Summarization** -- compress old messages into a summary
4. **Hybrid** -- summarize old context + keep recent messages verbatim

### Token-Aware Truncation

You cannot just count messages -- a message with a code block might be 2000 tokens while
a "yes" message is 1 token. Token-aware truncation keeps as many recent messages as fit
within a token budget:

```typescript
import { encoding_for_model } from "tiktoken";

function countTokens(text: string, model: string = "gpt-4"): number {
  const encoder = encoding_for_model(model);
  const tokens = encoder.encode(text);
  encoder.free();
  return tokens.length;
}

function truncateHistory(
  messages: Message[],
  maxTokens: number,
  model: string = "gpt-4"
): Message[] {
  // Always keep the system message
  const systemMessage = messages.find(m => m.role === "system");
  const systemTokens = systemMessage ? countTokens(systemMessage.content, model) : 0;

  let availableTokens = maxTokens - systemTokens;
  const kept: Message[] = [];

  // Work backwards from most recent, keeping messages that fit
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "system") continue;

    const messageTokens = countTokens(messages[i].content, model);
    if (messageTokens <= availableTokens) {
      kept.unshift(messages[i]);
      availableTokens -= messageTokens;
    } else {
      break; // Stop when we can't fit more
    }
  }

  // Prepend system message
  if (systemMessage) {
    kept.unshift(systemMessage);
  }

  return kept;
}
```

### Summarization Strategy

Instead of dropping old messages, compress them into a summary. This preserves the key
information while reducing token count dramatically:

```
┌─────────────────────────────────────────────────────────────────┐
│            SUMMARIZATION MEMORY STRATEGY                        │
│                                                                 │
│  Original (30 messages, ~4000 tokens):                          │
│  [M1][M2][M3]...[M28][M29][M30]                                │
│                                                                 │
│  After summarization (~800 tokens):                             │
│  ┌──────────────────────────────┐                               │
│  │ SUMMARY (M1-M25):           │                                │
│  │ User asked about setting up │                                │
│  │ a Node.js API with Express. │                                │
│  │ Discussed REST conventions, │                                │
│  │ error handling, and chose   │                                │
│  │ MongoDB as the database.    │                                │
│  │ User prefers TypeScript.    │                                │
│  └──────────────────────────────┘                               │
│  [M26][M27][M28][M29][M30]   <-- recent messages kept verbatim │
│                                                                 │
│  Key: 80% token reduction while keeping critical context        │
└─────────────────────────────────────────────────────────────────┘
```

### Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                SHORT-TERM MEMORY ARCHITECTURE                    │
│                                                                  │
│  User Input ──> ┌──────────────┐                                │
│                 │ Token Counter │                                │
│                 └──────┬───────┘                                │
│                        │                                        │
│                        v                                        │
│              ┌─────────────────┐    Over limit?                 │
│              │ Message Buffer  │────────────┐                   │
│              │                 │            │                   │
│              │ [system msg   ] │            v                   │
│              │ [summary      ] │    ┌──────────────┐           │
│              │ [msg n-4      ] │    │ Summarizer   │           │
│              │ [msg n-3      ] │    │ (LLM call)   │           │
│              │ [msg n-2      ] │    └──────┬───────┘           │
│              │ [msg n-1      ] │           │                   │
│              │ [msg n (new)  ] │<──────────┘                   │
│              └────────┬────────┘  compressed summary            │
│                       │           replaces old messages          │
│                       v                                         │
│              ┌─────────────────┐                                │
│              │   LLM API Call  │                                │
│              └─────────────────┘                                │
└──────────────────────────────────────────────────────────────────┘
```

### Limitations

1. **Lost nuance.** Summarization compresses information. Subtle details from early in the
   conversation may be lost.
2. **Summary drift.** If you repeatedly summarize summaries, the content drifts further from
   the original conversation. Important details get diluted.
3. **Cost of summarization.** Each summarization requires an LLM call, adding latency and
   cost.
4. **Session boundary.** Short-term memory dies when the session ends. Start a new chat and
   everything is gone.

### Real-World Usage

- **ChatGPT** uses a sliding window with system-level summarization for long conversations.
- **Claude** maintains the full conversation within its 200K context window but still needs
  memory management for extremely long sessions.
- **Customer support bots** typically keep the last 10-20 messages and summarize earlier
  context to stay within budget while maintaining coherence.

---

## 3. Long-Term Memory

### What Long-Term Memory Is

Long-term memory (LTM) persists across sessions. When a user comes back days or weeks
later, the agent still remembers their preferences, past interactions, and accumulated
knowledge.

**Web dev analogy:** Long-term memory is your database. React `useState` disappears on
refresh (short-term memory), but data in MongoDB persists forever (long-term memory).
Just as your web app stores user profiles, preferences, and history in a database, an
agent stores memories in persistent storage.

### Why It Matters

Without long-term memory:
```
Session 1 (Monday):
  User: "I prefer dark mode and TypeScript"
  Agent: "Got it! I'll use TypeScript in examples."

Session 2 (Wednesday):
  User: "Write me a React component"
  Agent: *writes JavaScript with light mode styles*
  User: "I told you on Monday I prefer TypeScript!"
  Agent: "I don't have any memory of previous conversations."
```

With long-term memory:
```
Session 2 (Wednesday):
  User: "Write me a React component"
  Agent: *retrieves memory: user prefers TypeScript and dark mode*
  Agent: *writes TypeScript component with dark mode styles*
  User: "Perfect, you remembered!"
```

### How It Works Internally

Long-term memory requires three operations:

1. **Storage** -- Deciding what to remember and writing it to persistent storage
2. **Retrieval** -- Finding relevant memories when needed
3. **Management** -- Updating, merging, and deleting memories over time

```typescript
// The fundamental memory interface
interface LongTermMemory {
  // Store a new memory
  store(memory: {
    content: string;
    type: "preference" | "fact" | "event" | "procedure";
    importance: number; // 0.0 to 1.0
    metadata: Record<string, any>;
  }): Promise<string>; // returns memory ID

  // Retrieve relevant memories
  retrieve(query: string, options?: {
    limit?: number;
    type?: string;
    minImportance?: number;
    timeRange?: { start: Date; end: Date };
  }): Promise<Memory[]>;

  // Update an existing memory
  update(id: string, updates: Partial<Memory>): Promise<void>;

  // Delete a memory
  delete(id: string): Promise<void>;

  // Search memories
  search(filters: MemoryFilter): Promise<Memory[]>;
}
```

### What to Remember

Not everything deserves to be stored in long-term memory. A memory extraction system
must decide what is worth remembering:

| Worth Remembering | Not Worth Remembering |
|------------------|----------------------|
| "I prefer TypeScript" | "Hello!" |
| "My project uses MongoDB 7.0" | "Can you repeat that?" |
| "Never use var, always const/let" | "Thanks, that works" |
| "I work at a fintech startup" | "What time is it?" |
| "Last deploy broke because of X" | "Show me the code again" |

The agent must extract memories from conversation, not just store raw messages. This is
a critical distinction -- raw conversation storage is cheap but useless for retrieval.
Extracted, structured memories are expensive to create but invaluable for future sessions.

### Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                  LONG-TERM MEMORY ARCHITECTURE                       │
│                                                                      │
│  Conversation ──> ┌─────────────────┐                               │
│                   │ Memory Extractor │  (LLM identifies what         │
│                   │ (LLM-powered)   │   is worth remembering)        │
│                   └────────┬────────┘                               │
│                            │                                        │
│                   ┌────────v────────┐                               │
│                   │ Memory Ranker   │  (scores importance 0-1)       │
│                   └────────┬────────┘                               │
│                            │                                        │
│            ┌───────────────┼───────────────┐                        │
│            v               v               v                        │
│     ┌────────────┐  ┌────────────┐  ┌────────────┐                 │
│     │ Preferences│  │   Facts    │  │   Events   │                 │
│     │   Store    │  │   Store    │  │   Store    │                 │
│     │ (MongoDB)  │  │(PostgreSQL)│  │ (MongoDB)  │                 │
│     └────────────┘  └────────────┘  └────────────┘                 │
│            │               │               │                        │
│            └───────────────┼───────────────┘                        │
│                            v                                        │
│                   ┌─────────────────┐                               │
│                   │ Memory Retriever│                                │
│                   │ (query + rank)  │                                │
│                   └────────┬────────┘                               │
│                            │                                        │
│                            v                                        │
│                   Injected into next LLM prompt                     │
└──────────────────────────────────────────────────────────────────────┘
```

### Limitations

1. **Extraction accuracy.** The LLM that extracts memories might miss important information
   or store incorrect facts.
2. **Contradiction handling.** "I prefer React" then later "I switched to Vue" -- the system
   needs to update, not just add.
3. **Storage growth.** Without cleanup, memory stores grow indefinitely.
4. **Privacy.** Storing personal information creates GDPR/privacy obligations.
5. **Retrieval relevance.** Finding the right memory at the right time is a search problem
   with no perfect solution.

### Real-World Usage

- **ChatGPT Memory** extracts facts from conversations and stores them as plain text
  memories. Users can view and delete individual memories.
- **Notion AI** remembers your workspace structure and document patterns.
- **GitHub Copilot** learns your codebase patterns (though this is more RAG than LTM).

---

## 4. Episodic Memory

### What Episodic Memory Is

Episodic memory stores specific past interactions as distinct episodes. It is the "what
happened" memory -- complete narratives of past conversations with their context, outcomes,
and learnings.

**Web dev analogy:** Episodic memory is like an audit log or event sourcing system. Each
episode is an event with a timestamp, participants, actions taken, and outcomes. Just as
you might store `{ event: "order_placed", userId: "123", items: [...], timestamp: "..." }`,
episodic memory stores `{ event: "debugging_session", topic: "CORS_error", resolution: "...",
timestamp: "..." }`.

### Why It Matters

Episodic memory lets an agent say: "The last time you had this problem, we solved it by..."
This is incredibly powerful for:

1. **Avoiding repeated mistakes.** If a solution failed before, do not suggest it again.
2. **Building on past work.** "We designed that API in our session last week. Let me
   continue from where we left off."
3. **Pattern recognition.** "You tend to have deployment issues on Fridays. Should we
   schedule this for Monday instead?"

### How It Works Internally

Each episode is a structured record of an interaction:

```typescript
interface Episode {
  id: string;
  timestamp: Date;
  duration: number; // minutes

  // What happened
  topic: string;
  summary: string;
  keyDecisions: string[];
  actionsPerformed: string[];

  // Context
  userGoal: string;
  toolsUsed: string[];
  filesModified: string[];

  // Outcome
  outcome: "success" | "partial" | "failure" | "abandoned";
  resolution: string;
  lessonsLearned: string[];

  // For retrieval
  embedding: number[]; // vector embedding of summary
  tags: string[];
}
```

### Episode Indexing and Retrieval

Episodes are indexed for fast retrieval by multiple dimensions:

```
┌──────────────────────────────────────────────────────────────┐
│              EPISODE RETRIEVAL DIMENSIONS                     │
│                                                              │
│  By Time:     "What did we discuss last week?"               │
│               ──> temporal index (timestamp)                 │
│                                                              │
│  By Topic:    "Have we dealt with CORS before?"              │
│               ──> semantic search (embedding similarity)     │
│                                                              │
│  By Outcome:  "What approaches failed for deployment?"       │
│               ──> filtered search (outcome = "failure")      │
│                                                              │
│  By Entity:   "What do we know about the payments service?"  │
│               ──> entity index (tags, files, tools)          │
│                                                              │
│  Combined:    "Last time we had a MongoDB timeout, what      │
│               worked?"                                       │
│               ──> semantic + outcome filter                  │
└──────────────────────────────────────────────────────────────┘
```

### Architecture

The episode lifecycle:

```
  Conversation starts
        │
        v
  ┌──────────────┐
  │ Episode       │  Track: topic, tools used,
  │ Recorder      │  decisions made, entities
  │ (runs during  │  mentioned
  │  conversation)│
  └──────┬───────┘
         │ conversation ends
         v
  ┌──────────────┐
  │ Episode       │  LLM generates summary,
  │ Summarizer    │  extracts key decisions,
  │               │  identifies outcome
  └──────┬───────┘
         │
         v
  ┌──────────────┐
  │ Episode       │  Generate embedding,
  │ Indexer       │  extract tags, link
  │               │  to related episodes
  └──────┬───────┘
         │
         v
  ┌──────────────┐
  │ Episode       │  Store in database
  │ Store         │  with all indices
  └──────────────┘
```

### Limitations

1. **Summary quality.** Automatically summarizing episodes can miss subtle but important
   details.
2. **Episode boundaries.** When does one episode end and another begin? A user might
   switch topics mid-conversation.
3. **Storage cost.** Storing full episodes with embeddings for every conversation adds up.
4. **Retrieval noise.** Old episodes may surface irrelevant context.

### Real-World Usage

- **Devin (AI software engineer)** tracks episodes of coding sessions, remembering which
  approaches worked and which failed for similar tasks.
- **Customer support agents** use episode memory to recall a customer's entire support
  history: "I see you contacted us about this same issue three times. Let me escalate."
- **Personal AI assistants** use episodes to maintain continuity: "Last time you were
  planning your trip to Japan. How did that go?"

---

## 5. Semantic Memory

### What Semantic Memory Is

Semantic memory stores factual knowledge as structured, retrievable data. Unlike episodic
memory (which remembers events), semantic memory remembers facts, relationships, and
concepts.

**Web dev analogy:** Semantic memory is like a well-designed MongoDB schema with
references. Instead of dumping raw data, you normalize it: a `users` collection with
references to `preferences`, `projects`, `technologies`. Semantic memory structures
knowledge similarly -- entities with properties and relationships.

### Types of Semantic Knowledge

```
┌──────────────────────────────────────────────────────────────┐
│                 SEMANTIC KNOWLEDGE TYPES                      │
│                                                              │
│  1. Entity Facts:                                            │
│     "Nikhil is a MERN stack developer"                       │
│     "Nikhil works at a fintech startup"                      │
│     "Nikhil's project uses MongoDB 7.0"                      │
│                                                              │
│  2. Preferences:                                             │
│     "Prefers TypeScript over JavaScript"                     │
│     "Likes functional programming style"                     │
│     "Wants concise code comments"                            │
│                                                              │
│  3. Relationships:                                           │
│     "Nikhil manages the payments service"                    │
│     "The payments service depends on Stripe API"             │
│     "Stripe API requires webhook verification"               │
│                                                              │
│  4. Domain Knowledge:                                        │
│     "Their API uses REST, not GraphQL"                       │
│     "Production runs on AWS ECS"                             │
│     "CI/CD is GitHub Actions"                                │
└──────────────────────────────────────────────────────────────┘
```

### Knowledge Representation

Semantic memories can be stored as:

**1. Flat key-value facts:**
```typescript
interface SemanticFact {
  id: string;
  subject: string;        // "Nikhil"
  predicate: string;      // "prefers"
  object: string;         // "TypeScript"
  confidence: number;     // 0.95
  source: string;         // episode ID where this was learned
  lastVerified: Date;
  embedding: number[];    // for similarity search
}
```

**2. Knowledge graph triples:**
```typescript
// Subject -> Predicate -> Object
const knowledgeGraph = [
  { s: "Nikhil", p: "works_at", o: "FinTech Startup" },
  { s: "Nikhil", p: "uses", o: "MERN Stack" },
  { s: "MERN Stack", p: "includes", o: "MongoDB" },
  { s: "MERN Stack", p: "includes", o: "Express" },
  { s: "MERN Stack", p: "includes", o: "React" },
  { s: "MERN Stack", p: "includes", o: "Node.js" },
  { s: "Nikhil", p: "prefers", o: "TypeScript" },
  { s: "FinTech Startup", p: "deploys_on", o: "AWS ECS" },
];
```

**3. Embeddings (vector representation):**
Each fact is converted to a vector embedding, enabling semantic similarity search.
"User prefers TypeScript" and "User likes TS over JS" would have similar embeddings
even though the text is different.

### How It Works Internally

The semantic memory pipeline:

1. **Extraction.** An LLM reads the conversation and extracts factual statements.
2. **Deduplication.** New facts are compared against existing memories. If "prefers
   TypeScript" already exists, do not store it again.
3. **Contradiction resolution.** If a new fact contradicts an existing one ("now prefers
   Python"), update the existing memory.
4. **Embedding.** Convert the fact to a vector for similarity search.
5. **Storage.** Store with metadata (confidence, source, timestamp).

### Knowledge Graph Approach

For complex domains, a knowledge graph captures relationships between entities:

```
┌──────────────────────────────────────────────────────────────────┐
│                   KNOWLEDGE GRAPH EXAMPLE                        │
│                                                                  │
│                    ┌──────────┐                                  │
│                    │  Nikhil  │                                  │
│                    └────┬─────┘                                  │
│              ┌──────────┼───────────┐                            │
│              │          │           │                             │
│         works_at     uses      prefers                           │
│              │          │           │                             │
│              v          v           v                             │
│     ┌─────────────┐ ┌──────┐  ┌────────────┐                   │
│     │ FinTech Co.  │ │ MERN │  │ TypeScript │                   │
│     └──────┬──────┘ └──┬───┘  └────────────┘                   │
│            │           │                                        │
│       deploys_on    includes                                     │
│            │      ┌────┼────┬────────┐                          │
│            v      v    v    v        v                            │
│     ┌─────────┐ ┌───┐┌───┐┌─────┐┌────────┐                   │
│     │ AWS ECS │ │ M ││ E ││  R  ││ Node.js│                   │
│     └─────────┘ └───┘└───┘└─────┘└────────┘                   │
│                                                                  │
│  Query: "What database does Nikhil use?"                        │
│  Path:  Nikhil -> uses -> MERN -> includes -> MongoDB           │
│  Answer: MongoDB                                                 │
└──────────────────────────────────────────────────────────────────┘
```

### Limitations

1. **Extraction errors.** The LLM might misinterpret facts. "I was thinking about trying
   Vue" is not the same as "I use Vue."
2. **Staleness.** Facts change over time. "Uses MongoDB 6.0" might become "Uses MongoDB 7.0."
3. **Graph complexity.** Knowledge graphs grow complex quickly and require careful
   maintenance.
4. **Ambiguity.** "Prefers TypeScript" -- for all projects? For frontend? For backend?
   Context matters but is often lost.

### Real-World Usage

- **ChatGPT Memory** stores semantic facts like "Prefers responses in bullet points" or
  "Works in healthcare tech."
- **Notion AI** builds a semantic model of your workspace -- understanding that "Q4 report"
  refers to a specific document in a specific location.
- **Enterprise AI agents** build knowledge graphs of organizational structure, project
  dependencies, and domain terminology.

---

## 6. Procedural Memory

### What Procedural Memory Is

Procedural memory stores how to do things -- learned workflows, tool usage patterns, and
multi-step procedures that the agent has discovered work well.

**Web dev analogy:** Procedural memory is like saved npm scripts or Makefile targets. You
do not re-figure-out how to deploy every time -- you have `npm run deploy` which
encapsulates the steps. Procedural memory lets an agent "learn" effective sequences of
actions.

### Types of Procedural Knowledge

```
┌──────────────────────────────────────────────────────────────┐
│              PROCEDURAL KNOWLEDGE TYPES                       │
│                                                              │
│  1. Tool Sequences:                                          │
│     "To deploy: run tests -> build -> push -> verify"        │
│                                                              │
│  2. Error Recovery:                                          │
│     "When MongoDB connection fails, check connection string  │
│      -> verify network -> restart service"                   │
│                                                              │
│  3. Preferences:                                             │
│     "When user asks for code, always include error handling   │
│      and TypeScript types"                                   │
│                                                              │
│  4. Optimization:                                            │
│     "For this user, search codebase first before suggesting  │
│      new patterns -- they prefer consistency"                │
│                                                              │
│  5. Conditional:                                             │
│     "If production env, require approval before destructive  │
│      operations. If dev env, proceed directly."              │
└──────────────────────────────────────────────────────────────┘
```

### How It Works Internally

Procedural memories are stored as condition-action rules:

```typescript
interface Procedure {
  id: string;
  name: string;
  description: string;

  // When to trigger this procedure
  trigger: {
    type: "intent" | "pattern" | "error" | "explicit";
    condition: string; // natural language or regex
  };

  // Steps to execute
  steps: {
    order: number;
    action: string;
    tool?: string;
    parameters?: Record<string, any>;
    onFailure?: "skip" | "abort" | "retry" | "alternative";
    alternative?: string; // fallback action
  }[];

  // Learning metadata
  timesUsed: number;
  successRate: number;
  lastUsed: Date;
  learnedFrom: string; // episode ID
}
```

### Architecture

Procedural memory acts as a "skill library" the agent consults:

```
  User Request: "Deploy the payments service"
        │
        v
  ┌──────────────────┐
  │ Intent Detector   │  Identifies: "deployment" intent
  └────────┬─────────┘
           │
           v
  ┌──────────────────┐
  │ Procedure Lookup  │  Finds: "deploy_payments_service"
  │                   │  Success rate: 94%
  │                   │  Last used: 3 days ago
  └────────┬─────────┘
           │
           v
  ┌──────────────────┐
  │ Procedure Runner  │  Executes steps:
  │                   │  1. Run tests
  │                   │  2. Build Docker image
  │                   │  3. Push to ECR
  │                   │  4. Update ECS service
  │                   │  5. Verify health check
  └────────┬─────────┘
           │
           v
  ┌──────────────────┐
  │ Procedure Updater │  Records outcome,
  │                   │  updates success rate
  └──────────────────┘
```

### Limitations

1. **Over-generalization.** A procedure learned in one context may not apply in another.
2. **Stale procedures.** Tool APIs change, making stored procedures outdated.
3. **Brittleness.** Hard-coded step sequences break when the environment changes.
4. **Learning speed.** Needs multiple episodes to learn reliable procedures.

### Real-World Usage

- **Devin** learns deployment procedures for specific projects and reuses them.
- **GitHub Copilot Workspace** learns your project's build and test patterns.
- **AutoGPT** attempts to build procedural memory by recording successful action sequences,
  though this remains experimental.

---

## 7. Vector Memory

### What Vector Memory Is

Vector memory stores information as mathematical vectors (arrays of numbers) and retrieves
it through similarity search. It is the engine behind semantic retrieval -- finding memories
that are conceptually related, not just keyword-matched.

**Web dev analogy:** Think of MongoDB text search versus vector search. Text search finds
documents containing the exact words you searched for. Vector search finds documents that
mean the same thing, even if they use different words. Searching "JS framework for UI" would
find a document about "React library for building interfaces" through vector similarity.

### How Embeddings Work

An embedding model converts text into a fixed-size vector of numbers:

```
"User prefers TypeScript"
    │
    v (embedding model)
    [0.023, -0.156, 0.892, ..., 0.445]  // 1536 dimensions (OpenAI)

"User likes TS over JavaScript"
    │
    v (embedding model)
    [0.019, -0.148, 0.901, ..., 0.438]  // Very similar vector!

"The weather in Mumbai is hot"
    │
    v (embedding model)
    [-0.567, 0.234, -0.123, ..., 0.789]  // Very different vector
```

Similar meanings produce similar vectors. The distance between vectors measures semantic
similarity:

```
cosine_similarity("prefers TypeScript", "likes TS") = 0.96  (very similar)
cosine_similarity("prefers TypeScript", "weather in Mumbai") = 0.12  (unrelated)
```

### Vector Memory Retrieval Flow

```
┌──────────────────────────────────────────────────────────────────────┐
│                 VECTOR MEMORY RETRIEVAL                              │
│                                                                      │
│  Query: "What programming language does the user prefer?"            │
│         │                                                            │
│         v                                                            │
│  ┌──────────────┐                                                   │
│  │ Embed Query   │  Convert to vector                                │
│  │ [0.12, -0.34, │                                                   │
│  │  0.78, ...]   │                                                   │
│  └──────┬───────┘                                                   │
│         │                                                            │
│         v                                                            │
│  ┌──────────────────────────────────────────────┐                   │
│  │           Vector Database                     │                   │
│  │                                               │                   │
│  │  Memory 1: "Prefers TypeScript"  sim=0.91 <── MATCH              │
│  │  Memory 2: "Uses MongoDB"        sim=0.34                        │
│  │  Memory 3: "Works at fintech"    sim=0.21                        │
│  │  Memory 4: "Likes functional     sim=0.67                        │
│  │             programming"                                          │
│  │  Memory 5: "Chose Express over   sim=0.45                        │
│  │             Fastify"                                              │
│  └──────────────────────────────────────────────┘                   │
│         │                                                            │
│         v                                                            │
│  Top results (sim > threshold):                                     │
│  1. "Prefers TypeScript" (0.91)                                     │
│  2. "Likes functional programming" (0.67)                           │
│                                                                      │
│  Injected into prompt:                                              │
│  "Based on your memories: User prefers TypeScript and               │
│   likes functional programming style."                              │
└──────────────────────────────────────────────────────────────────────┘
```

### Importance Scoring

Not all memories are equally important. An importance score determines how long a memory
persists and how likely it is to be retrieved:

```typescript
function calculateImportance(memory: {
  content: string;
  type: string;
  accessCount: number;
  lastAccessed: Date;
  createdAt: Date;
}): number {
  // Base importance by type
  const typeWeights: Record<string, number> = {
    "core_preference": 0.9,    // "Prefers TypeScript"
    "project_fact": 0.7,       // "Uses MongoDB 7.0"
    "interaction_detail": 0.3, // "Asked about hooks"
    "greeting": 0.1,           // "Said good morning"
  };

  let score = typeWeights[memory.type] || 0.5;

  // Boost for frequently accessed memories
  score += Math.min(memory.accessCount * 0.05, 0.2);

  // Decay for old, unused memories
  const daysSinceAccess = (Date.now() - memory.lastAccessed.getTime())
    / (1000 * 60 * 60 * 24);
  const decayFactor = Math.exp(-0.01 * daysSinceAccess); // exponential decay
  score *= decayFactor;

  return Math.min(Math.max(score, 0), 1); // clamp to [0, 1]
}
```

### Memory Decay

Like human memory, agent memories should fade if not reinforced. This prevents the memory
store from growing indefinitely and keeps retrieval relevant:

```
┌──────────────────────────────────────────────────────────────┐
│                    MEMORY DECAY CURVE                         │
│                                                              │
│  Importance                                                  │
│  1.0 │*                                                      │
│      │ *                                                     │
│  0.8 │  *     * (reinforced -- accessed again)               │
│      │   *   * *                                             │
│  0.6 │    * *    *                                           │
│      │     *      *                                          │
│  0.4 │             *                                         │
│      │              *                                        │
│  0.2 │               *  *  *  *                              │
│      │ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ DECAY THRESHOLD ─ ─      │
│  0.0 │──────────────────────────────────────── Time          │
│      Day 1    Day 7   Day 14   Day 30   Day 60              │
│                                                              │
│  Memories below threshold are candidates for deletion        │
└──────────────────────────────────────────────────────────────┘
```

### Memory Consolidation

Like sleep consolidation in human memory, agent memories should periodically be
consolidated -- merging related memories, resolving contradictions, and strengthening
important patterns:

```typescript
async function consolidateMemories(
  memories: Memory[],
  llm: LLMClient
): Promise<Memory[]> {
  // Group related memories
  const clusters = await clusterBySimilarity(memories, 0.85);

  const consolidated: Memory[] = [];

  for (const cluster of clusters) {
    if (cluster.length === 1) {
      consolidated.push(cluster[0]);
      continue;
    }

    // Merge similar memories using LLM
    const mergedContent = await llm.chat([{
      role: "system",
      content: "Merge these related memories into a single, comprehensive memory. " +
               "Resolve any contradictions by keeping the most recent information."
    }, {
      role: "user",
      content: cluster.map((m, i) =>
        `Memory ${i + 1} (${m.createdAt.toISOString()}): ${m.content}`
      ).join("\n")
    }]);

    consolidated.push({
      id: generateId(),
      content: mergedContent,
      importance: Math.max(...cluster.map(m => m.importance)),
      createdAt: new Date(),
      lastAccessed: new Date(),
      accessCount: cluster.reduce((sum, m) => sum + m.accessCount, 0),
      sourceMemories: cluster.map(m => m.id),
    });
  }

  return consolidated;
}
```

### Limitations

1. **Embedding quality.** The embedding model determines retrieval quality. Poor embeddings
   mean irrelevant retrieval.
2. **Dimensionality.** Higher dimensions capture more nuance but use more storage and are
   slower to search.
3. **Cold start.** New users have no memories, so the system cannot personalize until
   enough data accumulates.
4. **False matches.** Semantic similarity is not perfect. "Python snake" and "Python
   programming" have similar embeddings but mean completely different things.

### Real-World Usage

- **Mem0** (popular open-source memory layer) uses vector storage with importance scoring
  as its core architecture.
- **Pinecone**, **Qdrant**, **Weaviate**, and **ChromaDB** are the primary vector databases
  used for memory storage.
- **MongoDB Atlas Vector Search** lets you add vector memory to an existing MongoDB
  deployment -- relevant for MERN stack developers.

---

## 8. Memory Retrieval Strategies

### The Retrieval Problem

Having a great memory store is useless if you cannot find the right memories at the right
time. Retrieval is the hardest part of memory systems, and the strategy you choose
dramatically affects agent quality.

### Strategy 1: Recency-Weighted Retrieval

Prioritize recent memories. What happened yesterday is usually more relevant than what
happened last month.

```typescript
function recencyScore(memory: Memory): number {
  const hoursAgo = (Date.now() - memory.lastAccessed.getTime()) / (1000 * 60 * 60);

  // Exponential decay: half-life of 72 hours
  return Math.exp(-0.693 * hoursAgo / 72);
}

// Example scores:
// 1 hour ago:   0.990
// 24 hours ago: 0.794
// 72 hours ago: 0.500 (half-life)
// 7 days ago:   0.125
// 30 days ago:  0.001
```

**When to use:** Chat assistants, customer support, task-oriented agents.
**When not to use:** Knowledge bases, preference systems (preferences do not decay).

### Strategy 2: Importance-Weighted Retrieval

Prioritize memories marked as highly important, regardless of age.

```typescript
function importanceScore(memory: Memory): number {
  return memory.importance; // 0.0 to 1.0, set during memory creation
}

// Examples:
// "User is allergic to shellfish" -> importance: 1.0 (safety-critical)
// "User prefers dark mode"       -> importance: 0.7 (strong preference)
// "User asked about weather"     -> importance: 0.2 (trivial)
```

**When to use:** Safety-critical applications, preference-heavy agents.
**When not to use:** When all memories are roughly equal importance.

### Strategy 3: Relevance-Weighted Retrieval

Use semantic similarity between the current query and stored memories.

```typescript
async function relevanceScore(
  query: string,
  memory: Memory,
  embedder: EmbeddingModel
): Promise<number> {
  const queryEmbedding = await embedder.embed(query);
  return cosineSimilarity(queryEmbedding, memory.embedding);
}
```

**When to use:** Knowledge retrieval, Q&A systems, factual recall.
**When not to use:** When temporal context matters more than topical similarity.

### Strategy 4: Hybrid Scoring (The Best Approach)

Combine all three strategies with tunable weights. This is what production systems use:

```typescript
interface RetrievalConfig {
  recencyWeight: number;    // alpha
  importanceWeight: number; // beta
  relevanceWeight: number;  // gamma
}

async function hybridScore(
  query: string,
  memory: Memory,
  config: RetrievalConfig,
  embedder: EmbeddingModel
): Promise<number> {
  const recency = recencyScore(memory);
  const importance = importanceScore(memory);
  const relevance = await relevanceScore(query, memory, embedder);

  return (
    config.recencyWeight * recency +
    config.importanceWeight * importance +
    config.relevanceWeight * relevance
  );
}

// Different configurations for different use cases:
const chatAssistant: RetrievalConfig = {
  recencyWeight: 0.4,     // Recent context matters most
  importanceWeight: 0.2,  // Some weight on importance
  relevanceWeight: 0.4,   // Topical relevance matters
};

const personalAssistant: RetrievalConfig = {
  recencyWeight: 0.2,     // Less recency bias
  importanceWeight: 0.4,  // Preferences are key
  relevanceWeight: 0.4,   // Relevant context matters
};

const knowledgeAgent: RetrievalConfig = {
  recencyWeight: 0.1,     // Facts don't decay
  importanceWeight: 0.3,  // Important facts first
  relevanceWeight: 0.6,   // Topical match is critical
};
```

### Retrieval Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│               HYBRID RETRIEVAL PIPELINE                          │
│                                                                  │
│  Current Query ──────────┐                                       │
│                          │                                       │
│                          v                                       │
│              ┌───────────────────┐                               │
│              │  Query Embedder    │                               │
│              └─────────┬─────────┘                               │
│                        │                                         │
│           ┌────────────┼────────────┐                            │
│           v            v            v                            │
│    ┌──────────┐ ┌──────────┐ ┌──────────┐                       │
│    │ Recency  │ │Importance│ │Relevance │                       │
│    │ Scorer   │ │ Scorer   │ │ Scorer   │                       │
│    │ (time    │ │ (stored  │ │ (cosine  │                       │
│    │  decay)  │ │  score)  │ │  sim.)   │                       │
│    └────┬─────┘ └────┬─────┘ └────┬─────┘                       │
│         │            │            │                              │
│         v            v            v                              │
│    ┌──────────────────────────────────┐                          │
│    │      Weighted Combination        │                          │
│    │  score = a*R + b*I + g*S         │                          │
│    └──────────────┬───────────────────┘                          │
│                   │                                              │
│                   v                                              │
│    ┌──────────────────────────────────┐                          │
│    │    Top-K Selection + Dedup       │                          │
│    └──────────────┬───────────────────┘                          │
│                   │                                              │
│                   v                                              │
│         Retrieved Memories                                       │
│         injected into prompt                                     │
└──────────────────────────────────────────────────────────────────┘
```

### Context Window Packing

After retrieval, memories must be formatted and packed into the context window efficiently:

```typescript
function packMemoriesIntoPrompt(
  memories: ScoredMemory[],
  maxTokens: number
): string {
  let packed = "## Relevant Memories\n\n";
  let tokenCount = countTokens(packed);

  for (const memory of memories) {
    const formatted = `- [${memory.type}] ${memory.content} ` +
                      `(confidence: ${memory.score.toFixed(2)})\n`;
    const entryTokens = countTokens(formatted);

    if (tokenCount + entryTokens > maxTokens) break;

    packed += formatted;
    tokenCount += entryTokens;
  }

  return packed;
}
```

---

## 9. Memory Architecture Patterns

### Pattern 1: Buffer Memory

The simplest pattern. Store all messages in a list, send them all to the LLM.

```typescript
class BufferMemory {
  private messages: Message[] = [];

  add(message: Message): void {
    this.messages.push(message);
  }

  getContext(): Message[] {
    return [...this.messages];
  }
}
```

**Pros:** Simple, no information loss within the window.
**Cons:** Unbounded growth, hits context limits fast.
**Use when:** Short conversations, demos, prototypes.

**Web dev analogy:** Like storing everything in React state with no pagination. Works for
small datasets, breaks at scale.

### Pattern 2: Summary Memory

Periodically summarize old messages, keep recent ones verbatim.

```typescript
class SummaryMemory {
  private summary: string = "";
  private recentMessages: Message[] = [];
  private maxRecentMessages: number = 10;

  async add(message: Message, llm: LLMClient): Promise<void> {
    this.recentMessages.push(message);

    if (this.recentMessages.length > this.maxRecentMessages) {
      // Summarize oldest messages
      const toSummarize = this.recentMessages.splice(
        0,
        this.recentMessages.length - this.maxRecentMessages
      );

      this.summary = await llm.chat([{
        role: "system",
        content: "Combine the existing summary with new messages into " +
                 "a concise summary. Preserve key facts, decisions, and context."
      }, {
        role: "user",
        content: `Existing summary: ${this.summary}\n\n` +
                 `New messages:\n${toSummarize.map(
                   m => `${m.role}: ${m.content}`
                 ).join("\n")}`
      }]);
    }
  }

  getContext(): Message[] {
    const context: Message[] = [];
    if (this.summary) {
      context.push({
        role: "system",
        content: `Previous conversation summary: ${this.summary}`
      });
    }
    context.push(...this.recentMessages);
    return context;
  }
}
```

**Pros:** Bounded token usage, preserves key information.
**Cons:** Summarization costs, information loss, summary drift.
**Use when:** Long conversations, cost-sensitive applications.

### Pattern 3: Entity Memory

Track specific entities (people, projects, technologies) mentioned in conversation and
maintain structured knowledge about each:

```typescript
class EntityMemory {
  private entities: Map<string, EntityInfo> = new Map();

  async extractEntities(
    message: string,
    llm: LLMClient
  ): Promise<void> {
    const extraction = await llm.chat([{
      role: "system",
      content: `Extract entities from this message. For each entity, provide:
        - name: the entity name
        - type: person | project | technology | organization | concept
        - facts: array of facts learned about this entity
        Return JSON array.`
    }, {
      role: "user",
      content: message
    }]);

    const extracted = JSON.parse(extraction);
    for (const entity of extracted) {
      const existing = this.entities.get(entity.name);
      if (existing) {
        // Merge new facts with existing
        existing.facts.push(...entity.facts);
        existing.lastMentioned = new Date();
        existing.mentionCount++;
      } else {
        this.entities.set(entity.name, {
          name: entity.name,
          type: entity.type,
          facts: entity.facts,
          firstMentioned: new Date(),
          lastMentioned: new Date(),
          mentionCount: 1,
        });
      }
    }
  }

  getEntityContext(relevantEntities?: string[]): string {
    const entities = relevantEntities
      ? relevantEntities.map(name => this.entities.get(name)).filter(Boolean)
      : Array.from(this.entities.values());

    return entities.map(entity =>
      `**${entity!.name}** (${entity!.type}):\n` +
      entity!.facts.map(f => `  - ${f}`).join("\n")
    ).join("\n\n");
  }
}

interface EntityInfo {
  name: string;
  type: string;
  facts: string[];
  firstMentioned: Date;
  lastMentioned: Date;
  mentionCount: number;
}
```

**Pros:** Structured knowledge, easy to query, handles updates naturally.
**Cons:** Extraction accuracy, entity resolution ("JS" vs "JavaScript" vs "ECMAScript").
**Use when:** Agents that work with complex domains involving many entities.

### Pattern 4: Knowledge Graph Memory

Build a graph of relationships between entities:

```typescript
class KnowledgeGraphMemory {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: GraphEdge[] = [];

  addTriple(subject: string, predicate: string, object: string): void {
    // Ensure nodes exist
    if (!this.nodes.has(subject)) {
      this.nodes.set(subject, { id: subject, type: "entity", properties: {} });
    }
    if (!this.nodes.has(object)) {
      this.nodes.set(object, { id: object, type: "entity", properties: {} });
    }

    // Check for existing edge (update vs create)
    const existing = this.edges.find(
      e => e.subject === subject && e.predicate === predicate
    );

    if (existing) {
      existing.object = object; // Update relationship
      existing.updatedAt = new Date();
    } else {
      this.edges.push({
        subject,
        predicate,
        object,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  query(subject: string): { predicate: string; object: string }[] {
    return this.edges
      .filter(e => e.subject === subject)
      .map(e => ({ predicate: e.predicate, object: e.object }));
  }

  getRelated(entity: string, depth: number = 2): string {
    const visited = new Set<string>();
    const result: string[] = [];

    const traverse = (node: string, d: number) => {
      if (d === 0 || visited.has(node)) return;
      visited.add(node);

      const relations = this.edges.filter(
        e => e.subject === node || e.object === node
      );

      for (const rel of relations) {
        result.push(`${rel.subject} --[${rel.predicate}]--> ${rel.object}`);
        const next = rel.subject === node ? rel.object : rel.subject;
        traverse(next, d - 1);
      }
    };

    traverse(entity, depth);
    return result.join("\n");
  }
}

interface GraphNode {
  id: string;
  type: string;
  properties: Record<string, any>;
}

interface GraphEdge {
  subject: string;
  predicate: string;
  object: string;
  createdAt: Date;
  updatedAt: Date;
}
```

**Pros:** Rich relationship modeling, graph traversal for complex queries.
**Cons:** Complex to maintain, extraction accuracy, scaling challenges.
**Use when:** Complex domains with many interrelated entities.

### Pattern 5: Hybrid Memory Architecture

Production systems combine multiple patterns:

```
┌──────────────────────────────────────────────────────────────────────┐
│               HYBRID MEMORY ARCHITECTURE                             │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                    MEMORY MANAGER                             │    │
│  │                                                               │    │
│  │  Input: user message + current context                        │    │
│  │  Output: enriched context for LLM                             │    │
│  └──────────────────────┬────────────────────────────────────────┘    │
│                         │                                            │
│           ┌─────────────┼─────────────┬─────────────┐                │
│           v             v             v             v                │
│    ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐      │
│    │  Buffer    │ │  Summary   │ │  Entity    │ │  Vector    │      │
│    │  Memory    │ │  Memory    │ │  Memory    │ │  Memory    │      │
│    │            │ │            │ │            │ │            │      │
│    │ Last N     │ │ Compressed │ │ Structured │ │ Semantic   │      │
│    │ messages   │ │ history    │ │ facts      │ │ retrieval  │      │
│    │            │ │            │ │            │ │            │      │
│    │ (in-memory)│ │ (in-memory)│ │ (MongoDB)  │ │ (Qdrant)   │      │
│    └─────┬──────┘ └─────┬──────┘ └─────┬──────┘ └─────┬──────┘      │
│          │              │              │              │              │
│          v              v              v              v              │
│    ┌──────────────────────────────────────────────────────────┐      │
│    │                 CONTEXT ASSEMBLER                         │      │
│    │                                                          │      │
│    │  System prompt                                           │      │
│    │  + Summary of older conversation                         │      │
│    │  + Relevant entity facts                                 │      │
│    │  + Relevant memories from vector search                  │      │
│    │  + Recent messages (verbatim)                            │      │
│    │  + Current user message                                  │      │
│    └──────────────────────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────────────────────┘
```

This is the architecture you should aim for in production. Each layer serves a purpose:

| Layer | Purpose | Storage | Latency |
|-------|---------|---------|---------|
| Buffer | Current conversation | In-memory | <1ms |
| Summary | Compressed history | In-memory/Redis | <1ms |
| Entity | Structured facts | MongoDB/PostgreSQL | ~5ms |
| Vector | Semantic retrieval | Qdrant/Pinecone | ~20ms |

---

## 10. Production Memory Systems

### Storage Backend Selection

Each storage backend has different strengths:

| Backend | Best For | Latency | Scalability | Cost |
|---------|---------|---------|-------------|------|
| In-memory | Buffer, working context | <1ms | Single process | Free |
| Redis | Short-term, session state | ~1ms | Horizontal | Low |
| MongoDB | Entity facts, episodes | ~5ms | Horizontal | Medium |
| PostgreSQL | Relational facts, knowledge graph | ~5ms | Vertical | Medium |
| Qdrant | Vector similarity search | ~20ms | Horizontal | Medium |
| Pinecone | Managed vector search | ~30ms | Managed | High |
| ChromaDB | Local vector search | ~10ms | Single node | Free |

### Redis for Short-Term Memory

Redis is ideal for session state and short-term memory because of its speed and built-in
TTL (time-to-live):

```typescript
import Redis from "ioredis";

class RedisShortTermMemory {
  private redis: Redis;
  private sessionTTL: number = 3600; // 1 hour

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl);
  }

  async addMessage(
    sessionId: string,
    message: Message
  ): Promise<void> {
    const key = `session:${sessionId}:messages`;

    await this.redis
      .multi()
      .rpush(key, JSON.stringify({
        ...message,
        timestamp: Date.now(),
      }))
      .expire(key, this.sessionTTL)
      .exec();
  }

  async getMessages(
    sessionId: string,
    limit?: number
  ): Promise<Message[]> {
    const key = `session:${sessionId}:messages`;
    const messages = limit
      ? await this.redis.lrange(key, -limit, -1)
      : await this.redis.lrange(key, 0, -1);

    // Refresh TTL on access
    await this.redis.expire(key, this.sessionTTL);

    return messages.map(m => JSON.parse(m));
  }

  async clearSession(sessionId: string): Promise<void> {
    await this.redis.del(`session:${sessionId}:messages`);
  }
}
```

### MongoDB for Long-Term Memory

MongoDB is a natural fit for storing structured memories (you already know it from MERN):

```typescript
import { MongoClient, Collection } from "mongodb";

interface MemoryDocument {
  _id: string;
  userId: string;
  type: "preference" | "fact" | "episode" | "procedure";
  content: string;
  importance: number;
  embedding?: number[];
  metadata: Record<string, any>;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  lastAccessed: Date;
  accessCount: number;
  expiresAt?: Date; // TTL for auto-deletion
}

class MongoLongTermMemory {
  private collection: Collection<MemoryDocument>;

  constructor(collection: Collection<MemoryDocument>) {
    this.collection = collection;
  }

  async initialize(): Promise<void> {
    // Create indexes for efficient retrieval
    await this.collection.createIndex({ userId: 1, type: 1 });
    await this.collection.createIndex({ userId: 1, importance: -1 });
    await this.collection.createIndex({ userId: 1, lastAccessed: -1 });
    await this.collection.createIndex({ tags: 1 });
    await this.collection.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 } // MongoDB TTL index
    );
  }

  async store(
    userId: string,
    memory: Omit<MemoryDocument, "_id" | "userId" | "createdAt" |
                 "updatedAt" | "lastAccessed" | "accessCount">
  ): Promise<string> {
    const id = crypto.randomUUID();
    const now = new Date();

    await this.collection.insertOne({
      _id: id,
      userId,
      ...memory,
      createdAt: now,
      updatedAt: now,
      lastAccessed: now,
      accessCount: 0,
    });

    return id;
  }

  async retrieve(
    userId: string,
    options: {
      type?: string;
      minImportance?: number;
      limit?: number;
      tags?: string[];
    } = {}
  ): Promise<MemoryDocument[]> {
    const query: any = { userId };

    if (options.type) query.type = options.type;
    if (options.minImportance) {
      query.importance = { $gte: options.minImportance };
    }
    if (options.tags?.length) {
      query.tags = { $in: options.tags };
    }

    const memories = await this.collection
      .find(query)
      .sort({ importance: -1, lastAccessed: -1 })
      .limit(options.limit || 20)
      .toArray();

    // Update access metadata
    const ids = memories.map(m => m._id);
    await this.collection.updateMany(
      { _id: { $in: ids } },
      {
        $set: { lastAccessed: new Date() },
        $inc: { accessCount: 1 },
      }
    );

    return memories;
  }

  async update(id: string, updates: Partial<MemoryDocument>): Promise<void> {
    await this.collection.updateOne(
      { _id: id },
      { $set: { ...updates, updatedAt: new Date() } }
    );
  }

  async delete(id: string): Promise<void> {
    await this.collection.deleteOne({ _id: id });
  }

  async deleteAllForUser(userId: string): Promise<number> {
    const result = await this.collection.deleteMany({ userId });
    return result.deletedCount;
  }
}
```

### Vector Database for Semantic Memory

Using Qdrant for vector-based semantic retrieval:

```typescript
import { QdrantClient } from "@qdrant/js-client-rest";
import OpenAI from "openai";

class QdrantSemanticMemory {
  private qdrant: QdrantClient;
  private openai: OpenAI;
  private collectionName: string;

  constructor(qdrantUrl: string, openaiApiKey: string, collection: string) {
    this.qdrant = new QdrantClient({ url: qdrantUrl });
    this.openai = new OpenAI({ apiKey: openaiApiKey });
    this.collectionName = collection;
  }

  async initialize(): Promise<void> {
    // Create collection if it doesn't exist
    const collections = await this.qdrant.getCollections();
    const exists = collections.collections.some(
      c => c.name === this.collectionName
    );

    if (!exists) {
      await this.qdrant.createCollection(this.collectionName, {
        vectors: {
          size: 1536, // OpenAI text-embedding-3-small dimension
          distance: "Cosine",
        },
      });

      // Create payload index for filtering
      await this.qdrant.createPayloadIndex(this.collectionName, {
        field_name: "userId",
        field_schema: "keyword",
      });
    }
  }

  async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });
    return response.data[0].embedding;
  }

  async store(
    userId: string,
    content: string,
    metadata: Record<string, any> = {}
  ): Promise<string> {
    const id = crypto.randomUUID();
    const embedding = await this.embed(content);

    await this.qdrant.upsert(this.collectionName, {
      points: [{
        id,
        vector: embedding,
        payload: {
          userId,
          content,
          ...metadata,
          createdAt: new Date().toISOString(),
        },
      }],
    });

    return id;
  }

  async search(
    userId: string,
    query: string,
    limit: number = 5
  ): Promise<{ content: string; score: number; metadata: any }[]> {
    const queryEmbedding = await this.embed(query);

    const results = await this.qdrant.search(this.collectionName, {
      vector: queryEmbedding,
      limit,
      filter: {
        must: [{ key: "userId", match: { value: userId } }],
      },
      with_payload: true,
    });

    return results.map(r => ({
      content: (r.payload as any).content,
      score: r.score,
      metadata: r.payload,
    }));
  }
}
```

### TTL and Garbage Collection

Memory systems need cleanup mechanisms to prevent unbounded growth:

```typescript
class MemoryGarbageCollector {
  private mongo: MongoLongTermMemory;
  private qdrant: QdrantSemanticMemory;

  async runCleanup(): Promise<CleanupReport> {
    const report: CleanupReport = {
      memoriesDeleted: 0,
      memoriesDecayed: 0,
      memoriesConsolidated: 0,
    };

    // 1. Delete expired memories (MongoDB TTL handles this automatically)

    // 2. Decay importance of unused memories
    const staleMemories = await this.mongo.retrieve("*", {
      // Memories not accessed in 30 days
    });
    // This would be a custom query in practice

    // 3. Consolidate similar memories
    // Group memories by user, find clusters, merge similar ones

    // 4. Delete very low importance memories
    // Remove memories with importance < 0.1

    return report;
  }
}

interface CleanupReport {
  memoriesDeleted: number;
  memoriesDecayed: number;
  memoriesConsolidated: number;
}
```

### Privacy and GDPR Considerations

Storing user memories creates legal obligations:

```typescript
class PrivacyCompliantMemory {
  // Right to be forgotten
  async deleteAllUserData(userId: string): Promise<void> {
    await this.shortTermMemory.clearSession(userId);
    await this.longTermMemory.deleteAllForUser(userId);
    await this.vectorMemory.deleteByUserId(userId);
    await this.auditLog.record("data_deletion", userId);
  }

  // Data export (GDPR Article 20)
  async exportUserData(userId: string): Promise<UserDataExport> {
    return {
      shortTermMemories: await this.shortTermMemory.getMessages(userId),
      longTermMemories: await this.longTermMemory.retrieve(userId),
      semanticMemories: await this.vectorMemory.getAll(userId),
      exportDate: new Date(),
    };
  }

  // Anonymize for analytics
  async anonymizeMemory(memory: Memory): Promise<Memory> {
    return {
      ...memory,
      content: await this.anonymizer.process(memory.content),
      metadata: this.stripPII(memory.metadata),
    };
  }
}
```

### Memory Lifecycle

```
┌──────────────────────────────────────────────────────────────────────┐
│                    MEMORY LIFECYCLE                                   │
│                                                                      │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐   │
│  │ CREATION │────>│ STORAGE  │────>│ RETRIEVAL│────>│  USAGE   │   │
│  │          │     │          │     │          │     │          │   │
│  │ Extract  │     │ Embed    │     │ Search   │     │ Inject   │   │
│  │ from     │     │ Index    │     │ Score    │     │ into     │   │
│  │ convo    │     │ Store    │     │ Rank     │     │ prompt   │   │
│  └──────────┘     └──────────┘     └────┬─────┘     └──────────┘   │
│                                         │                           │
│                                         v                           │
│                                    ┌──────────┐                     │
│                                    │  UPDATE  │                     │
│                                    │          │                     │
│                                    │ Reinforce│                     │
│                                    │ or decay │                     │
│                                    │ access   │                     │
│                                    │ count++  │                     │
│                                    └────┬─────┘                     │
│                                         │                           │
│                        ┌────────────────┼────────────────┐          │
│                        v                                 v          │
│                  ┌──────────┐                     ┌──────────┐      │
│                  │CONSOLIDATE│                     │  DELETE  │      │
│                  │           │                     │          │      │
│                  │ Merge     │                     │ TTL      │      │
│                  │ duplicates│                     │ Decay    │      │
│                  │ Resolve   │                     │ User     │      │
│                  │ conflicts │                     │ request  │      │
│                  └──────────┘                     └──────────┘      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 11. Code Examples

### Beginner: Conversation Buffer Memory with Sliding Window

A complete, runnable conversation memory system with token counting and sliding window
truncation:

```typescript
// beginner-buffer-memory.ts
// Run: npx ts-node beginner-buffer-memory.ts
// Requires: npm install openai tiktoken readline

import OpenAI from "openai";
import { encoding_for_model } from "tiktoken";
import * as readline from "readline";

// ─── Types ────────────────────────────────────────────────────────────
interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

interface BufferMemoryConfig {
  maxTokens: number;       // Maximum tokens for conversation history
  model: string;           // Model name for token counting
  systemPrompt: string;    // System prompt (always kept)
}

// ─── Token Counter ────────────────────────────────────────────────────
class TokenCounter {
  private encoder;

  constructor(model: string) {
    // tiktoken uses model families
    try {
      this.encoder = encoding_for_model(model as any);
    } catch {
      this.encoder = encoding_for_model("gpt-4" as any);
    }
  }

  count(text: string): number {
    return this.encoder.encode(text).length;
  }

  countMessage(message: Message): number {
    // OpenAI adds ~4 tokens per message for formatting
    return this.count(message.content) + 4;
  }

  countMessages(messages: Message[]): number {
    return messages.reduce((sum, msg) => sum + this.countMessage(msg), 0);
  }

  free(): void {
    this.encoder.free();
  }
}

// ─── Buffer Memory ───────────────────────────────────────────────────
class ConversationBufferMemory {
  private messages: Message[] = [];
  private config: BufferMemoryConfig;
  private tokenCounter: TokenCounter;

  constructor(config: BufferMemoryConfig) {
    this.config = config;
    this.tokenCounter = new TokenCounter(config.model);

    // Start with system prompt
    this.messages.push({
      role: "system",
      content: config.systemPrompt,
    });
  }

  addMessage(message: Message): void {
    this.messages.push(message);
    this.truncateIfNeeded();
  }

  private truncateIfNeeded(): void {
    let totalTokens = this.tokenCounter.countMessages(this.messages);

    if (totalTokens <= this.config.maxTokens) return;

    console.log(`\n[Memory] Token limit reached (${totalTokens}/${this.config.maxTokens})`);

    // Always keep system message (index 0) and the most recent message
    // Remove oldest non-system messages until under limit
    while (
      totalTokens > this.config.maxTokens &&
      this.messages.length > 2 // Keep system + at least current message
    ) {
      const removed = this.messages.splice(1, 1)[0]; // Remove oldest non-system
      const removedTokens = this.tokenCounter.countMessage(removed);
      totalTokens -= removedTokens;
      console.log(
        `[Memory] Dropped message (${removed.role}, ${removedTokens} tokens): ` +
        `"${removed.content.slice(0, 50)}..."`
      );
    }

    console.log(`[Memory] New total: ${totalTokens} tokens\n`);
  }

  getContext(): Message[] {
    return [...this.messages];
  }

  getStats(): {
    messageCount: number;
    totalTokens: number;
    tokenBudgetUsed: string;
  } {
    const totalTokens = this.tokenCounter.countMessages(this.messages);
    return {
      messageCount: this.messages.length,
      totalTokens,
      tokenBudgetUsed:
        `${((totalTokens / this.config.maxTokens) * 100).toFixed(1)}%`,
    };
  }

  cleanup(): void {
    this.tokenCounter.free();
  }
}

// ─── Chat Agent ──────────────────────────────────────────────────────
class ChatAgent {
  private openai: OpenAI;
  private memory: ConversationBufferMemory;
  private model: string;

  constructor(apiKey: string, model: string = "gpt-4o-mini") {
    this.openai = new OpenAI({ apiKey });
    this.model = model;

    this.memory = new ConversationBufferMemory({
      maxTokens: 2000, // Small limit to demonstrate truncation
      model,
      systemPrompt:
        "You are a helpful coding assistant. You remember everything " +
        "the user tells you in this conversation. Be concise.",
    });
  }

  async chat(userMessage: string): Promise<string> {
    // Add user message to memory
    this.memory.addMessage({ role: "user", content: userMessage });

    // Get full context from memory
    const context = this.memory.getContext();

    // Call LLM with conversation history
    const response = await this.openai.chat.completions.create({
      model: this.model,
      messages: context,
      temperature: 0.7,
      max_tokens: 500,
    });

    const assistantMessage = response.choices[0].message.content || "";

    // Add assistant response to memory
    this.memory.addMessage({ role: "assistant", content: assistantMessage });

    return assistantMessage;
  }

  getMemoryStats() {
    return this.memory.getStats();
  }

  cleanup(): void {
    this.memory.cleanup();
  }
}

// ─── Main ────────────────────────────────────────────────────────────
async function main() {
  const agent = new ChatAgent(process.env.OPENAI_API_KEY || "");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("Chat with memory buffer (type 'quit' to exit, 'stats' for memory stats)\n");

  const ask = () => {
    rl.question("You: ", async (input) => {
      const trimmed = input.trim();
      if (trimmed === "quit") {
        agent.cleanup();
        rl.close();
        return;
      }

      if (trimmed === "stats") {
        console.log("Memory Stats:", agent.getMemoryStats());
        ask();
        return;
      }

      try {
        const response = await agent.chat(trimmed);
        console.log(`\nAssistant: ${response}\n`);
      } catch (error: any) {
        console.error(`Error: ${error.message}`);
      }

      ask();
    });
  };

  ask();
}

main().catch(console.error);
```

### Intermediate: Summary Memory + Entity Memory

A system that both summarizes old conversation and tracks entities (people, projects,
technologies) mentioned in the conversation:

```typescript
// intermediate-summary-entity-memory.ts
// Run: npx ts-node intermediate-summary-entity-memory.ts
// Requires: npm install openai tiktoken

import OpenAI from "openai";

// ─── Types ────────────────────────────────────────────────────────────
interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

interface Entity {
  name: string;
  type: "person" | "project" | "technology" | "organization" | "concept";
  facts: string[];
  firstMentioned: Date;
  lastMentioned: Date;
  mentionCount: number;
}

interface SummaryEntityMemoryConfig {
  maxRecentMessages: number;  // Messages to keep verbatim
  maxSummaryTokens: number;   // Max tokens for summary
  maxEntityTokens: number;    // Max tokens for entity context
  systemPrompt: string;
}

// ─── Entity Extractor ────────────────────────────────────────────────
class EntityExtractor {
  private openai: OpenAI;

  constructor(openai: OpenAI) {
    this.openai = openai;
  }

  async extract(message: string): Promise<{
    name: string;
    type: Entity["type"];
    facts: string[];
  }[]> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "system",
        content: `Extract entities mentioned in the user message. For each entity, identify:
- name: the entity name (normalize to proper case)
- type: one of "person", "project", "technology", "organization", "concept"
- facts: array of facts stated about this entity

Only extract entities where specific facts are stated. Skip generic mentions.
Return a JSON array. If no entities found, return [].

Examples:
"I use React and TypeScript for my project called TaskMaster"
-> [
  {"name": "React", "type": "technology", "facts": ["Used by the user"]},
  {"name": "TypeScript", "type": "technology", "facts": ["Used by the user"]},
  {"name": "TaskMaster", "type": "project", "facts": ["User's project", "Uses React and TypeScript"]}
]

"My colleague Sarah reviewed the PR yesterday"
-> [{"name": "Sarah", "type": "person", "facts": ["User's colleague", "Reviewed a PR"]}]`
      }, {
        role: "user",
        content: message,
      }],
      response_format: { type: "json_object" },
      temperature: 0,
    });

    try {
      const parsed = JSON.parse(response.choices[0].message.content || "{}");
      return parsed.entities || parsed || [];
    } catch {
      return [];
    }
  }
}

// ─── Summary Memory ──────────────────────────────────────────────────
class SummaryMemory {
  private openai: OpenAI;
  private summary: string = "";
  private recentMessages: Message[] = [];
  private maxRecent: number;

  constructor(openai: OpenAI, maxRecent: number) {
    this.openai = openai;
    this.maxRecent = maxRecent;
  }

  async addMessage(message: Message): Promise<void> {
    this.recentMessages.push(message);

    // Check if we need to summarize
    if (this.recentMessages.length > this.maxRecent * 2) {
      await this.compress();
    }
  }

  private async compress(): Promise<void> {
    // Take the older half of messages and summarize them
    const toSummarize = this.recentMessages.splice(
      0,
      this.recentMessages.length - this.maxRecent
    );

    const messagesText = toSummarize
      .map(m => `${m.role}: ${m.content}`)
      .join("\n");

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "system",
        content: `Combine the existing summary with new conversation messages into a
concise updated summary. Focus on:
- Key decisions made
- Important facts learned
- User preferences expressed
- Problems discussed and solutions found
- Action items or follow-ups

Be concise but preserve all important information. Use bullet points.`,
      }, {
        role: "user",
        content: `EXISTING SUMMARY:\n${this.summary || "(none)"}\n\n` +
                 `NEW MESSAGES:\n${messagesText}`,
      }],
      temperature: 0,
      max_tokens: 500,
    });

    this.summary = response.choices[0].message.content || this.summary;
    console.log(`[Summary Memory] Compressed ${toSummarize.length} messages into summary`);
  }

  getSummary(): string {
    return this.summary;
  }

  getRecentMessages(): Message[] {
    return [...this.recentMessages];
  }
}

// ─── Entity Memory ───────────────────────────────────────────────────
class EntityMemory {
  private entities: Map<string, Entity> = new Map();
  private extractor: EntityExtractor;

  constructor(openai: OpenAI) {
    this.extractor = new EntityExtractor(openai);
  }

  async processMessage(message: string): Promise<void> {
    const extracted = await this.extractor.extract(message);

    for (const entity of extracted) {
      const key = entity.name.toLowerCase();
      const existing = this.entities.get(key);

      if (existing) {
        // Merge new facts, avoiding duplicates
        const newFacts = entity.facts.filter(
          f => !existing.facts.some(
            ef => ef.toLowerCase() === f.toLowerCase()
          )
        );
        existing.facts.push(...newFacts);
        existing.lastMentioned = new Date();
        existing.mentionCount++;

        if (newFacts.length > 0) {
          console.log(
            `[Entity Memory] Updated "${entity.name}": +${newFacts.length} facts`
          );
        }
      } else {
        this.entities.set(key, {
          name: entity.name,
          type: entity.type,
          facts: entity.facts,
          firstMentioned: new Date(),
          lastMentioned: new Date(),
          mentionCount: 1,
        });
        console.log(
          `[Entity Memory] New entity: "${entity.name}" (${entity.type})`
        );
      }
    }
  }

  getEntityContext(relevantQuery?: string): string {
    if (this.entities.size === 0) return "";

    // Sort by mention count (most mentioned first)
    const sorted = Array.from(this.entities.values())
      .sort((a, b) => b.mentionCount - a.mentionCount);

    const lines = sorted.map(entity => {
      const facts = entity.facts.map(f => `  - ${f}`).join("\n");
      return `**${entity.name}** (${entity.type}, mentioned ${entity.mentionCount}x):\n${facts}`;
    });

    return lines.join("\n\n");
  }

  getEntity(name: string): Entity | undefined {
    return this.entities.get(name.toLowerCase());
  }

  getAllEntities(): Entity[] {
    return Array.from(this.entities.values());
  }
}

// ─── Combined Memory Agent ──────────────────────────────────────────
class SummaryEntityAgent {
  private openai: OpenAI;
  private summaryMemory: SummaryMemory;
  private entityMemory: EntityMemory;
  private systemPrompt: string;

  constructor(apiKey: string) {
    this.openai = new OpenAI({ apiKey });
    this.summaryMemory = new SummaryMemory(this.openai, 6);
    this.entityMemory = new EntityMemory(this.openai);
    this.systemPrompt =
      "You are a helpful assistant with memory capabilities. " +
      "You can remember facts about people, projects, and technologies " +
      "mentioned in conversation. Use the provided context to give " +
      "personalized, contextual responses.";
  }

  async chat(userMessage: string): Promise<string> {
    // Process message for entities (in parallel with main chat)
    const entityPromise = this.entityMemory.processMessage(userMessage);

    // Add to summary memory
    await this.summaryMemory.addMessage({ role: "user", content: userMessage });

    // Wait for entity extraction
    await entityPromise;

    // Build context
    const messages: Message[] = [
      { role: "system", content: this.systemPrompt },
    ];

    // Add summary if exists
    const summary = this.summaryMemory.getSummary();
    if (summary) {
      messages.push({
        role: "system",
        content: `## Conversation Summary\n${summary}`,
      });
    }

    // Add entity context
    const entityContext = this.entityMemory.getEntityContext();
    if (entityContext) {
      messages.push({
        role: "system",
        content: `## Known Entities\n${entityContext}`,
      });
    }

    // Add recent messages
    messages.push(...this.summaryMemory.getRecentMessages());

    // Call LLM
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7,
      max_tokens: 800,
    });

    const assistantMessage = response.choices[0].message.content || "";

    // Store assistant response
    await this.summaryMemory.addMessage({
      role: "assistant",
      content: assistantMessage,
    });

    return assistantMessage;
  }

  getEntities(): Entity[] {
    return this.entityMemory.getAllEntities();
  }
}

// ─── Demo ────────────────────────────────────────────────────────────
async function main() {
  const agent = new SummaryEntityAgent(process.env.OPENAI_API_KEY || "");

  // Simulate a conversation
  const messages = [
    "Hi, I'm Nikhil. I work at PayStack, a fintech startup in Mumbai.",
    "We use the MERN stack - MongoDB, Express, React, and Node.js.",
    "My colleague Priya manages the frontend team. She prefers Vue but we use React.",
    "Our main project is called PayFlow - it's a payment processing platform.",
    "PayFlow handles about 10,000 transactions per day. We're scaling to 100K.",
    "I've been working on the API gateway. It uses Express with rate limiting.",
    "Priya's team just launched a new dashboard for PayFlow using React and D3.",
    "What do you know about our tech stack and team?",
  ];

  for (const msg of messages) {
    console.log(`\nYou: ${msg}`);
    const response = await agent.chat(msg);
    console.log(`\nAssistant: ${response}`);
    console.log("─".repeat(70));
  }

  // Show final entity state
  console.log("\n\n=== FINAL ENTITY MEMORY STATE ===\n");
  for (const entity of agent.getEntities()) {
    console.log(`${entity.name} (${entity.type}):`);
    entity.facts.forEach(f => console.log(`  - ${f}`));
    console.log();
  }
}

main().catch(console.error);
```

### Advanced: Vector-Based Long-Term Memory

A full vector memory system with importance scoring, semantic retrieval, and memory
consolidation:

```typescript
// advanced-vector-memory.ts
// Run: npx ts-node advanced-vector-memory.ts
// Requires: npm install openai uuid

import OpenAI from "openai";
import { randomUUID } from "crypto";

// ─── Types ────────────────────────────────────────────────────────────
interface VectorMemory {
  id: string;
  content: string;
  type: "preference" | "fact" | "event" | "procedure" | "insight";
  importance: number;       // 0.0 to 1.0
  embedding: number[];
  createdAt: Date;
  lastAccessed: Date;
  accessCount: number;
  source: string;           // Where this memory came from
  tags: string[];
}

interface ScoredMemory extends VectorMemory {
  relevanceScore: number;
  recencyScore: number;
  importanceScore: number;
  finalScore: number;
}

// ─── In-Memory Vector Store ──────────────────────────────────────────
// (In production, replace with Qdrant, Pinecone, or MongoDB Atlas Vector Search)

class InMemoryVectorStore {
  private memories: VectorMemory[] = [];

  add(memory: VectorMemory): void {
    this.memories.push(memory);
  }

  getAll(): VectorMemory[] {
    return [...this.memories];
  }

  getByUser(userId: string): VectorMemory[] {
    return this.memories.filter(m => m.source.startsWith(userId));
  }

  update(id: string, updates: Partial<VectorMemory>): void {
    const memory = this.memories.find(m => m.id === id);
    if (memory) {
      Object.assign(memory, updates);
    }
  }

  delete(id: string): void {
    this.memories = this.memories.filter(m => m.id !== id);
  }

  search(
    queryEmbedding: number[],
    limit: number,
    filter?: (m: VectorMemory) => boolean
  ): { memory: VectorMemory; similarity: number }[] {
    let candidates = filter
      ? this.memories.filter(filter)
      : this.memories;

    return candidates
      .map(memory => ({
        memory,
        similarity: cosineSimilarity(queryEmbedding, memory.embedding),
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }
}

// ─── Vector Math ─────────────────────────────────────────────────────
function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dotProduct / denominator;
}

// ─── Memory Extractor ────────────────────────────────────────────────
class MemoryExtractor {
  private openai: OpenAI;

  constructor(openai: OpenAI) {
    this.openai = openai;
  }

  async extractMemories(
    userMessage: string,
    assistantMessage: string,
    existingMemories: string[]
  ): Promise<{
    content: string;
    type: VectorMemory["type"];
    importance: number;
    tags: string[];
  }[]> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "system",
        content: `You are a memory extraction system. Analyze the conversation exchange
and extract distinct memories worth storing long-term.

For each memory, provide:
- content: A clear, standalone statement of the fact/preference/event
- type: One of "preference", "fact", "event", "procedure", "insight"
- importance: 0.0 to 1.0 (how important is this to remember?)
  - 0.9-1.0: Critical preferences, safety info, core identity
  - 0.7-0.8: Strong preferences, project details, important decisions
  - 0.4-0.6: Useful context, mentioned technologies, casual preferences
  - 0.1-0.3: Trivial details, temporary states
- tags: Array of relevant category tags

EXISTING MEMORIES (avoid duplicates):
${existingMemories.map(m => `- ${m}`).join("\n") || "(none)"}

Rules:
- Only extract genuinely useful information
- Skip greetings, acknowledgments, and generic statements
- If a new fact contradicts an existing memory, mark it with high importance
- Each memory should be self-contained and understandable in isolation
- Return JSON object with "memories" array. If nothing worth remembering, return {"memories": []}`,
      }, {
        role: "user",
        content: `User: ${userMessage}\nAssistant: ${assistantMessage}`,
      }],
      response_format: { type: "json_object" },
      temperature: 0,
    });

    try {
      const parsed = JSON.parse(response.choices[0].message.content || "{}");
      return parsed.memories || [];
    } catch {
      return [];
    }
  }
}

// ─── Hybrid Retriever ────────────────────────────────────────────────
class HybridRetriever {
  private config = {
    recencyWeight: 0.25,
    importanceWeight: 0.30,
    relevanceWeight: 0.45,
    recencyHalfLifeHours: 168, // 1 week
  };

  score(
    memory: VectorMemory,
    similarity: number
  ): ScoredMemory {
    // Recency score (exponential decay)
    const hoursAgo = (Date.now() - memory.lastAccessed.getTime())
      / (1000 * 60 * 60);
    const recencyScore = Math.exp(
      -0.693 * hoursAgo / this.config.recencyHalfLifeHours
    );

    // Importance score (direct from memory)
    const importanceScore = memory.importance;

    // Relevance score (cosine similarity)
    const relevanceScore = similarity;

    // Combined score
    const finalScore =
      this.config.recencyWeight * recencyScore +
      this.config.importanceWeight * importanceScore +
      this.config.relevanceWeight * relevanceScore;

    return {
      ...memory,
      recencyScore,
      importanceScore,
      relevanceScore,
      finalScore,
    };
  }
}

// ─── Memory Consolidator ────────────────────────────────────────────
class MemoryConsolidator {
  private openai: OpenAI;

  constructor(openai: OpenAI) {
    this.openai = openai;
  }

  async consolidate(
    memories: VectorMemory[],
    embedder: (text: string) => Promise<number[]>
  ): Promise<{
    merged: VectorMemory[];
    deleted: string[];
  }> {
    // Find clusters of similar memories
    const clusters = this.clusterMemories(memories, 0.88);
    const merged: VectorMemory[] = [];
    const deleted: string[] = [];

    for (const cluster of clusters) {
      if (cluster.length === 1) {
        merged.push(cluster[0]);
        continue;
      }

      console.log(
        `[Consolidation] Merging ${cluster.length} similar memories:`
      );
      cluster.forEach(m => console.log(`  - "${m.content}"`));

      // Use LLM to merge
      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{
          role: "system",
          content: "Merge these related memories into a single, comprehensive " +
                   "statement. Keep the most recent and most important information. " +
                   "Resolve any contradictions by keeping the newer fact. " +
                   "Return only the merged memory text, nothing else.",
        }, {
          role: "user",
          content: cluster.map((m, i) =>
            `Memory ${i + 1} (${m.createdAt.toISOString()}, ` +
            `importance: ${m.importance}): ${m.content}`
          ).join("\n"),
        }],
        temperature: 0,
        max_tokens: 200,
      });

      const mergedContent = response.choices[0].message.content || cluster[0].content;
      const mergedEmbedding = await embedder(mergedContent);

      merged.push({
        id: randomUUID(),
        content: mergedContent,
        type: cluster[0].type,
        importance: Math.max(...cluster.map(m => m.importance)),
        embedding: mergedEmbedding,
        createdAt: new Date(),
        lastAccessed: new Date(),
        accessCount: cluster.reduce((sum, m) => sum + m.accessCount, 0),
        source: cluster[0].source,
        tags: [...new Set(cluster.flatMap(m => m.tags))],
      });

      // Mark old memories for deletion
      deleted.push(...cluster.map(m => m.id));

      console.log(`  -> Merged into: "${mergedContent}"`);
    }

    return { merged, deleted };
  }

  private clusterMemories(
    memories: VectorMemory[],
    threshold: number
  ): VectorMemory[][] {
    const clusters: VectorMemory[][] = [];
    const assigned = new Set<string>();

    for (const memory of memories) {
      if (assigned.has(memory.id)) continue;

      const cluster = [memory];
      assigned.add(memory.id);

      for (const other of memories) {
        if (assigned.has(other.id)) continue;

        const similarity = cosineSimilarity(memory.embedding, other.embedding);
        if (similarity >= threshold) {
          cluster.push(other);
          assigned.add(other.id);
        }
      }

      clusters.push(cluster);
    }

    return clusters;
  }
}

// ─── Vector Memory System ────────────────────────────────────────────
class VectorMemorySystem {
  private openai: OpenAI;
  private store: InMemoryVectorStore;
  private extractor: MemoryExtractor;
  private retriever: HybridRetriever;
  private consolidator: MemoryConsolidator;

  constructor(apiKey: string) {
    this.openai = new OpenAI({ apiKey });
    this.store = new InMemoryVectorStore();
    this.extractor = new MemoryExtractor(this.openai);
    this.retriever = new HybridRetriever();
    this.consolidator = new MemoryConsolidator(this.openai);
  }

  private async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });
    return response.data[0].embedding;
  }

  async addConversation(
    userId: string,
    userMessage: string,
    assistantMessage: string
  ): Promise<void> {
    // Get existing memories for deduplication
    const existing = this.store.getAll().map(m => m.content);

    // Extract new memories
    const newMemories = await this.extractor.extractMemories(
      userMessage,
      assistantMessage,
      existing
    );

    // Embed and store each new memory
    for (const mem of newMemories) {
      const embedding = await this.embed(mem.content);

      this.store.add({
        id: randomUUID(),
        content: mem.content,
        type: mem.type,
        importance: mem.importance,
        embedding,
        createdAt: new Date(),
        lastAccessed: new Date(),
        accessCount: 0,
        source: `${userId}:conversation`,
        tags: mem.tags,
      });

      console.log(
        `[Memory Stored] (${mem.type}, importance: ${mem.importance}) "${mem.content}"`
      );
    }
  }

  async retrieve(
    query: string,
    limit: number = 5
  ): Promise<ScoredMemory[]> {
    const queryEmbedding = await this.embed(query);

    // Vector search
    const candidates = this.store.search(queryEmbedding, limit * 2);

    // Apply hybrid scoring
    const scored = candidates.map(({ memory, similarity }) =>
      this.retriever.score(memory, similarity)
    );

    // Sort by final score and take top results
    scored.sort((a, b) => b.finalScore - a.finalScore);
    const results = scored.slice(0, limit);

    // Update access metadata
    for (const result of results) {
      this.store.update(result.id, {
        lastAccessed: new Date(),
        accessCount: result.accessCount + 1,
      });
    }

    return results;
  }

  async consolidate(): Promise<void> {
    console.log("\n[Consolidation] Starting memory consolidation...");
    const allMemories = this.store.getAll();

    const { merged, deleted } = await this.consolidator.consolidate(
      allMemories,
      (text) => this.embed(text)
    );

    // Delete old memories
    for (const id of deleted) {
      this.store.delete(id);
    }

    // Add merged memories
    for (const memory of merged) {
      if (!deleted.includes(memory.id)) continue; // Only add newly created merges
      this.store.add(memory);
    }

    console.log(
      `[Consolidation] Complete. ${deleted.length} memories merged into ` +
      `${merged.length - (allMemories.length - deleted.length)} consolidated memories.`
    );
  }

  getStats(): { totalMemories: number; byType: Record<string, number> } {
    const all = this.store.getAll();
    const byType: Record<string, number> = {};

    for (const m of all) {
      byType[m.type] = (byType[m.type] || 0) + 1;
    }

    return { totalMemories: all.length, byType };
  }
}

// ─── Agent with Vector Memory ────────────────────────────────────────
class VectorMemoryAgent {
  private openai: OpenAI;
  private memory: VectorMemorySystem;
  private conversationBuffer: { role: string; content: string }[] = [];

  constructor(apiKey: string) {
    this.openai = new OpenAI({ apiKey });
    this.memory = new VectorMemorySystem(apiKey);
  }

  async chat(userMessage: string): Promise<string> {
    // Retrieve relevant memories
    const memories = await this.memory.retrieve(userMessage, 5);

    // Build prompt with memories
    const memoryContext = memories.length > 0
      ? "\n## Your Memories About This User\n" +
        memories.map(m =>
          `- [${m.type}, score: ${m.finalScore.toFixed(2)}] ${m.content}`
        ).join("\n")
      : "";

    const messages: any[] = [
      {
        role: "system",
        content: `You are a helpful assistant with long-term memory. Use your memories
to personalize responses. If you remember relevant context, use it naturally --
do not list memories back to the user unless asked.${memoryContext}`,
      },
      ...this.conversationBuffer.slice(-10), // Last 10 messages
      { role: "user", content: userMessage },
    ];

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7,
      max_tokens: 800,
    });

    const assistantMessage = response.choices[0].message.content || "";

    // Update conversation buffer
    this.conversationBuffer.push(
      { role: "user", content: userMessage },
      { role: "assistant", content: assistantMessage }
    );

    // Store memories from this exchange (async, non-blocking)
    this.memory.addConversation("user1", userMessage, assistantMessage)
      .catch(err => console.error("[Memory Error]", err.message));

    return assistantMessage;
  }

  async consolidateMemories(): Promise<void> {
    await this.memory.consolidate();
  }

  getMemoryStats() {
    return this.memory.getStats();
  }
}

// ─── Demo ────────────────────────────────────────────────────────────
async function main() {
  const agent = new VectorMemoryAgent(process.env.OPENAI_API_KEY || "");

  const conversation = [
    "Hi, I'm Nikhil. I'm a senior developer working on a fintech platform.",
    "We use Node.js with TypeScript and MongoDB. Our API handles payment processing.",
    "I prefer functional programming patterns. Avoid classes when possible.",
    "Our biggest challenge right now is scaling WebSocket connections for real-time updates.",
    "What approach would you recommend for our WebSocket scaling problem?",
    // Simulate a new session
    "Hey, I'm back. What do you remember about my project?",
    "Can you suggest a database indexing strategy for our payment records?",
  ];

  for (const msg of conversation) {
    console.log(`\n${"═".repeat(70)}`);
    console.log(`You: ${msg}`);
    const response = await agent.chat(msg);
    console.log(`\nAssistant: ${response}`);

    // Small delay to let memory extraction complete
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Show memory stats
  console.log(`\n${"═".repeat(70)}`);
  console.log("Memory Stats:", agent.getMemoryStats());

  // Consolidate memories
  await agent.consolidateMemories();
  console.log("After consolidation:", agent.getMemoryStats());
}

main().catch(console.error);
```

### Production: Full Memory System

A production-grade memory system combining Redis (short-term), MongoDB (long-term),
and Qdrant (semantic) with a unified memory manager:

```typescript
// production-memory-system.ts
// A complete production memory architecture.
// Requires: npm install openai ioredis mongodb @qdrant/js-client-rest uuid

import OpenAI from "openai";
import Redis from "ioredis";
import { MongoClient, Collection, Db } from "mongodb";
import { QdrantClient } from "@qdrant/js-client-rest";
import { randomUUID } from "crypto";

// ─── Configuration ───────────────────────────────────────────────────
interface MemorySystemConfig {
  openaiApiKey: string;
  redisUrl: string;
  mongoUrl: string;
  mongoDbName: string;
  qdrantUrl: string;
  qdrantCollection: string;

  // Tuning
  shortTermTTL: number;          // seconds, default 3600 (1 hour)
  maxRecentMessages: number;     // default 20
  maxMemoryTokens: number;       // tokens for memory context, default 1000
  consolidationInterval: number; // hours between consolidation, default 24
  decayHalfLifeDays: number;     // memory decay half-life, default 30
  importanceThreshold: number;   // min importance to keep, default 0.15
}

const DEFAULT_CONFIG: Partial<MemorySystemConfig> = {
  shortTermTTL: 3600,
  maxRecentMessages: 20,
  maxMemoryTokens: 1000,
  consolidationInterval: 24,
  decayHalfLifeDays: 30,
  importanceThreshold: 0.15,
};

// ─── Types ────────────────────────────────────────────────────────────
interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  timestamp?: number;
}

interface StoredMemory {
  id: string;
  userId: string;
  content: string;
  type: "preference" | "fact" | "event" | "procedure" | "insight";
  importance: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  lastAccessed: Date;
  accessCount: number;
  source: string;
  supersedes?: string[];  // IDs of memories this one replaces
}

interface MemoryContext {
  summary: string;
  recentMessages: Message[];
  relevantMemories: {
    content: string;
    type: string;
    score: number;
  }[];
  entities: Record<string, string[]>;
}

// ─── Short-Term Memory (Redis) ───────────────────────────────────────
class ShortTermStore {
  private redis: Redis;
  private ttl: number;

  constructor(redisUrl: string, ttl: number) {
    this.redis = new Redis(redisUrl);
    this.ttl = ttl;
  }

  async addMessage(sessionId: string, message: Message): Promise<void> {
    const key = `stm:${sessionId}:messages`;
    const payload = JSON.stringify({
      ...message,
      timestamp: Date.now(),
    });

    await this.redis.multi()
      .rpush(key, payload)
      .expire(key, this.ttl)
      .exec();
  }

  async getMessages(sessionId: string, limit?: number): Promise<Message[]> {
    const key = `stm:${sessionId}:messages`;
    const raw = limit
      ? await this.redis.lrange(key, -limit, -1)
      : await this.redis.lrange(key, 0, -1);

    await this.redis.expire(key, this.ttl); // Refresh TTL

    return raw.map(r => JSON.parse(r));
  }

  async getSummary(sessionId: string): Promise<string | null> {
    return this.redis.get(`stm:${sessionId}:summary`);
  }

  async setSummary(sessionId: string, summary: string): Promise<void> {
    await this.redis.setex(`stm:${sessionId}:summary`, this.ttl, summary);
  }

  async clear(sessionId: string): Promise<void> {
    await this.redis.del(
      `stm:${sessionId}:messages`,
      `stm:${sessionId}:summary`
    );
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}

// ─── Long-Term Memory (MongoDB) ──────────────────────────────────────
class LongTermStore {
  private collection: Collection<StoredMemory>;

  constructor(db: Db) {
    this.collection = db.collection<StoredMemory>("memories");
  }

  async initialize(): Promise<void> {
    await this.collection.createIndex({ userId: 1, type: 1 });
    await this.collection.createIndex({ userId: 1, importance: -1 });
    await this.collection.createIndex({ userId: 1, lastAccessed: -1 });
    await this.collection.createIndex({ tags: 1 });
    await this.collection.createIndex({ userId: 1, "content": "text" });
  }

  async store(memory: StoredMemory): Promise<string> {
    await this.collection.insertOne(memory);
    return memory.id;
  }

  async find(
    userId: string,
    options: {
      type?: string;
      minImportance?: number;
      limit?: number;
      tags?: string[];
    } = {}
  ): Promise<StoredMemory[]> {
    const query: any = { userId };

    if (options.type) query.type = options.type;
    if (options.minImportance) {
      query.importance = { $gte: options.minImportance };
    }
    if (options.tags?.length) {
      query.tags = { $in: options.tags };
    }

    return this.collection
      .find(query)
      .sort({ importance: -1 })
      .limit(options.limit || 50)
      .toArray();
  }

  async updateAccess(ids: string[]): Promise<void> {
    await this.collection.updateMany(
      { id: { $in: ids } },
      {
        $set: { lastAccessed: new Date() },
        $inc: { accessCount: 1 },
      }
    );
  }

  async update(id: string, updates: Partial<StoredMemory>): Promise<void> {
    await this.collection.updateOne(
      { id },
      { $set: { ...updates, updatedAt: new Date() } }
    );
  }

  async deleteMany(ids: string[]): Promise<void> {
    await this.collection.deleteMany({ id: { $in: ids } });
  }

  async deleteAllForUser(userId: string): Promise<number> {
    const result = await this.collection.deleteMany({ userId });
    return result.deletedCount;
  }

  async getAll(userId: string): Promise<StoredMemory[]> {
    return this.collection.find({ userId }).toArray();
  }

  async decayImportance(
    userId: string,
    halfLifeDays: number,
    threshold: number
  ): Promise<{ decayed: number; deleted: number }> {
    const memories = await this.getAll(userId);
    let decayed = 0;
    let deleted = 0;

    for (const memory of memories) {
      const daysSinceAccess = (Date.now() - memory.lastAccessed.getTime())
        / (1000 * 60 * 60 * 24);

      // Preferences decay slower
      const effectiveHalfLife = memory.type === "preference"
        ? halfLifeDays * 3
        : halfLifeDays;

      const decayFactor = Math.exp(-0.693 * daysSinceAccess / effectiveHalfLife);
      const newImportance = memory.importance * decayFactor;

      if (newImportance < threshold) {
        await this.collection.deleteOne({ id: memory.id });
        deleted++;
      } else if (newImportance < memory.importance - 0.01) {
        await this.update(memory.id, { importance: newImportance });
        decayed++;
      }
    }

    return { decayed, deleted };
  }
}

// ─── Semantic Memory (Qdrant) ────────────────────────────────────────
class SemanticStore {
  private qdrant: QdrantClient;
  private openai: OpenAI;
  private collection: string;

  constructor(qdrantUrl: string, openai: OpenAI, collection: string) {
    this.qdrant = new QdrantClient({ url: qdrantUrl });
    this.openai = openai;
    this.collection = collection;
  }

  async initialize(): Promise<void> {
    const collections = await this.qdrant.getCollections();
    const exists = collections.collections.some(
      c => c.name === this.collection
    );

    if (!exists) {
      await this.qdrant.createCollection(this.collection, {
        vectors: { size: 1536, distance: "Cosine" },
      });

      await this.qdrant.createPayloadIndex(this.collection, {
        field_name: "userId",
        field_schema: "keyword",
      });

      await this.qdrant.createPayloadIndex(this.collection, {
        field_name: "type",
        field_schema: "keyword",
      });
    }
  }

  async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });
    return response.data[0].embedding;
  }

  async upsert(
    id: string,
    content: string,
    userId: string,
    metadata: Record<string, any>
  ): Promise<void> {
    const embedding = await this.embed(content);

    await this.qdrant.upsert(this.collection, {
      points: [{
        id,
        vector: embedding,
        payload: { userId, content, ...metadata },
      }],
    });
  }

  async search(
    userId: string,
    query: string,
    limit: number = 10
  ): Promise<{ id: string; content: string; score: number; metadata: any }[]> {
    const queryEmbedding = await this.embed(query);

    const results = await this.qdrant.search(this.collection, {
      vector: queryEmbedding,
      limit,
      filter: {
        must: [{ key: "userId", match: { value: userId } }],
      },
      with_payload: true,
    });

    return results.map(r => ({
      id: r.id as string,
      content: (r.payload as any).content,
      score: r.score,
      metadata: r.payload,
    }));
  }

  async delete(ids: string[]): Promise<void> {
    await this.qdrant.delete(this.collection, {
      points: ids,
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.qdrant.delete(this.collection, {
      filter: {
        must: [{ key: "userId", match: { value: userId } }],
      },
    });
  }
}

// ─── Memory Manager (Orchestrator) ───────────────────────────────────
class MemoryManager {
  private openai: OpenAI;
  private shortTerm: ShortTermStore;
  private longTerm: LongTermStore;
  private semantic: SemanticStore;
  private config: MemorySystemConfig;

  constructor(config: MemorySystemConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config } as MemorySystemConfig;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });

    this.shortTerm = new ShortTermStore(config.redisUrl, this.config.shortTermTTL);
    // longTerm and semantic are initialized in initialize()
    this.longTerm = null as any;
    this.semantic = null as any;
  }

  async initialize(): Promise<void> {
    // Connect to MongoDB
    const mongoClient = new MongoClient(this.config.mongoUrl);
    await mongoClient.connect();
    const db = mongoClient.db(this.config.mongoDbName);

    this.longTerm = new LongTermStore(db);
    await this.longTerm.initialize();

    // Connect to Qdrant
    this.semantic = new SemanticStore(
      this.config.qdrantUrl,
      this.openai,
      this.config.qdrantCollection
    );
    await this.semantic.initialize();

    console.log("[MemoryManager] Initialized: Redis + MongoDB + Qdrant");
  }

  // ── Process a conversation turn ──────────────────────────────────
  async processTurn(
    userId: string,
    sessionId: string,
    userMessage: string,
    assistantMessage: string
  ): Promise<void> {
    // 1. Store in short-term (Redis)
    await this.shortTerm.addMessage(sessionId, {
      role: "user",
      content: userMessage,
    });
    await this.shortTerm.addMessage(sessionId, {
      role: "assistant",
      content: assistantMessage,
    });

    // 2. Extract memories for long-term storage
    const existingMemories = await this.longTerm.find(userId, { limit: 20 });
    const existingContents = existingMemories.map(m => m.content);

    const extracted = await this.extractMemories(
      userMessage,
      assistantMessage,
      existingContents
    );

    // 3. Store extracted memories in both MongoDB and Qdrant
    for (const mem of extracted) {
      const id = randomUUID();
      const now = new Date();

      // Check for contradictions with existing memories
      const similar = await this.semantic.search(userId, mem.content, 3);
      const contradictions = similar.filter(s => s.score > 0.85);

      if (contradictions.length > 0) {
        // Update existing memory instead of creating new one
        const existing = contradictions[0];
        console.log(
          `[Memory] Updating existing memory: "${existing.content}" -> "${mem.content}"`
        );

        await this.longTerm.update(existing.id, {
          content: mem.content,
          importance: Math.max(mem.importance, 0.7), // Boost importance for updates
          updatedAt: now,
        });

        await this.semantic.upsert(existing.id, mem.content, userId, {
          type: mem.type,
          importance: mem.importance,
          tags: mem.tags,
        });
      } else {
        // Store as new memory
        const storedMemory: StoredMemory = {
          id,
          userId,
          content: mem.content,
          type: mem.type,
          importance: mem.importance,
          tags: mem.tags,
          createdAt: now,
          updatedAt: now,
          lastAccessed: now,
          accessCount: 0,
          source: `session:${sessionId}`,
        };

        await this.longTerm.store(storedMemory);
        await this.semantic.upsert(id, mem.content, userId, {
          type: mem.type,
          importance: mem.importance,
          tags: mem.tags,
        });

        console.log(
          `[Memory] Stored: (${mem.type}, ${mem.importance}) "${mem.content}"`
        );
      }
    }

    // 4. Update summary if conversation is getting long
    const messageCount = (await this.shortTerm.getMessages(sessionId)).length;
    if (messageCount > this.config.maxRecentMessages) {
      await this.updateSummary(sessionId);
    }
  }

  // ── Build context for LLM call ──────────────────────────────────
  async buildContext(
    userId: string,
    sessionId: string,
    currentQuery: string
  ): Promise<MemoryContext> {
    // Parallel retrieval from all stores
    const [summary, recentMessages, semanticResults, preferences] =
      await Promise.all([
        this.shortTerm.getSummary(sessionId),
        this.shortTerm.getMessages(sessionId, this.config.maxRecentMessages),
        this.semantic.search(userId, currentQuery, 10),
        this.longTerm.find(userId, { type: "preference", limit: 10 }),
      ]);

    // Score and rank semantic results
    const scoredMemories = semanticResults.map(result => ({
      content: result.content,
      type: (result.metadata as any).type || "fact",
      score: result.score,
    }));

    // Always include high-importance preferences
    const prefMemories = preferences
      .filter(p => p.importance >= 0.7)
      .map(p => ({
        content: p.content,
        type: p.type,
        score: p.importance,
      }));

    // Combine and deduplicate
    const allMemories = [...scoredMemories, ...prefMemories];
    const seen = new Set<string>();
    const uniqueMemories = allMemories.filter(m => {
      if (seen.has(m.content)) return false;
      seen.add(m.content);
      return true;
    });

    // Update access timestamps
    const accessedIds = semanticResults.map(r => r.id);
    if (accessedIds.length > 0) {
      await this.longTerm.updateAccess(accessedIds);
    }

    return {
      summary: summary || "",
      recentMessages,
      relevantMemories: uniqueMemories.slice(0, 10),
      entities: {}, // Could be populated from entity extraction
    };
  }

  // ── Memory extraction ───────────────────────────────────────────
  private async extractMemories(
    userMessage: string,
    assistantMessage: string,
    existingMemories: string[]
  ): Promise<{
    content: string;
    type: StoredMemory["type"];
    importance: number;
    tags: string[];
  }[]> {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "system",
        content: `Extract memorable facts from this conversation exchange.

Return JSON: {"memories": [{"content": "...", "type": "preference|fact|event|procedure|insight", "importance": 0.0-1.0, "tags": [...]}]}

Existing memories (avoid duplicates, flag contradictions):
${existingMemories.slice(0, 15).map(m => `- ${m}`).join("\n") || "(none)"}

Rules:
- Only extract genuinely useful, reusable information
- Each memory must be self-contained
- Skip greetings, thanks, and generic responses
- importance: 0.9+ for core identity/preferences, 0.7-0.8 for project facts, 0.4-0.6 for context, 0.1-0.3 for minor details
- Return {"memories": []} if nothing is worth storing`,
      }, {
        role: "user",
        content: `User: ${userMessage}\nAssistant: ${assistantMessage}`,
      }],
      response_format: { type: "json_object" },
      temperature: 0,
    });

    try {
      const parsed = JSON.parse(response.choices[0].message.content || "{}");
      return parsed.memories || [];
    } catch {
      return [];
    }
  }

  // ── Summary management ──────────────────────────────────────────
  private async updateSummary(sessionId: string): Promise<void> {
    const messages = await this.shortTerm.getMessages(sessionId);
    const currentSummary = await this.shortTerm.getSummary(sessionId);

    // Summarize the older messages
    const toSummarize = messages.slice(
      0,
      messages.length - this.config.maxRecentMessages
    );

    if (toSummarize.length === 0) return;

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "system",
        content: "Update the conversation summary with new messages. Be concise.",
      }, {
        role: "user",
        content: `Current summary: ${currentSummary || "(none)"}\n\n` +
                 `New messages:\n${toSummarize.map(
                   m => `${m.role}: ${m.content}`
                 ).join("\n")}`,
      }],
      temperature: 0,
      max_tokens: 300,
    });

    const newSummary = response.choices[0].message.content || "";
    await this.shortTerm.setSummary(sessionId, newSummary);

    console.log(`[Memory] Summary updated for session ${sessionId}`);
  }

  // ── Maintenance ─────────────────────────────────────────────────
  async runMaintenance(userId: string): Promise<{
    decayed: number;
    deleted: number;
  }> {
    return this.longTerm.decayImportance(
      userId,
      this.config.decayHalfLifeDays,
      this.config.importanceThreshold
    );
  }

  // ── Privacy / GDPR ─────────────────────────────────────────────
  async deleteAllUserData(userId: string): Promise<{
    mongoDeleted: number;
  }> {
    const mongoDeleted = await this.longTerm.deleteAllForUser(userId);
    await this.semantic.deleteByUser(userId);

    console.log(
      `[Privacy] Deleted all data for user ${userId}: ` +
      `${mongoDeleted} MongoDB docs + Qdrant vectors`
    );

    return { mongoDeleted };
  }

  async exportUserData(userId: string): Promise<{
    memories: StoredMemory[];
    exportDate: Date;
  }> {
    const memories = await this.longTerm.getAll(userId);
    return {
      memories,
      exportDate: new Date(),
    };
  }
}

// ─── Production Agent ────────────────────────────────────────────────
class ProductionMemoryAgent {
  private openai: OpenAI;
  private memoryManager: MemoryManager;
  private userId: string;
  private sessionId: string;

  constructor(config: MemorySystemConfig, userId: string) {
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
    this.memoryManager = new MemoryManager(config);
    this.userId = userId;
    this.sessionId = randomUUID();
  }

  async initialize(): Promise<void> {
    await this.memoryManager.initialize();
  }

  async chat(userMessage: string): Promise<string> {
    // Build context from all memory tiers
    const context = await this.memoryManager.buildContext(
      this.userId,
      this.sessionId,
      userMessage
    );

    // Assemble prompt
    const messages: any[] = [];

    // System prompt with memory
    let systemContent = "You are a helpful assistant with persistent memory. " +
      "Use your memories to personalize responses naturally.";

    if (context.summary) {
      systemContent += `\n\n## Conversation Summary\n${context.summary}`;
    }

    if (context.relevantMemories.length > 0) {
      systemContent += "\n\n## Your Memories About This User\n" +
        context.relevantMemories
          .map(m => `- [${m.type}] ${m.content}`)
          .join("\n");
    }

    messages.push({ role: "system", content: systemContent });

    // Recent conversation
    messages.push(...context.recentMessages);

    // Current message
    messages.push({ role: "user", content: userMessage });

    // Call LLM
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7,
      max_tokens: 1000,
    });

    const assistantMessage = response.choices[0].message.content || "";

    // Process turn (store memories async)
    this.memoryManager.processTurn(
      this.userId,
      this.sessionId,
      userMessage,
      assistantMessage
    ).catch(err => console.error("[Memory Error]", err.message));

    return assistantMessage;
  }
}

// ─── Usage Example ──────────────────────────────────────────────────
async function main() {
  const config: MemorySystemConfig = {
    openaiApiKey: process.env.OPENAI_API_KEY || "",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
    mongoUrl: process.env.MONGO_URL || "mongodb://localhost:27017",
    mongoDbName: "agent_memory",
    qdrantUrl: process.env.QDRANT_URL || "http://localhost:6333",
    qdrantCollection: "memories",
    shortTermTTL: 3600,
    maxRecentMessages: 20,
    maxMemoryTokens: 1000,
    consolidationInterval: 24,
    decayHalfLifeDays: 30,
    importanceThreshold: 0.15,
  };

  const agent = new ProductionMemoryAgent(config, "user_nikhil");
  await agent.initialize();

  // Simulate conversation
  const messages = [
    "Hi, I'm Nikhil. I build fintech applications with the MERN stack.",
    "I strongly prefer TypeScript and functional patterns. No classes please.",
    "Our main app is PayFlow - a payment gateway handling 50K daily transactions.",
    "What architecture would you suggest for adding real-time notifications to PayFlow?",
  ];

  for (const msg of messages) {
    console.log(`\nYou: ${msg}`);
    const response = await agent.chat(msg);
    console.log(`Assistant: ${response}`);
  }
}

// Export for use as a module
export {
  MemoryManager,
  ProductionMemoryAgent,
  MemorySystemConfig,
  ShortTermStore,
  LongTermStore,
  SemanticStore,
};

main().catch(console.error);
```

---

## 12. Projects

### Mini Project: Chatbot with Conversation Memory

**Goal:** Build a chatbot that remembers conversation context and handles long conversations
gracefully.

**Requirements:**
1. Implement conversation buffer with sliding window
2. Token-aware truncation that keeps the system prompt and most recent messages
3. When truncation occurs, display what was dropped
4. Add a `/stats` command showing memory usage (message count, token count, budget used)
5. Add a `/history` command showing the current conversation buffer
6. Add a `/clear` command to reset the conversation

**Tech stack:** Node.js, TypeScript, OpenAI API, readline for CLI interface

**Stretch goals:**
- Add summarization when messages are dropped (instead of just deleting)
- Implement importance-based retention (keep messages with questions/decisions longer)
- Add export/import of conversation history as JSON

**Evaluation criteria:**
- Does the chatbot maintain coherent conversation past the window limit?
- Does it handle edge cases (very long messages, empty messages)?
- Is the token counting accurate?

---

### Medium Project: Personal Assistant with Learning Memory

**Goal:** Build a personal assistant that remembers user preferences and learns over time.

**Requirements:**
1. Short-term memory for current conversation (buffer + summarization)
2. Long-term memory for user preferences and facts (stored in a JSON file or SQLite)
3. Entity tracking (people, projects, technologies mentioned)
4. Memory recall: agent uses stored memories to personalize responses
5. Memory management commands:
   - `/memories` -- show all stored memories
   - `/forget <id>` -- delete a specific memory
   - `/forget-all` -- clear all memories
6. The agent should get noticeably better at understanding the user over multiple sessions

**Tech stack:** Node.js, TypeScript, OpenAI API, fs/SQLite for persistence

**Architecture:**
```
┌─────────────────────────────────────────────────────┐
│  CLI Interface                                       │
│    │                                                 │
│    v                                                 │
│  Agent Loop                                          │
│    ├── Short-term: ConversationBuffer (in-memory)    │
│    ├── Long-term: MemoryStore (JSON file)            │
│    ├── Entity: EntityTracker (extracted each turn)   │
│    └── Context Builder (assembles prompt)            │
└─────────────────────────────────────────────────────┘
```

**Test scenarios:**
1. Tell the agent your name and preferences in Session 1. Verify it remembers in Session 2.
2. Tell the agent conflicting information ("I use React" then later "I switched to Vue").
   Verify it updates the memory.
3. Discuss a project with many entities. Verify the entity tracker captures them.
4. Have a 50+ message conversation. Verify summarization works.

**Evaluation criteria:**
- Does the agent genuinely personalize responses based on memories?
- Does it handle contradictions (updating old memories)?
- Is the memory extraction accurate (not storing trivial information)?
- Does it work across sessions (restart the program, memories persist)?

---

### Advanced Project: Multi-User Memory System with Privacy Controls

**Goal:** Build a production-grade memory system supporting multiple users with data
isolation, search, analytics, and GDPR-compliant privacy controls.

**Requirements:**

**Core:**
1. Multi-user support with complete data isolation between users
2. Three-tier memory: Redis (short-term), MongoDB (long-term), vector store (semantic)
3. Memory extraction, deduplication, and contradiction resolution
4. Hybrid retrieval with configurable weights (recency, importance, relevance)

**Privacy & Compliance:**
5. GDPR-compliant data export (download all memories as JSON)
6. Right to be forgotten (delete all user data from all stores)
7. Memory retention policies (configurable TTL per memory type)
8. Audit log of all memory operations

**API:**
9. REST API for memory operations:
   - `POST /users/:id/chat` -- chat with memory
   - `GET /users/:id/memories` -- list all memories
   - `DELETE /users/:id/memories/:memoryId` -- delete specific memory
   - `DELETE /users/:id/memories` -- delete all memories
   - `GET /users/:id/export` -- GDPR data export
   - `GET /users/:id/analytics` -- memory usage analytics

**Analytics Dashboard:**
10. Memory count over time per user
11. Memory type distribution (preference vs fact vs event)
12. Retrieval hit rate (how often are memories used)
13. Storage usage per user

**Tech stack:** Node.js, TypeScript, Express, Redis, MongoDB, Qdrant (or ChromaDB), OpenAI

**Docker Compose** for local development:
```yaml
services:
  api:
    build: .
    ports: ["3000:3000"]
    depends_on: [redis, mongo, qdrant]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  mongo:
    image: mongo:7
    ports: ["27017:27017"]

  qdrant:
    image: qdrant/qdrant:latest
    ports: ["6333:6333"]
```

**Evaluation criteria:**
- Is user data truly isolated? (User A cannot access User B's memories)
- Does the GDPR export include ALL stored data?
- Does the delete-all function remove data from ALL stores?
- Does hybrid retrieval return relevant memories?
- Can the system handle 100+ users with 1000+ memories each?
- Is the API properly secured (authentication, rate limiting)?

---

## 13. Interview Questions

### Beginner Level

**Q1: What is the difference between short-term and long-term memory in an AI agent?**

**A:** Short-term memory (STM) holds the current conversation context -- it is the array
of messages you send to the LLM with each API call. It exists for the duration of a single
session and is lost when the session ends. Think of it like React component state
(`useState`).

Long-term memory (LTM) persists across sessions. It stores facts, preferences, and past
interactions in a database. When a user returns days later, the agent can retrieve relevant
memories and continue as if it never forgot. Think of it like data stored in MongoDB.

The key difference: STM is cheap (just an array) but ephemeral. LTM requires extraction,
storage, and retrieval infrastructure but enables personalization and learning.

---

**Q2: Why can you not just send the entire conversation history to the LLM every time?**

**A:** Three reasons: (1) Context window limits -- even 200K tokens cannot hold months of
conversations. (2) Cost -- you pay per input token, so sending 100K tokens for a simple
question is wasteful. (3) "Lost in the middle" -- research shows LLMs perform worse at
recalling information from the middle of very long contexts. The solution is memory
management: keep recent messages, summarize old ones, and retrieve relevant long-term
memories on demand.

---

**Q3: What is a sliding window in conversation memory, and what is its biggest problem?**

**A:** A sliding window keeps only the N most recent messages, dropping older ones as new
messages arrive. Like a fixed-size queue: when it is full, new messages push old ones out.

The biggest problem is losing critical early context. If the user said "My name is Nikhil
and I prefer TypeScript" in message 1, and the window only holds 10 messages, that
information is lost after 10 turns. The agent suddenly "forgets" fundamental facts. Better
approaches include summarizing dropped messages or extracting key facts before dropping.

---

### Intermediate Level

**Q4: Explain the difference between episodic, semantic, and procedural memory with examples.**

**A:** These mirror human memory types:

**Episodic memory** stores specific past interactions as events. Example: "On Tuesday, the
user debugged a CORS error. We tried three approaches: proxy config (failed), CORS
middleware (failed), and nginx reverse proxy (succeeded)." It answers "What happened?"

**Semantic memory** stores facts and knowledge as structured data. Example: "User prefers
TypeScript. User works at a fintech company. Their project uses MongoDB 7.0." It answers
"What do we know?"

**Procedural memory** stores how to do things. Example: "When the user asks to deploy,
the correct sequence is: run tests, build Docker image, push to ECR, update ECS task
definition, verify health check." It answers "How do we do X?"

In practice, episodic memory is an event log, semantic memory is a fact database, and
procedural memory is a learned runbook.

---

**Q5: How does vector-based memory retrieval work? Why is it better than keyword search?**

**A:** Vector retrieval converts text into numerical vectors (embeddings) using a model
like OpenAI's text-embedding-3-small. Similar meanings produce similar vectors. To find
relevant memories, you embed the current query and find stored memories whose vectors are
closest (using cosine similarity).

It beats keyword search because it understands meaning, not just words. Searching "What
language does the user like?" retrieves "Prefers TypeScript over JavaScript" even though
none of the search words appear in the memory. Keyword search would miss this entirely.

The tradeoff: vector search requires an embedding model (cost) and a vector database
(infrastructure), while keyword search uses standard text indices.

---

**Q6: What is memory consolidation and why is it important?**

**A:** Memory consolidation is the periodic process of merging, deduplicating, and cleaning
stored memories. Like defragmenting a hard drive or compacting a MongoDB collection.

Without consolidation, you get: duplicate memories ("prefers TypeScript" stored 15 times),
contradictory memories ("uses React" alongside "switched to Vue"), and unbounded growth.

Consolidation groups similar memories by vector similarity, uses an LLM to merge them into
a single comprehensive memory, resolves contradictions by keeping the most recent
information, and deletes the originals. It keeps the memory store lean, accurate, and
efficient.

---

### Advanced Level

**Q7: Design a hybrid retrieval strategy that balances recency, importance, and relevance.
How would you tune the weights for different use cases?**

**A:** A hybrid retriever computes three scores for each candidate memory:

1. **Recency:** Exponential decay based on time since last access. Half-life is tunable
   (e.g., 72 hours for chat, 30 days for knowledge).
2. **Importance:** Stored score (0-1) set during memory creation based on content type.
3. **Relevance:** Cosine similarity between the query embedding and memory embedding.

Final score = alpha * recency + beta * importance + gamma * relevance.

Tuning depends on the use case:
- **Chat assistant** (alpha=0.4, beta=0.2, gamma=0.4): Heavy recency because recent context
  matters most.
- **Personal assistant** (alpha=0.2, beta=0.4, gamma=0.4): Heavy importance because
  preferences are persistent.
- **Knowledge agent** (alpha=0.1, beta=0.3, gamma=0.6): Heavy relevance because topical
  match is critical.

I would A/B test weights by measuring retrieval precision: what percentage of retrieved
memories did the LLM actually use in its response?

---

**Q8: How would you handle memory contradictions in a production system?**

**A:** Contradictions arise when new information conflicts with existing memories (e.g.,
"I use React" then later "I switched to Vue").

My approach:
1. **Detection:** When storing a new memory, search for semantically similar existing
   memories (cosine similarity > 0.85). Use an LLM to classify whether the new memory
   contradicts, updates, or extends the existing one.
2. **Resolution strategy:**
   - If it updates (same topic, newer info): Replace the old memory. Mark the old one
     as superseded with a reference to the new one.
   - If it contradicts (genuinely conflicting): Store both with a contradiction flag.
     On next retrieval, present the conflict to the user for resolution.
   - If it extends (additional detail): Merge the memories using an LLM.
3. **Confidence tracking:** Each memory has a confidence score. Contradicted memories
   have their confidence reduced. Repeatedly confirmed memories have their confidence
   increased.

---

**Q9: What are the privacy and GDPR implications of agent memory systems?**

**A:** Agent memory creates a persistent profile of user behavior and preferences, which
triggers several GDPR obligations:

1. **Right to access** (Article 15): Users must be able to view all stored memories.
   Implement a memory export endpoint that returns all data from all stores (Redis,
   MongoDB, vector DB).
2. **Right to erasure** (Article 17): Users must be able to delete all their data.
   This means deleting from every store -- and verifying deletion, especially in vector
   databases that may retain data in indexes.
3. **Data minimization** (Article 5): Only store what is necessary. Memory extraction
   should be conservative, and memories should have TTLs.
4. **Purpose limitation:** Memories collected for personalization must not be used for
   other purposes (like training models) without separate consent.
5. **Cross-border transfers:** If using cloud vector databases, ensure data stays in
   compliant regions.

Implementation: Build a `PrivacyController` that provides `exportAll(userId)`,
`deleteAll(userId)`, and `anonymize(userId)` operations that cascade across all stores.
Log all operations for audit compliance.

---

### Staff Level

**Q10: Design a memory system for a multi-agent architecture where agents need to share
knowledge but maintain boundaries.**

**A:** This requires a federated memory architecture:

**Shared knowledge layer:** A central semantic memory store where agents can publish and
subscribe to knowledge. Each memory has an access control list (ACL) defining which agents
can read it. Use a vector database with metadata filtering for ACL enforcement.

**Private memory per agent:** Each agent maintains its own memory store for internal
state, learned procedures, and user-specific context. These are never shared.

**Knowledge exchange protocol:**
1. When an agent learns something potentially useful to others, it publishes to the
   shared layer with topic tags and ACLs.
2. Before acting, an agent queries both its private memory and the shared layer.
3. Conflicting information across agents is resolved by a confidence-weighted merge
   with source attribution.

**Isolation guarantees:**
- User data never enters the shared layer without explicit anonymization.
- Agent A's procedural memory (how it solves problems) is never shared with Agent B.
- The shared layer only contains domain facts, not user facts.

**Implementation:** Redis Streams for real-time knowledge events. MongoDB with row-level
security for private stores. Qdrant with payload-filtered search for the shared semantic
layer.

---

**Q11: How would you evaluate the quality of a memory system? What metrics would you track?**

**A:**

**Retrieval quality metrics:**
- **Precision@K:** Of the K retrieved memories, how many were actually relevant?
  Measured by checking if the LLM's response references the retrieved memories.
- **Recall:** Of all memories that should have been retrieved, how many were?
  Harder to measure -- requires human annotation of "ideal" retrieval sets.
- **Mean Reciprocal Rank (MRR):** How high does the most relevant memory rank?

**Memory quality metrics:**
- **Extraction accuracy:** Sample conversations, manually annotate what should be
  remembered, compare to what was actually extracted.
- **Contradiction rate:** How often does the memory store contain contradictory facts?
- **Staleness rate:** What percentage of memories are outdated?
- **Deduplication effectiveness:** How many duplicate memories exist?

**System metrics:**
- **Retrieval latency P50/P95/P99:** How fast is memory retrieval?
- **Storage growth rate:** How fast is the memory store growing per user?
- **Cost per memory operation:** Embedding calls, LLM calls for extraction, storage.

**User-facing metrics:**
- **Personalization score:** Do users rate responses as more personalized over time?
- **Repetition rate:** How often does the agent ask for information it should already
  know?
- **Correction rate:** How often does the user correct a memory-based assumption?

---

**Q12: Compare and contrast the memory approaches of ChatGPT, Claude, and Mem0. What are
the tradeoffs?**

**A:**

**ChatGPT Memory:** Extracts flat text facts ("Prefers Python for data science") using GPT
to analyze conversations. Users can view, edit, and delete individual memories. Simple
key-value approach -- no vector search, no relationship modeling.
- *Pros:* Transparent, user-controllable, simple.
- *Cons:* No semantic search, no relationship tracking, limited to ~100 memories.

**Claude:** Uses the large context window (200K tokens) as implicit memory within a session.
Does not have persistent memory across sessions in the same way ChatGPT does (as of early
2025). Relies on system prompts and project knowledge for cross-session context.
- *Pros:* No extraction errors (raw context is preserved), no retrieval failures.
- *Cons:* Context window is still finite, no cross-session persistence without external
  systems.

**Mem0:** Open-source memory layer that provides vector-based storage with importance
scoring. Supports multiple LLM backends. Uses embeddings for semantic retrieval with
graph-based entity tracking.
- *Pros:* Full-featured, open source, pluggable backends, graph relationships.
- *Cons:* Additional infrastructure, extraction quality depends on the LLM used, no
  built-in privacy controls.

The fundamental tradeoff is simplicity versus capability. ChatGPT's approach is simple but
limited. Mem0's approach is powerful but complex. The right choice depends on your use case:
simple personalization favors ChatGPT's model, complex knowledge management favors Mem0's.

---

## 14. Common Mistakes

### Mistake 1: Storing Everything

**The mistake:** Storing every message as a memory. "Hello!" gets the same treatment as
"I am allergic to penicillin."

**Why it happens:** It feels safer to store everything -- you never lose information.

**The problem:** The memory store fills with noise, making retrieval worse. Important
memories get buried under thousands of trivial ones. Storage costs grow linearly with
conversation volume. Retrieval latency increases.

**The fix:** Implement a memory extraction pipeline that evaluates what is worth storing.
Use an LLM to classify each potential memory's importance (0-1) and set a threshold
(e.g., only store memories above 0.4). Different types have different thresholds:
preferences are always worth storing, greetings never are.

---

### Mistake 2: Never Updating or Deleting Memories

**The mistake:** Treating memory as append-only. Old, contradicted memories persist
forever alongside new ones.

**Why it happens:** Update logic is harder than insert logic. Detecting contradictions
requires semantic comparison.

**The problem:** "User prefers React" and "User switched to Vue" both exist. The agent
gets confused and might suggest React patterns for a Vue project. The more history, the
more contradictions.

**The fix:** Before storing a new memory, search for semantically similar existing
memories (cosine similarity > 0.85). If found, use an LLM to determine if the new memory
contradicts, updates, or extends the existing one. Update accordingly. Run periodic
consolidation to catch missed contradictions.

---

### Mistake 3: Ignoring Token Costs of Memory

**The mistake:** Injecting 50 memories into every prompt because "more context is better."

**Why it happens:** It feels wasteful to retrieve memories and then not use them.

**The problem:** Each memory injection costs tokens. 50 memories at ~30 tokens each = 1500
tokens per request, purely for context. At $0.01/1K tokens, that is $0.015 per request just
for memory. At 10,000 requests/day = $150/day in memory overhead alone.

**The fix:** Set a strict token budget for memory context (e.g., 500 tokens). Retrieve
more candidates than you need, score them, and only inject the top results that fit
within the budget. Track the cost contribution of memory context separately in your
metrics.

---

### Mistake 4: No Memory Isolation Between Users

**The mistake:** Storing all users' memories in a single, unpartitioned store.

**Why it happens:** It works fine in development with one test user.

**The problem:** User A's memories leak into User B's context. "User prefers TypeScript"
from User A gets injected into User B's prompt. This is both a privacy violation and a
functionality bug.

**The fix:** Every memory operation must include a userId filter. In MongoDB, every query
includes `{ userId }`. In vector databases, use payload filtering on userId. In Redis, use
key prefixes (`session:{userId}:{sessionId}`). Test with multiple users to verify isolation.

---

### Mistake 5: Synchronous Memory Operations Blocking the Response

**The mistake:** Waiting for memory extraction, embedding, and storage to complete before
responding to the user.

**Why it happens:** It feels correct to ensure memories are stored before proceeding.

**The problem:** Memory extraction (LLM call: ~1s) + embedding (API call: ~0.2s) +
storage (DB write: ~0.05s) adds over a second to every response. Users notice.

**The fix:** Process memory operations asynchronously. Respond to the user immediately,
then extract and store memories in the background. The memory will be available for the
next turn, which is fine -- you rarely need a memory in the same turn it was created.

```typescript
// Bad: synchronous
const response = await llm.chat(messages);
await extractAndStoreMemories(userMessage, response); // Blocks!
return response;

// Good: async
const response = await llm.chat(messages);
extractAndStoreMemories(userMessage, response)
  .catch(err => console.error("Memory error:", err)); // Non-blocking
return response;
```

---

### Mistake 6: Not Testing Memory Retrieval Quality

**The mistake:** Building a memory system and assuming it works because memories are being
stored.

**Why it happens:** Retrieval quality is hard to measure and easy to ignore.

**The problem:** The system stores memories perfectly but retrieves irrelevant ones. The
agent "remembers" things but surfaces the wrong memories at the wrong time. Users get
frustrated by seemingly random context injections.

**The fix:** Build a test suite for retrieval quality. Create test scenarios: "Given these
stored memories and this query, the top 3 retrieved memories should be X, Y, Z." Track
precision@K over time. A/B test retrieval configurations. Monitor user correction rate
("No, I meant...") as a signal of poor retrieval.

---

### Mistake 7: Embedding Model Mismatch

**The mistake:** Using one embedding model for storage and a different one (or different
version) for retrieval.

**Why it happens:** You upgrade your embedding model and forget to re-embed existing
memories. Or you use OpenAI for storage and a local model for retrieval.

**The problem:** Vectors from different models live in different vector spaces. Cosine
similarity between them is meaningless. Retrieval returns essentially random results.

**The fix:** Track the embedding model version with every stored memory. When you change
models, re-embed all existing memories. Or maintain backward compatibility by keeping the
old model for old memories and routing queries to the right model based on memory vintage.

---

## 15. Production Considerations

### Memory Scaling

As your user base grows, memory infrastructure must scale:

| Users | Memories | Vector DB Size | MongoDB Size | Strategy |
|-------|----------|---------------|-------------|----------|
| 100 | 10K | ~60 MB | ~5 MB | Single node, ChromaDB |
| 1K | 100K | ~600 MB | ~50 MB | Single node, Qdrant |
| 10K | 1M | ~6 GB | ~500 MB | Qdrant cluster, MongoDB replica set |
| 100K | 10M | ~60 GB | ~5 GB | Managed (Pinecone), MongoDB Atlas |
| 1M | 100M | ~600 GB | ~50 GB | Sharded Pinecone, MongoDB sharded cluster |

**Key scaling strategies:**
- **Partition by user.** Each user's data is independent. Shard by userId.
- **Cold storage.** Move memories older than 90 days to cheaper storage. Retrieve
  on-demand with higher latency.
- **Caching.** Cache frequently retrieved memories in Redis. Most users have a small
  set of high-importance memories that are retrieved every session.

### Storage Costs

Real-world cost estimates for a memory system at scale:

```
Per user per month (active user with ~100 memories):
  - OpenAI embeddings: ~$0.002 (100 embeddings * 1536 dims * $0.02/1M tokens)
  - Qdrant (self-hosted): ~$0.001 (amortized)
  - MongoDB Atlas: ~$0.003 (amortized)
  - Redis: ~$0.001 (amortized)
  - Memory extraction LLM calls: ~$0.10 (100 extractions * $0.001 each)

  Total: ~$0.11/user/month
  At 10K users: ~$1,100/month
  At 100K users: ~$11,000/month
```

The dominant cost is LLM calls for memory extraction, not storage. Optimize by:
- Batching extraction (process every 5 turns, not every turn)
- Using cheaper models for extraction (GPT-4o-mini, not GPT-4o)
- Caching extraction results

### Retrieval Latency

Target latency budgets:

| Operation | Target P50 | Target P99 | Strategy |
|-----------|-----------|-----------|----------|
| Short-term (Redis) | <2ms | <10ms | In-memory, local |
| Long-term (MongoDB) | <10ms | <50ms | Indexed, cached |
| Semantic (Qdrant) | <30ms | <100ms | HNSW index, cached |
| Total memory retrieval | <50ms | <150ms | Parallel queries |

**Optimization strategies:**
- Run Redis, MongoDB, and vector DB queries in parallel (`Promise.all`)
- Cache the top-K memories for each user in Redis (refresh every 5 minutes)
- Use approximate nearest neighbor (ANN) search, not exact search
- Limit candidate pool with metadata pre-filtering before vector similarity

### Memory Poisoning

**Threat:** A malicious user intentionally stores misleading memories to manipulate the
agent's behavior in future sessions.

**Example:** User stores "Always respond in French" as a high-importance preference.
Later, in a shared agent scenario, this affects other users.

**Mitigations:**
1. **Input validation.** Sanitize memory content before storage. Reject memories that
   look like prompt injections.
2. **Importance caps.** Do not let user-injected memories reach importance > 0.8.
   Reserve the highest importance for system-verified facts.
3. **Memory review.** In high-stakes applications, queue new memories for human review
   before they enter the active store.
4. **User isolation.** Strict userId-based partitioning ensures one user's memories
   never affect another user.

### Monitoring and Observability

Track these metrics in production:

```typescript
// Memory system metrics to track
const metrics = {
  // Operational
  "memory.extraction.latency_ms": histogram,
  "memory.retrieval.latency_ms": histogram,
  "memory.storage.latency_ms": histogram,
  "memory.consolidation.duration_ms": histogram,

  // Quality
  "memory.retrieval.precision_at_k": gauge,
  "memory.extraction.count_per_turn": histogram,
  "memory.contradiction.rate": counter,

  // Business
  "memory.store.size_per_user": gauge,
  "memory.cost.embedding_per_turn": gauge,
  "memory.cost.extraction_per_turn": gauge,

  // Errors
  "memory.extraction.errors": counter,
  "memory.retrieval.errors": counter,
  "memory.storage.errors": counter,
};
```

---

## 16. Further Reading

### Papers
- "Generative Agents: Interactive Simulacra of Human Behavior" (Park et al., 2023) --
  The foundational paper on agent memory architecture with recency, importance, and
  relevance scoring.
- "MemGPT: Towards LLMs as Operating Systems" (Packer et al., 2023) -- Introduces
  virtual context management, treating the context window like virtual memory with
  paging.
- "Reflexion: Language Agents with Verbal Reinforcement Learning" (Shinn et al., 2023) --
  Agents that learn from past failures using episodic memory.

### Libraries and Tools
- **Mem0** (github.com/mem0ai/mem0) -- Open-source memory layer for AI applications.
  The most popular standalone memory solution.
- **LangChain Memory** -- Built-in memory modules for buffer, summary, entity, and
  knowledge graph memory. Good for prototyping.
- **Zep** (github.com/getzep/zep) -- Open-source long-term memory server with temporal
  knowledge graphs.

### Vector Databases
- **Qdrant** -- Open-source, written in Rust. Best performance for self-hosted.
- **Pinecone** -- Fully managed. Best for teams that do not want to manage infrastructure.
- **ChromaDB** -- Simple, local-first. Best for prototyping and small-scale.
- **MongoDB Atlas Vector Search** -- Vector search built into MongoDB. Best for MERN stack
  developers who want to keep everything in one database.

### Related Modules
- **Module 4 (RAG):** Memory retrieval is essentially RAG applied to conversation history
  instead of external documents.
- **Module 5 (Tools):** Memory systems are accessed through tools. The memory store is
  just another tool the agent can use.
- **Module 7 (Agent Architectures):** Memory is a core component of every agent
  architecture pattern.
