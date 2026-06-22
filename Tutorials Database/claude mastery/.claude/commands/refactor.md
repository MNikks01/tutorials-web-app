---
description: Safe, test-covered refactor of a target file/module
---

Refactor `$1` with the following goal: $ARGUMENTS

(`$1` is the file/module path; the remainder of `$ARGUMENTS` describes the goal.)

1. Read `$1` fully and identify its current behavior and public interface
   (exports, function signatures used elsewhere — Grep for usages).
2. **Confirm test coverage exists** for the current behavior of `$1`. If
   coverage is missing or thin, write characterization tests first that
   capture the *current* behavior (even if imperfect) — these are your
   safety net.
3. Run the existing tests and confirm they pass before changing anything.
4. Perform the refactor described in the goal, keeping the public interface
   stable unless the goal explicitly requires changing it (if it does,
   update all call sites found via Grep).
5. Re-run the tests. They must still pass with no changes to expected
   values/assertions (unless the refactor intentionally changes behavior,
   in which case explain exactly what changed and why).
6. Summarize: what was refactored, why it's better (readability/performance/
   testability), and confirm no behavior change (or describe the intentional
   change).
