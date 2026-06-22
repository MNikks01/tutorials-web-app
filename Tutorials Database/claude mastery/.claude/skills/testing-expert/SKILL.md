---
name: testing-expert
description: >
  Use when writing or reviewing tests, or designing a test strategy.
  Trigger on "test", "spec", "coverage", "mock", "fixture", "vitest",
  "jest", "pytest", "e2e".
---

# Testing Expert

## When to use this skill
Writing unit/integration/e2e tests, reviewing test quality, or deciding
what kind of test a piece of behavior needs.

## Core principles
1. **Test behavior, not implementation.** Tests should survive refactors
   that don't change observable behavior — assert on outputs/effects, not
   internal function calls or private state.
2. **Right level for the risk.** Unit tests for pure logic and edge cases
   (fast, many); integration tests for component interactions (DB, API
   contracts) (fewer); e2e for critical user journeys only (fewest, slowest).
3. **Tests are documentation.** A test name should describe the behavior and
   the expected outcome (`"returns 404 when user does not exist"`), readable
   without reading the implementation.
4. **Deterministic and isolated.** No shared mutable state between tests, no
   reliance on execution order, no real network/time dependencies (mock
   clocks, fake timers, intercepted HTTP).

## Patterns
- **Arrange-Act-Assert** structure for readability.
- **Test doubles appropriate to the boundary**: mock external services
  (network, third-party APIs), use real implementations or in-memory
  versions for your own code where feasible (e.g., in-memory DB for fast
  integration tests).
- **Table-driven / parameterized tests** for functions with many input/output
  cases.
- **Golden/snapshot tests** for stable structured output (with reviewed,
  intentional snapshot updates — not blind `--update`).

## Anti-patterns
- Asserting on implementation details (e.g., "function X was called with
  these exact internal args") when the public behavior is what matters.
- Tests that depend on real wall-clock time, network, or external services
  without explicit opt-in (and CI should not need network).
- One giant test covering many unrelated behaviors — hard to debug failures.
- Disabling/skipping failing tests instead of fixing or removing them.

## Checklist before finishing
- [ ] New behavior has a test that fails without the change and passes with it
- [ ] Tests are deterministic (no real time/network/random without seeding)
- [ ] Test names describe behavior + expected outcome
- [ ] Edge cases covered (empty input, error paths, boundary values)
- [ ] No skipped/disabled tests left without a tracked reason
