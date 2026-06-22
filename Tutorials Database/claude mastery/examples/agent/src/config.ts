/**
 * Central config. Everything tunable lives here so the rest of the code reads cleanly.
 * Model + parameter choices follow current Anthropic best practice (2026):
 *   - claude-opus-4-8 is the most capable model; default for agentic work.
 *   - adaptive thinking + effort replace the old fixed `budget_tokens`.
 *   - "high" / "xhigh" effort is the sweet spot for coding/agentic loops.
 */

export const CONFIG = {
  /** Most capable model; override via AGENT_MODEL. Use claude-sonnet-4-6 for cheaper/faster. */
  model: process.env.AGENT_MODEL ?? "claude-opus-4-8",

  /** Hard ceiling per response (enforced by the API; the model is not told this number). */
  maxTokens: 8000,

  /** Effort controls thinking depth + overall token spend. high/xhigh suit agentic loops. */
  effort: (process.env.AGENT_EFFORT ?? "high") as
    | "low"
    | "medium"
    | "high"
    | "xhigh"
    | "max",

  /** GUARDRAIL: max tool-use loop turns before we stop and report. Prevents runaway loops. */
  maxIterations: Number(process.env.AGENT_MAX_ITERATIONS ?? 8),

  /** GUARDRAIL: cumulative (input+output) token budget for one run. Soft-stops the loop. */
  tokenBudget: Number(process.env.AGENT_TOKEN_BUDGET ?? 200_000),

  /** RAG: how many document chunks to inject. Few high-relevance chunks beat many mediocre ones. */
  retrievalTopK: 3,

  /** Where persistent memory is stored on disk. */
  memoryFile: new URL("../data/memory.json", import.meta.url).pathname,
} as const;

/**
 * The system prompt is the STABLE PREFIX. Keep it byte-stable across turns so prompt
 * caching keeps hitting (any change invalidates the cached prefix). Do NOT interpolate
 * timestamps / request IDs / per-user data here — that silently kills the cache.
 */
export const SYSTEM_PROMPT = `You are a focused research assistant agent.

Your job: answer the user's question using ONLY the provided tools to gather facts,
then give a concise, cited answer.

Rules:
- Prefer the search_docs tool over your own prior knowledge for anything factual about
  the knowledge base. Call it when the answer depends on the indexed documents.
- Use remember/recall to persist and retrieve durable user facts across runs.
- Validate your reasoning against retrieved text. If the docs don't contain the answer,
  say so plainly rather than guessing.
- Cite the source path for each claim, e.g. [docs/pricing.md].
- Be concise. Do not narrate routine tool calls.`;
