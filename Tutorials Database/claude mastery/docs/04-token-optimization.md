# Section 4 — Token Optimization

[← Context Engineering](03-context-engineering.md) · [Index](README.md) · [Next: Project Structure →](05-project-structure.md)

---

## 4.1 How tokens are consumed

- **Input tokens:** system prompt + CLAUDE.md + history + files + tool outputs — *re-counted every turn.*
- **Output tokens:** what Claude generates (billed at a higher rate than input).
- **Cached tokens:** stable prefixes (system prompt, CLAUDE.md, tool definitions) can be **prompt-cached**. Cache *reads* cost ~0.1× normal input; cache *writes* cost ~1.25× (5-min TTL). In the API you set `cache_control` breakpoints; in Claude Code, stable context benefits automatically.

```mermaid
flowchart LR
    subgraph TurnN["Turn N"]
        IN[Input = everything in window] --> MODEL[Model]
        MODEL --> OUTN[Output]
    end
    OUTN --> HIST[Appended to history]
    HIST --> INN1[Input of Turn N+1<br/>even bigger]
```

## 4.2 Why costs increase over a session

Cost per turn ≈ (growing history + retained files) × turns. A long session re-pays for all accumulated context every turn. **The fix is hygiene, not heroics.**

## 4.3 What wastes vs. saves tokens

| Wastes tokens | Saves tokens |
|---|---|
| Dumping whole files / `cat` large files | Grep to lines, Read ranges |
| One giant never-ending session | Fresh session per logical task |
| Re-explaining the project each message | Put durable facts in CLAUDE.md (cached) |
| Verbose tool output (full test logs) | Run focused tests; filter output |
| Pasting generated boilerplate back | Reference by path |
| Vague prompts → many correction rounds | Precise prompt → fewer rounds |
| Doing big research in main thread | Sub-agents return summaries only |
| Asking for huge code blocks you'll edit anyway | Ask for diffs / specific functions |
| Rephrasing the system prompt/CLAUDE.md mid-session | Keep stable prefixes byte-stable (cache hits) |

## 4.4 Prompt caching — the cheapest big win

Caching is a **prefix match**: any byte change anywhere in the prefix invalidates everything after it. Render order is `tools → system → messages`.

- Put **stable** content first (frozen system prompt, deterministic tool list, CLAUDE.md).
- Put **volatile** content (timestamps, per-request IDs, the varying question) last.
- **Don't** interpolate `now()`/UUIDs/session IDs into the stable prefix — it silently kills the cache.
- Verify with `usage.cache_read_input_tokens` — if it's zero across repeated requests, something is invalidating the prefix.

> Minimum cacheable prefix is model-dependent (~4096 tokens on Opus 4.8). Short prefixes won't cache — no error, just no savings.

## 4.5 How to structure prompts efficiently

```
<goal: one line>
Context: <only what's needed; point to files>
Constraints: <stack, versions, do-not-touch>
Acceptance: <how we know it's done>
Output: <diff | function | plan>
```

- Front-load the goal. Use labels. Ask for the **narrowest useful output**.

## 4.6 How to structure documentation efficiently

- **Terse, factual, scannable.** Bullets > prose. Tables > paragraphs.
- Commands as copy-paste blocks.
- One source of truth per fact (no duplication across README/CLAUDE.md/docs).
- Link out to detail rather than inlining everything (Claude reads on demand).

## 4.7 Templates

### Token-efficient task prompt
```
Goal: <what + done-criteria>
Files: <paths to read>
Constraints: <versions/style/don't-touch>
Output: minimal diff + one test
```

### Large-project / monorepo prompt
```
Scope: package <name> ONLY. Do not modify other packages.
Map: this package handles <X>; see packages/<name>/CLAUDE.md.
Goal: <...>
Use a sub-agent to locate usages of <symbol> across the package, then propose a plan before editing.
```

### Startup / MVP prompt
```
Stage: MVP, optimize for speed + clarity over perfection.
Stack: <...>. No new deps without asking.
Goal: <feature>. Acceptance: <user can do X>.
Cut scope aggressively; flag anything you deferred.
```

### AI-agent build prompt
```
Build an agent that <goal>.
Tools available: <list>. Memory: <none|store>.
Constraints: deterministic where possible, log every tool call, fail safe.
Deliver: architecture sketch first, then code, then a test harness.
```

## 4.8 Token hygiene checklist

```
☐ Fresh session per logical task
☐ Grep/range-read instead of dumping files
☐ Durable facts in CLAUDE.md (cached), not re-typed
☐ Tool output filtered, not dumped
☐ Stable prefix kept byte-stable (cache hits)
☐ Sub-agents for repo-wide fan-out
☐ Ask for diffs / specific functions, not giant blocks
```

---

[← Context Engineering](03-context-engineering.md) · [Index](README.md) · [Next: Project Structure →](05-project-structure.md)
