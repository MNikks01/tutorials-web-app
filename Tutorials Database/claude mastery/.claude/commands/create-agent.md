---
description: Scaffold a new sub-agent (system prompt, tools, eval cases)
---

Create a new sub-agent named `$1` with responsibilities: $ARGUMENTS

(Note: `$ARGUMENTS` includes everything after `$1` — treat the remainder as
the responsibilities description, typically passed in quotes.)

1. Read `AGENTS_MASTERCLASS.md` (sections on agent design and the agent
   template) to follow the established format.
2. Create `.claude/agents/$1.md` with sections:
   - **Role** — one-sentence identity
   - **Responsibilities** — derived from the description given
   - **Instructions** — step-by-step approach this agent follows
   - **Constraints** — what it must not do (scope boundaries, tools it
     should avoid)
   - **Tools** — which tools this agent needs (minimal set)
   - **Output format** — what it returns to the orchestrator/caller
3. Create a starter eval file (e.g., `.claude/agents/evals/$1.eval.md` or
   `.json`, matching whatever eval format other agents in this repo use, or
   a simple markdown table of `input -> expected behavior` if none exists)
   with 2-3 example cases.
4. Summarize the new agent's role and how to invoke it.
