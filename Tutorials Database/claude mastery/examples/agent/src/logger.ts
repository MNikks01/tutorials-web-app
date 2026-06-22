/**
 * Structured logging. Observability is non-negotiable for agents: you want a record of
 * every tool call, every result, and token usage per turn. In production, swap console
 * for your logging/o11y stack — keep the shape.
 */

type Level = "info" | "tool" | "warn" | "error";

function emit(level: Level, event: string, data?: Record<string, unknown>) {
  const line = {
    ts: new Date().toISOString(),
    level,
    event,
    ...data,
  };
  const fn = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  fn(JSON.stringify(line));
}

export const log = {
  info: (event: string, data?: Record<string, unknown>) => emit("info", event, data),
  tool: (event: string, data?: Record<string, unknown>) => emit("tool", event, data),
  warn: (event: string, data?: Record<string, unknown>) => emit("warn", event, data),
  error: (event: string, data?: Record<string, unknown>) => emit("error", event, data),
};
