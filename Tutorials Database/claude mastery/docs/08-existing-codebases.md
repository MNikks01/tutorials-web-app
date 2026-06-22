# Section 8 — Working With Existing Codebases

[← Building AI Agents](07-building-agents.md) · [Index](README.md) · [Next: Prompt Engineering →](09-prompt-engineering.md)

---

## 8.1 Repeatable analysis process

```mermaid
flowchart TD
    S1[1. Read signposts<br/>CLAUDE.md, README, manifest] --> S2[2. Map structure<br/>Glob tree, infer domains]
    S2 --> S3[3. Find entry points<br/>scripts, main, routers]
    S3 --> S4[4. Trace one happy path<br/>request → response]
    S4 --> S5[5. Read tests<br/>learn intended behavior]
    S5 --> S6[6. Note conventions + gotchas]
    S6 --> S7[7. Write/update CLAUDE.md + docs/architecture.md]
```

**Prompt to kick this off:**
```
Analyze this repo without changing anything.
Produce: (1) a one-paragraph purpose, (2) a module map, (3) the main request/data flow,
(4) conventions you detect, (5) risks/gotchas.
Use Grep/Glob and read only what you need. Then draft a CLAUDE.md.
```

## 8.2 Documenting unknown systems

- Output a `docs/architecture.md` with a **Mermaid diagram** + module table.
- Capture **decisions** as ADRs as you discover the "why."
- Keep it **generated-from-truth**: derive from code/manifest, mark inferences as assumptions.

## 8.3 Generating architecture diagrams

Ask for Mermaid; verify against real imports. Example target:
```mermaid
flowchart LR
    Client --> API[API Gateway]
    API --> Auth
    API --> Orders
    Orders --> DB[(Postgres)]
    Orders --> Queue[(Job Queue)]
    Queue --> Worker
```

## 8.4 Identifying bugs (in unfamiliar code)

1. Reproduce; capture exact error + stack.
2. Grep the error string / failing symbol.
3. Trace inputs backward to the source of the bad value.
4. Confirm with a **failing test** before fixing.
5. Fix minimally; keep the test.

## 8.5 Refactoring safely

```mermaid
flowchart LR
    G[Green tests first] --> C[Characterize: add tests around current behavior]
    C --> S[Small step refactor]
    S --> T[Run tests]
    T -->|green| S
    T -->|red| R[Revert step]
    S --> D[Done: behavior unchanged, structure improved]
```
- **Never** refactor without a test net. If none exists, write characterization tests first.
- One behavior-preserving step at a time; commit between steps.
- Separate **refactor** commits from **behavior-change** commits.

---

[← Building AI Agents](07-building-agents.md) · [Index](README.md) · [Next: Prompt Engineering →](09-prompt-engineering.md)
