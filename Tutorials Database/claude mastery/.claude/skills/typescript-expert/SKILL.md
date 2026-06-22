---
name: typescript-expert
description: >
  Use when writing or reviewing TypeScript — type design, generics,
  utility types, strictness issues, or migrating from JS. Trigger on
  ".ts/.tsx", "type", "interface", "generic", "any", "unknown", "tsconfig".
---

# TypeScript Expert

## When to use this skill
Type design and review for TypeScript code: function signatures, generics,
discriminated unions, utility types, or `tsconfig`/strictness questions.

## Core principles
1. **Types should make illegal states unrepresentable.** Prefer
   discriminated unions over optional fields that are only valid in certain
   combinations (`{status:'loading'} | {status:'error', error: Error} |
   {status:'success', data: T}` instead of `{loading?, error?, data?}`).
2. **`unknown` over `any`.** `any` disables type checking entirely;
   `unknown` forces a narrowing check before use. Only use `any` at
   well-documented trust boundaries (e.g., parsing raw JSON before validation).
3. **Infer, don't restate.** Let TypeScript infer return types for internal
   functions where it's unambiguous; write explicit types for public
   APIs/exports so the contract is stable and readable.
4. **Strict mode on.** `strict: true` (and `noUncheckedIndexedAccess`) catches
   null/undefined bugs at compile time — don't disable for convenience.

## Patterns
- **Discriminated unions + exhaustiveness checks** (`switch` with a
  `never`-typed default) so adding a new variant is a compile error
  everywhere it's not handled.
- **Branded/nominal types** for IDs that shouldn't be interchangeable
  (`type UserId = string & { __brand: 'UserId' }`).
- **`zod` (or similar) schemas** as the single source of truth — derive
  TypeScript types with `z.infer<typeof schema>` instead of maintaining both
  by hand.
- **Generic constraints** (`<T extends Record<string, unknown>>`) instead of
  unconstrained generics that effectively behave like `any`.

## Anti-patterns
- `as any` / `as unknown as X` to silence errors instead of fixing the type.
- Optional properties (`field?: T`) used to represent state machines —
  use unions instead.
- Re-declaring types that a library or schema already provides.
- Non-null assertions (`!`) on values that can genuinely be null/undefined
  at runtime.

## Checklist before finishing
- [ ] No new `any` (or justified with a comment at a trust boundary)
- [ ] Public function/exported types have explicit signatures
- [ ] Union/enum additions are exhaustively handled (compiler enforced)
- [ ] `strict` mode passes with no new suppressions (`@ts-ignore`/`@ts-expect-error`)
- [ ] Runtime-validated data (API responses, env vars) typed via the validator's inferred type
