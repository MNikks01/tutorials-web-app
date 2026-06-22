/**
 * CLI entry point. Usage:
 *   npm run agent -- "What plans does Acme offer and what's the annual discount?"
 *
 * Reads the question from argv, runs the agent, prints the answer + a budget summary.
 */

import { runAgent } from "./agent.js";

async function main() {
  const question = process.argv.slice(2).join(" ").trim();
  if (!question) {
    console.error('Usage: npm run agent -- "your question here"');
    process.exit(1);
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env and fill it in.");
    process.exit(1);
  }

  const result = await runAgent(question);

  console.log("\n=== ANSWER ===\n");
  console.log(result.answer);
  console.log("\n=== RUN INFO ===");
  console.log(`stopped by: ${result.stoppedBy}`);
  console.log(`tokens: ${result.budget.totalTokens} (in ${result.budget.inputTokens} / out ${result.budget.outputTokens})`);
  console.log(`tool-loop iterations: ${result.budget.iterations}`);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
