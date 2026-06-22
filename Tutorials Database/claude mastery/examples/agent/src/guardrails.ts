/**
 * Guardrails for the agent loop. Two failure modes we MUST bound:
 *   1. Runaway loops — the model keeps calling tools forever. Cap iterations.
 *   2. Cost blowups — cumulative tokens exceed budget. Track usage and soft-stop.
 *
 * Input validation lives with each tool (see tools.ts). Side-effect safety (never passing
 * raw model output to a shell/db) is a design property of the tool set we chose.
 */

import { CONFIG } from "./config.js";
import { log } from "./logger.js";

export class Budget {
  private inputTokens = 0;
  private outputTokens = 0;
  private iterations = 0;

  /** Record usage from one API response. */
  addUsage(usage: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
  }): void {
    // input_tokens is the *uncached remainder*; add cached portions for the true total.
    const input =
      (usage.input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0);
    this.inputTokens += input;
    this.outputTokens += usage.output_tokens ?? 0;
    log.info("budget.usage", {
      turnInput: input,
      turnOutput: usage.output_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
      totalInput: this.inputTokens,
      totalOutput: this.outputTokens,
    });
  }

  nextIteration(): void {
    this.iterations += 1;
  }

  /** Returns a reason string if the loop must stop, or null to continue. */
  stopReason(): string | null {
    if (this.iterations >= CONFIG.maxIterations) {
      return `iteration cap reached (${CONFIG.maxIterations})`;
    }
    if (this.total >= CONFIG.tokenBudget) {
      return `token budget exceeded (${this.total} >= ${CONFIG.tokenBudget})`;
    }
    return null;
  }

  get total(): number {
    return this.inputTokens + this.outputTokens;
  }

  summary() {
    return {
      iterations: this.iterations,
      inputTokens: this.inputTokens,
      outputTokens: this.outputTokens,
      totalTokens: this.total,
    };
  }
}
