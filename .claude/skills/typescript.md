# Skill: TypeScript

## Config

`strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`.

## Principles

- No `any`. Use `unknown` at boundaries then narrow. Avoid casts; if unavoidable, comment why.
- Let inference work; annotate public function signatures and exported APIs explicitly.
- Model illegal states as unrepresentable: discriminated unions over boolean flags.
- Derive types from a single source: `z.infer<typeof schema>`, Prisma model types.

## Patterns

- Discriminated unions with a `kind`/`type` tag + exhaustive `switch` (+ `never` default).
- Branded types for IDs (`type UserId = string & { __brand: 'UserId' }`) where mixups hurt.
- `satisfies` to validate object shapes without widening.
- Utility types (`Pick`, `Omit`, `Partial`, `Record`) over hand-rolled duplicates.
- Generics for reusable containers; constrain with `extends`.

## Validation boundary

All external input (req body, query, env, webhook, third-party JSON) → Zod schema → typed
value. Never trust `as` for external data.

## Errors

Typed error classes or result objects; avoid throwing strings. Narrow in `catch (e: unknown)`.

## Don't

- `@ts-ignore`/`@ts-expect-error` without a reason comment. `!` non-null without proof.
- Overusing `enum` (prefer union of string literals or `as const`).
