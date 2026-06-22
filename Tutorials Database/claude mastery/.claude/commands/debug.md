---
description: Structured debugging session for a given error/symptom
---

Debug the following: $ARGUMENTS

Follow this structured process (per the `engineering:debug` skill):

1. **Reproduce** — Identify or construct a minimal way to reproduce the
   reported error/symptom. If a stack trace is given, locate the exact
   file/line it points to.
2. **Isolate** — Use Grep/Glob to find all references to the failing
   symbol/function/component. Read enough surrounding context to understand
   data flow into the failure point.
3. **Form a hypothesis** — State, in one or two sentences, the most likely
   root cause based on the evidence so far.
4. **Verify** — Confirm or refute the hypothesis with a targeted read,
   a small script, log statement, or test — not a guess.
5. **Propose a minimal fix** — The smallest change that addresses the root
   cause (not just the symptom). Explain why this fixes it.
6. **Verify the fix** — Run relevant tests (or write one reproducing the bug
   first if none exists) to confirm the fix works and nothing else breaks.
7. Summarize: root cause, fix applied, files changed, and any related issues
   noticed but not fixed (call these out explicitly rather than scope-creeping).
