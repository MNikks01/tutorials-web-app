/**
 * Persistent (cross-run) memory — a simple key/value JSON store on disk.
 *
 * This is the "profile / semantic facts" tier from the manual's memory taxonomy: things
 * the user told us that should survive across separate runs (preferences, names, state).
 * The golden rule: STORE OUTSIDE THE WINDOW, retrieve the MINIMUM back in.
 *
 * Short-term memory (within a single run) is just the `messages` array the agent loop
 * carries — the API is stateless, so the full history is re-sent each turn. For long runs
 * you would summarize / compact old turns; here runs are short enough not to need it.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { log } from "./logger.js";

type Store = Record<string, string>;

export class Memory {
  private store: Store = {};

  constructor(private readonly path: string) {
    try {
      if (existsSync(path)) {
        this.store = JSON.parse(readFileSync(path, "utf8")) as Store;
      }
    } catch (err) {
      log.warn("memory.load_failed", { path, err: String(err) });
      this.store = {};
    }
  }

  /** Save a durable fact. Overwrites any existing value for the key. */
  remember(key: string, value: string): void {
    this.store[key] = value;
    this.persist();
    log.info("memory.remember", { key });
  }

  /** Look up facts. If `key` is omitted, returns everything (so the agent can browse). */
  recall(key?: string): Store {
    if (!key) return { ...this.store };
    return key in this.store ? { [key]: this.store[key]! } : {};
  }

  private persist(): void {
    try {
      mkdirSync(dirname(this.path), { recursive: true });
      writeFileSync(this.path, JSON.stringify(this.store, null, 2));
    } catch (err) {
      log.error("memory.persist_failed", { path: this.path, err: String(err) });
    }
  }
}
