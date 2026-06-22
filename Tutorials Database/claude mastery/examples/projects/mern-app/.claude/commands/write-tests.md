---
description: Generate tests for a file or function, following project conventions
---

Write tests for: $ARGUMENTS

1. Locate an existing test file in the same package/module to match conventions
   (test framework, naming, assertion style, fixture patterns).
2. Identify untested branches: happy path, edge cases (empty/null/boundary),
   and error paths.
3. Write tests covering all of the above.
4. Run the test suite for this file and fix any failures.
5. Report a one-line summary: tests added, coverage delta if measurable.
