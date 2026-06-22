# Reference AI Agent (TypeScript + Anthropic SDK)

A small, **runnable** agent that demonstrates every concept from [Section 7 — Building AI Agents](../../docs/07-building-agents.md): a manual tool-use loop, typed/validated tools, prompt caching, a simple RAG retriever, short-term + persistent memory, an eval harness, and guardrails.

It answers questions about a tiny built-in "Acme" knowledge base (pricing/security/support docs) by searching the docs and citing sources.

## Why it's built this way

| Concept | Where | Note |
|---|---|---|
| **Manual tool-use loop** | `src/agent.ts` | Manual (not the SDK runner) so guardrails can wrap every turn |
| **Typed + validated tools** | `src/tools.ts` | Zod schema → JSON Schema; args validated before any side effect; errors returned to the model, not thrown |
| **Prompt caching** | `src/agent.ts` + `src/config.ts` | `cache_control` on the stable system prefix; kept byte-stable |
| **RAG retrieval** | `src/rag.ts` | Chunk → score → top-k, with citations. Swap `score()` for embeddings to go semantic |
| **Memory (persistent)** | `src/memory.ts` | JSON store on disk; `remember`/`recall` tools |
| **Guardrails** | `src/guardrails.ts` | Iteration cap + cumulative token budget; soft-stops the loop |
| **Evals** | `src/evals.ts` | Golden tasks with deterministic checks; run on every change |
| **Observability** | `src/logger.ts` | Structured JSON logs of every tool call + token usage |

Model/parameter choices follow current best practice: `claude-opus-4-8`, adaptive thinking + `effort`, prompt caching, manual loop with `stop_reason` handling.

## Setup

```bash
cd examples/agent
npm install
cp .env.example .env        # then put your ANTHROPIC_API_KEY in .env
```

Load the key into your shell (or use a tool like `dotenv`/`direnv`):

```bash
export $(grep -v '^#' .env | xargs)
```

## Run

```bash
# Ask a question
npm run agent -- "What plans does Acme offer and what's the annual discount?"

# Persistent memory across runs
npm run agent -- "Remember that I'm on the Pro plan."
npm run agent -- "Given my plan, what's my support SLA?"

# Run the eval suite (golden tasks)
npm run eval

# Type-check without running
npm run typecheck
```

## What to try next (extend it)

- **Real semantic RAG:** replace the keyword `score()` in `src/rag.ts` with embedding cosine similarity + a re-ranking pass.
- **More tools:** add a `web_search` or HTTP tool — and notice how the validation/logging pattern in `tools.ts` keeps it safe.
- **Streaming:** switch `messages.create` to `messages.stream()` + `finalMessage()` for token-by-token output.
- **Multi-agent:** wrap `runAgent` as a "researcher" worker and add a "reviewer" pass over its answer.
- **Compaction:** for long multi-turn sessions, enable server-side compaction or summarize old turns before they fill the window.

## Files

```
examples/agent/
├── package.json
├── tsconfig.json
├── .env.example
└── src/
    ├── index.ts        # CLI entry
    ├── agent.ts        # the manual tool-use loop (+ caching, stop_reason handling)
    ├── tools.ts        # typed, validated, logged tools + registry
    ├── rag.ts          # minimal retriever (swap for embeddings)
    ├── memory.ts       # persistent JSON memory store
    ├── guardrails.ts   # iteration cap + token budget
    ├── evals.ts        # golden-task eval harness
    ├── config.ts       # model, params, limits, system prompt
    └── logger.ts       # structured JSON logging
```

> Note: pinned dependency versions in `package.json` are reasonable recent ranges; run `npm install` to resolve the latest compatible releases. If a field name in the Anthropic SDK has changed since this was written, `npm run typecheck` will flag it.
