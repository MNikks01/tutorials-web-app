/**
 * The agent: a MANUAL tool-use loop.
 *
 * Why manual instead of the SDK tool runner? Because the manual loop is where guardrails
 * live — we want to enforce an iteration cap, track a token budget, validate every tool
 * call, and log everything. The SDK runner is great for the simple case; this is the
 * production-shaped case.
 *
 * The loop (the canonical agent pattern):
 *   send(messages, tools)
 *     -> if stop_reason == "tool_use": execute tools, append tool_result, repeat
 *     -> if stop_reason == "end_turn": done, return the text
 *
 * Best-practice API parameters (2026):
 *   - model: claude-opus-4-8
 *   - thinking: { type: "adaptive" } + output_config.effort  (replaces fixed budget_tokens)
 *   - prompt caching: cache_control on the stable system prefix so repeated runs are cheap
 */

import Anthropic from "@anthropic-ai/sdk";
import { CONFIG, SYSTEM_PROMPT } from "./config.js";
import { toolDefinitions, executeTool } from "./tools.js";
import { Budget } from "./guardrails.js";
import { log } from "./logger.js";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

export interface AgentResult {
  answer: string;
  stoppedBy: "end_turn" | "guardrail" | "refusal" | "max_tokens";
  budget: ReturnType<Budget["summary"]>;
}

export async function runAgent(userQuestion: string): Promise<AgentResult> {
  const budget = new Budget();
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: userQuestion },
  ];

  log.info("agent.start", { model: CONFIG.model, question: userQuestion });

  while (true) {
    // GUARDRAIL: stop before spending another turn if we've hit a limit.
    const stop = budget.stopReason();
    if (stop) {
      log.warn("agent.guardrail_stop", { reason: stop });
      return {
        answer:
          "I stopped before finishing because a safety limit was reached " +
          `(${stop}). Here's what I have so far — consider narrowing the question.`,
        stoppedBy: "guardrail",
        budget: budget.summary(),
      };
    }
    budget.nextIteration();

    // Built as a plain object and cast: `thinking: {type:"adaptive"}` and `output_config`
    // are current API features whose *types* may lag in older SDK releases. The runtime
    // request is correct; the `as unknown as` cast just bridges the type-version gap.
    const params = {
      model: CONFIG.model,
      max_tokens: CONFIG.maxTokens,
      // Adaptive thinking lets the model decide how much to reason; effort tunes depth/spend.
      thinking: { type: "adaptive" },
      // `effort` lives inside output_config (not top-level).
      output_config: { effort: CONFIG.effort },
      // PROMPT CACHING: the system prompt is the stable prefix. Marking the last system
      // block caches system (+ tools, which render before system) so repeated runs that
      // share this prefix pay ~0.1x for it. Keep this text byte-stable across runs.
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: toolDefinitions,
      messages,
    };

    const response = await client.messages.create(
      params as unknown as Anthropic.MessageCreateParamsNonStreaming,
    );

    budget.addUsage(response.usage);

    // Always append the assistant turn verbatim (preserves tool_use + thinking blocks).
    messages.push({ role: "assistant", content: response.content });

    log.info("agent.turn", { stop_reason: response.stop_reason });

    if (response.stop_reason === "refusal") {
      return {
        answer: "The model declined to answer this request.",
        stoppedBy: "refusal",
        budget: budget.summary(),
      };
    }

    if (response.stop_reason === "max_tokens") {
      return {
        answer: extractText(response.content) || "(response was truncated)",
        stoppedBy: "max_tokens",
        budget: budget.summary(),
      };
    }

    if (response.stop_reason === "tool_use") {
      const toolUses = response.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );

      // Execute every requested tool, collect results in ONE user turn.
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        const { content, isError } = await executeTool(tu.name, tu.input);
        results.push({
          type: "tool_result",
          tool_use_id: tu.id,
          content,
          is_error: isError,
        });
      }
      messages.push({ role: "user", content: results });
      continue; // loop again so the model can use the results
    }

    // stop_reason === "end_turn": the model is done.
    return {
      answer: extractText(response.content),
      stoppedBy: "end_turn",
      budget: budget.summary(),
    };
  }
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
