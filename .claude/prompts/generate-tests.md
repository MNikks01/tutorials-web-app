# Prompt: Generate Tests

Adopt `agents/tester.md`; follow `skills/testing.md`.

## 1. Identify what to cover

- Public behavior + contracts of the target (function/component/endpoint/flow).
- Enumerate: happy path, edge cases (empty, max, boundary), failure modes, **authz-denied**.

## 2. Pick the right level

- Pure logic / schema → **unit (Vitest)**.
- Component-with-data / route handler → **integration (Testing Library / test DB)**.
- User journey → **E2E (Playwright)**.
  Push tests as low in the pyramid as still meaningful.

## 3. Write

- AAA structure, one reason to fail, descriptive names (`it('rejects download when not
entitled')`).
- Deterministic: fixed clock/seed, isolated DB, mock external services at the boundary.
- Query by role/label/text. Assert behavior + outputs, not internals.
- Use factories/builders for fixtures (`templates/test.md`).

## 4. Verify quality

- Tests fail when the code is broken (mutation-check by temporarily breaking it).
- No flakiness (green x3). Coverage on touched code ≥ 80%, with meaningful assertions.

## Output

New/updated test files co-located with source (or `tests/` for E2E), green suite, coverage
report noted in PR.
