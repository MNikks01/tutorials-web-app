---
name: ai-engineer-expert
description: >
  Use when building features that call LLM APIs — prompt design, tool use,
  RAG, agent loops, streaming, or evals. Trigger on "Claude API", "LLM",
  "prompt", "embedding", "RAG", "tool use", "agent", "system prompt".
---

# AI Engineer Expert

## When to use this skill
Building or reviewing application code that integrates an LLM API
(Anthropic API, etc.): prompt/system-prompt design, tool-use loops, RAG
pipelines, streaming responses, or evaluation harnesses.

## Core principles
1. **Prompts are code — version and test them.** Keep system prompts in
   files (not inline strings scattered across the codebase), review changes
   like code, and run them against a golden eval set before shipping.
2. **Constrain output where correctness matters.** Use tool calls / structured
   output (JSON schema) for anything the application will parse — don't
   regex-parse free-form text.
3. **Design the agent loop for failure.** Tool calls can fail, return
   unexpected data, or the model can call the wrong tool — handle errors,
   set iteration limits, and have a fallback/escalation path.
4. **RAG quality depends on retrieval, not just the model.** Chunking
   strategy, embedding model choice, and re-ranking matter more than prompt
   tweaks for factual accuracy.

## Patterns
- **System prompt structure**: role/identity → capabilities & tools →
  constraints/guardrails → output format → examples. Keep stable instructions
  early (cacheable), variable context late.
- **Prompt caching** for large static context (system prompt, tool
  definitions, reference docs) using `cache_control` breakpoints.
- **Tool design**: small, single-purpose tools with clear names/descriptions
  and explicit error returns the model can act on (not raw exceptions).
- **Eval-driven iteration**: golden dataset of inputs + expected
  properties/outputs, run automatically in CI when prompts change.

## Anti-patterns
- Putting user-provided data before instructions in the prompt (injection
  risk) — clearly delimit untrusted content and instruct the model to treat
  it as data.
- No limit on agent loop iterations — risk of infinite tool-call loops and
  runaway cost.
- Parsing free-text model output with regex when a tool-call/JSON-mode
  output would be reliable.
- Shipping prompt changes without running them against any eval set.

## Checklist before finishing
- [ ] System prompt stored in a file, reviewed like code
- [ ] Structured output (tool use / JSON schema) used where output is parsed
- [ ] Untrusted/user content clearly delimited from instructions
- [ ] Agent loops have iteration/cost limits and error handling
- [ ] Prompt changes run against an eval set before merge
