/**
 * Tool definitions — the core of the agent.
 *
 * Each tool bundles the four things the manual insists on:
 *   1. A typed input SCHEMA (Zod) → also rendered to JSON Schema for the API.
 *   2. VALIDATION of the model's arguments before any side effect runs.
 *   3. A side-effect POLICY (these tools are read-only / idempotent and safe).
 *   4. LOGGING of every call and result.
 *
 * Descriptions say WHEN to call the tool, not just what it does — recent Claude models
 * reach for tools more conservatively, and trigger conditions lift the should-call rate.
 *
 * SECURITY: arguments come from model output. We never pass them to a shell/DB/HTTP call
 * unvalidated. Here the tools only read an in-memory corpus and a local JSON file, so the
 * blast radius is tiny — but the validation pattern is what you reuse for dangerous tools.
 */

import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { retrieve } from "./rag.js";
import { Memory } from "./memory.js";
import { CONFIG } from "./config.js";
import { log } from "./logger.js";

const memory = new Memory(CONFIG.memoryFile);

/** A tool = API definition + a validated handler. */
interface Tool<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  schema: S;
  /** Convert Zod schema to the JSON Schema the API expects. */
  jsonSchema: Anthropic.Tool.InputSchema;
  handle: (input: z.infer<S>) => Promise<string>;
}

function defineTool<S extends z.ZodTypeAny>(t: {
  name: string;
  description: string;
  schema: S;
  jsonSchema: Anthropic.Tool.InputSchema;
  handle: (input: z.infer<S>) => Promise<string>;
}): Tool<S> {
  return t;
}

const searchDocs = defineTool({
  name: "search_docs",
  description:
    "Search the Acme product knowledge base (pricing, security, support docs) and return " +
    "the most relevant passages with their source path. Call this whenever the question " +
    "depends on Acme product facts rather than general knowledge.",
  schema: z.object({
    query: z.string().min(1).max(500).describe("Natural-language search query"),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Natural-language search query" },
    },
    required: ["query"],
  },
  handle: async ({ query }) => {
    const hits = retrieve(query, CONFIG.retrievalTopK);
    if (hits.length === 0) {
      return "No matching documents found in the knowledge base.";
    }
    // Return structured, citable results — not prose.
    return hits
      .map((h) => `[${h.source} · ${h.section}] ${h.text}`)
      .join("\n\n");
  },
});

const remember = defineTool({
  name: "remember",
  description:
    "Persist a durable fact about the user across runs (e.g. their name, plan, or a stated " +
    "preference). Call this only when the user shares something worth keeping for next time.",
  schema: z.object({
    key: z.string().min(1).max(64).describe("Short stable key, e.g. 'plan' or 'name'"),
    value: z.string().min(1).max(500).describe("The fact to store"),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      key: { type: "string", description: "Short stable key, e.g. 'plan' or 'name'" },
      value: { type: "string", description: "The fact to store" },
    },
    required: ["key", "value"],
  },
  handle: async ({ key, value }) => {
    memory.remember(key, value);
    return `Stored ${key} = "${value}".`;
  },
});

const recall = defineTool({
  name: "recall",
  description:
    "Retrieve previously stored facts about the user. Call this at the start of a task when " +
    "prior context (their name, plan, preferences) would help you answer better.",
  schema: z.object({
    key: z
      .string()
      .max(64)
      .optional()
      .describe("Specific key to look up; omit to list all stored facts"),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      key: { type: "string", description: "Specific key to look up; omit to list all" },
    },
    required: [],
  },
  handle: async ({ key }) => {
    const facts = memory.recall(key);
    const entries = Object.entries(facts);
    if (entries.length === 0) return "No stored facts.";
    return entries.map(([k, v]) => `${k}: ${v}`).join("\n");
  },
});

// The registry the agent loop consults. Keep the set SMALL and ORTHOGONAL.
const TOOLS = [searchDocs, remember, recall] as const;

/** API-facing tool definitions (passed in the `tools` field). */
export const toolDefinitions: Anthropic.Tool[] = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: t.jsonSchema,
}));

/**
 * Execute a tool call by name with validation. Returns a tool_result-shaped object.
 * Any validation or runtime error is returned as an *error result* (is_error: true) so the
 * model can see what went wrong and adjust — we never throw out of the loop here.
 */
export async function executeTool(
  name: string,
  rawInput: unknown,
): Promise<{ content: string; isError: boolean }> {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) {
    log.warn("tool.unknown", { name });
    return { content: `Unknown tool: ${name}`, isError: true };
  }

  const parsed = tool.schema.safeParse(rawInput);
  if (!parsed.success) {
    log.warn("tool.invalid_args", { name, issues: parsed.error.issues });
    return {
      content: `Invalid arguments for ${name}: ${parsed.error.message}`,
      isError: true,
    };
  }

  log.tool("tool.call", { name, input: parsed.data });
  try {
    // `tool` is a union of differently-typed tools; we've already validated `parsed.data`
    // against this specific tool's schema, so the runtime types match. Cast to satisfy TS.
    const handle = tool.handle as (input: unknown) => Promise<string>;
    const content = await handle(parsed.data);
    log.tool("tool.result", { name, chars: content.length });
    return { content, isError: false };
  } catch (err) {
    log.error("tool.threw", { name, err: String(err) });
    return { content: `Tool ${name} failed: ${String(err)}`, isError: true };
  }
}
