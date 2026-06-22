---
description: Comprehensive review of the current diff (correctness, security, performance, style)
---

Review the current changes against `$ARGUMENTS` (default base branch:
`main` if not specified, e.g. `--base=main`).

1. Run `git diff <base>...HEAD` to see the full set of changes.
2. Read `CLAUDE.md` (and any relevant nested `CLAUDE.md` files) for this
   repo's conventions.
3. Review the diff for:
   - **Correctness**: logic errors, edge cases, off-by-ones, error handling
   - **Security**: input validation, injection risks, secrets, auth/permission
     checks (apply the `security-expert` skill)
   - **Performance**: N+1 queries, unnecessary re-renders, blocking calls
   - **Style/Convention**: consistency with existing code and CLAUDE.md rules
   - **Tests**: are new behaviors covered?
4. Categorize every finding as one of:
   - **Blocking** — must fix before merge (bugs, security issues, broken tests)
   - **Should-fix** — important but not blocking (missed edge case, perf concern)
   - **Nit** — style/preference, optional
5. Present findings grouped by category, with file:line references and a
   short suggested fix for each. End with an overall recommendation
   (approve / approve with comments / request changes).
