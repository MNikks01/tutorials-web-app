# Lessons Learned

Durable, non-obvious insights worth not relearning. Keep entries short + actionable.

Format: **Lesson** — context → takeaway.

## Process

- **Docs-first pays off** — defining `project/*` (schema, contracts, standards) before code
  prevents rework and gives agents a stable source of truth. Keep them updated with each PR.

## Engineering

- _(add as discovered, e.g.:)_
  - "Server/client boundary: importing a `server-only` util into a client component fails at
    build, not lint — guard with the `server-only` package early."
  - "Stripe webhooks need the raw request body for signature verification — don't pre-parse."

## What goes here vs. elsewhere

- Decisions → `decisions.md`. Active bugs → `known-issues.md`. Shipped changes →
  `changelog.md`. **Lessons = the "why it bit us and how to avoid it" knowledge.**
