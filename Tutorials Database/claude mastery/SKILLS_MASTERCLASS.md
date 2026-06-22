# Skills Masterclass

[← Agents Masterclass](AGENTS_MASTERCLASS.md) · [Index](README.md) · [Next: Commands Masterclass →](COMMANDS_MASTERCLASS.md)

> Skills are the most recent and most misunderstood layer of Claude's customization stack. This document explains exactly what they are, how they differ from CLAUDE.md and slash commands, and provides 13 production-ready `SKILL.md` files (in [`.claude/skills/`](.claude/skills/)) covering frontend, backend, infra, and AI-engineering domains.

---

## Table of Contents

1. [What Skills Are](#1-what-skills-are)
2. [Skills vs CLAUDE.md vs Commands vs Sub-Agents](#2-skills-vs-claudemd-vs-commands-vs-sub-agents)
3. [Skill Anatomy](#3-skill-anatomy)
4. [How Claude Discovers and Activates Skills](#4-how-claude-discovers-and-activates-skills)
5. [Skill Design Principles](#5-skill-design-principles)
6. [Skill Composition & Reuse](#6-skill-composition--reuse)
7. [The 13 Example Skills](#7-the-13-example-skills)
8. [Writing Your Own Skill: Walkthrough](#8-writing-your-own-skill-walkthrough)
9. [Anti-Patterns](#9-anti-patterns)
10. [Exercises](#10-exercises)

---

## 1. What Skills Are

A **Skill** is a self-contained folder — minimally a `SKILL.md` file, optionally with supporting scripts/templates/resources — that packages **specialized, on-demand knowledge and procedures** for a specific domain or task type. Unlike CLAUDE.md (always loaded) or a system prompt (fixed), a skill's content is loaded **only when relevant** — Claude reads the skill's name + description first (cheap), and only loads the full `SKILL.md` body (and any bundled files) when the task matches.

```mermaid
flowchart TD
    TASK[User task] --> SCAN[Claude scans available skill names + descriptions<br/>cheap, always happens]
    SCAN --> MATCH{Does a skill's<br/>description match?}
    MATCH -- yes --> LOAD[Load full SKILL.md<br/>+ referenced resources/scripts]
    MATCH -- no --> SKIP[Skill stays unloaded —<br/>zero context cost]
    LOAD --> APPLY[Apply skill's procedures/knowledge to the task]
```

**The key property: skills are progressive disclosure for expertise.** You can have 50 skills installed and only pay the (tiny) "name + description" token cost for the 49 that don't apply to the current task.

---

## 2. Skills vs CLAUDE.md vs Commands vs Sub-Agents

| | CLAUDE.md | Skill | Slash Command | Sub-Agent |
|---|---|---|---|---|
| **Loaded** | Always, every turn | On-demand, when description matches | When user types `/command` | When orchestrator spawns it |
| **Scope** | This project | Reusable across projects | This project (or user-global) | This task |
| **Contains** | Project facts: commands, conventions, architecture | Domain expertise: how to do X well, with templates/scripts | A specific multi-step procedure to run now | A persona + tools for a sub-task |
| **Cost model** | Pays tokens every turn | Pays tokens only when activated | Pays tokens only when invoked | Separate context window |
| **Best for** | "What is true about THIS repo" | "How an expert in X approaches problems" | "Run this exact workflow" | "Delegate this whole sub-task" |
| **Example** | "Run tests with `pnpm test`" | "Here's how a React expert structures components, handles state, tests" | `/create-component Button` | Spawn a Reviewer Agent for a PR |

A skill and a command often work together: `/create-component` (command) might internally apply the **React Expert** skill's conventions. A skill and CLAUDE.md complement each other: CLAUDE.md says "we use the React Expert skill's patterns"; the skill says what those patterns *are*.

---

## 3. Skill Anatomy

```
.claude/skills/
└── react-expert/
    ├── SKILL.md          # required — name, description, body
    ├── templates/         # optional — boilerplate files
    │   └── component.tsx.template
    ├── scripts/            # optional — helper scripts
    │   └── check-a11y.sh
    └── reference/          # optional — deeper reference docs, loaded only if SKILL.md links them
        └── state-patterns.md
```

### SKILL.md frontmatter + structure

```markdown
---
name: react-expert
description: >
  Use when writing, reviewing, or refactoring React components — including
  hooks, state management, performance optimization, accessibility, and
  component architecture. Trigger on .tsx/.jsx files, "component", "hook",
  "React", "re-render", "useState/useEffect".
---

# React Expert

## When to use this skill
...

## Core principles
...

## Patterns
...

## Anti-patterns
...

## Checklist before finishing
...
```

The **`description` field is the only thing "always in context"** (in summarized form) — it must be specific enough that Claude reliably activates the skill for relevant tasks and *doesn't* activate it for irrelevant ones. This is the single highest-leverage sentence in the whole skill.

---

## 4. How Claude Discovers and Activates Skills

```mermaid
sequenceDiagram
    participant U as User
    participant C as Claude
    participant Idx as Skill Index (names + descriptions)
    participant Skill as SKILL.md (full content)

    Note over C,Idx: At session start, lightweight index of all skills is available
    U->>C: "Add a new API endpoint for refunds"
    C->>Idx: Match task against descriptions
    Idx-->>C: "node-expert" and "express-expert" match
    C->>Skill: Load node-expert/SKILL.md, express-expert/SKILL.md
    Skill-->>C: Full conventions, patterns, checklists
    C->>U: Implements endpoint following loaded conventions
```

Activation is **description-driven, not folder-driven** — a skill sitting in `.claude/skills/` that's never relevant costs nothing beyond its description. This is why writing precise descriptions (Section 5) matters more than almost anything else in skill design.

---

## 5. Skill Design Principles

1. **One skill, one domain.** "react-expert" and "nextjs-expert" are separate skills even though they overlap — Next.js tasks activate both; pure React-library tasks activate only the first.
2. **Description = trigger conditions, not a summary.** Write it as "use when X, Y, Z" with concrete keywords/file extensions/situations, not "this skill is about React."
3. **Front-load the highest-value 20%.** Most tasks only need the top section (core principles, the 5 most common patterns). Put deep-dive material in `reference/` files linked from the bottom.
4. **Be opinionated.** A skill that says "there are several ways to manage state, here are all of them" is less useful than one that says "we use X for this reason; here's when Y is the exception."
5. **Include a finishing checklist.** The last section of every skill should be a short checklist Claude can run through before declaring the task done (e.g., "ran lint, added test, checked accessibility").
6. **Keep scripts executable and tested.** If a skill bundles a script (e.g., `check-a11y.sh`), it must actually run — a broken bundled script is worse than no script.
7. **Version and date your skills.** Conventions change; a skill written for React 17 patterns needs updating for React 19. Note the "as of" version at the top.

---

## 6. Skill Composition & Reuse

Skills compose naturally because multiple can activate for one task:

```mermaid
flowchart LR
    TASK["Task: 'Add a paginated orders table\nwith server-side filtering'"] --> S1[react-expert<br/>component structure, hooks]
    TASK --> S2[typescript-expert<br/>types for API responses]
    TASK --> S3[testing-expert<br/>test the new component]
    S1 --> RESULT[Implementation]
    S2 --> RESULT
    S3 --> RESULT
```

**Reuse across projects:** skills in `.claude/skills/` are project-local by convention, but the *content* is project-agnostic (a React Expert skill doesn't mention your specific app). Maintain a personal/org skill library and copy relevant skills into each new project's `.claude/skills/` — or symlink from a shared location. Project-specific overrides ("we deviate from standard React conventions in this one way") belong in CLAUDE.md, which takes precedence for *this repo's* facts.

---

## 7. The 13 Example Skills

Full `SKILL.md` files for all of these live in [`.claude/skills/`](.claude/skills/). Summary:

| Skill | Activates on | Core focus |
|---|---|---|
| [react-expert](.claude/skills/react-expert/SKILL.md) | `.tsx/.jsx`, "component", "hook", "re-render" | Component architecture, hooks, state, performance, a11y |
| [nextjs-expert](.claude/skills/nextjs-expert/SKILL.md) | "Next.js", `app/`, "route handler", "server component" | App Router, RSC vs client components, data fetching, caching |
| [nodejs-expert](.claude/skills/nodejs-expert/SKILL.md) | "Node.js", `.js/.ts` server code, "event loop", "stream" | Async patterns, streams, error handling, performance |
| [express-expert](.claude/skills/express-expert/SKILL.md) | "Express", "route", "middleware", "REST API" | Routing, middleware chains, error handling, validation |
| [mongodb-expert](.claude/skills/mongodb-expert/SKILL.md) | "MongoDB", "Mongoose", "aggregation", "schema" | Schema design, indexing, aggregation pipelines |
| [typescript-expert](.claude/skills/typescript-expert/SKILL.md) | `.ts/.tsx`, "type", "generic", "interface" | Type design, generics, narrowing, strictness |
| [aws-expert](.claude/skills/aws-expert/SKILL.md) | "AWS", "Lambda", "S3", "CloudFormation", "IAM" | Serverless patterns, IAM least-privilege, cost awareness |
| [docker-expert](.claude/skills/docker-expert/SKILL.md) | "Dockerfile", "docker-compose", "container" | Multi-stage builds, image size, layer caching |
| [devops-expert](.claude/skills/devops-expert/SKILL.md) | "CI/CD", "pipeline", "deploy", "GitHub Actions" | Pipeline design, rollback strategy, environments |
| [ai-engineer-expert](.claude/skills/ai-engineer-expert/SKILL.md) | "prompt", "LLM", "embedding", "RAG", "agent" | Prompt design, eval-driven development, RAG architecture |
| [system-design-expert](.claude/skills/system-design-expert/SKILL.md) | "design a system", "architecture", "scale" | Trade-off analysis, capacity estimation, component diagrams |
| [security-expert](.claude/skills/security-expert/SKILL.md) | "auth", "vulnerability", "security review", "secrets" | OWASP Top 10, authn/authz, secrets management |
| [testing-expert](.claude/skills/testing-expert/SKILL.md) | "test", "coverage", "mock", "fixture" | Test pyramid, mocking strategy, coverage targets |

### Featured example: react-expert/SKILL.md

```markdown
---
name: react-expert
description: >
  Use when writing, reviewing, or refactoring React components, hooks, or
  state management code. Trigger on .tsx/.jsx files, and on words like
  "component", "hook", "useState", "useEffect", "re-render", "props drilling".
---

# React Expert

## When to use this skill
Any task that creates or modifies React components, custom hooks, or
client-side state — including performance issues ("this re-renders too
much") and accessibility concerns.

## Core principles
1. **Co-locate state with the component that owns it.** Lift state only as
   far as the nearest common ancestor that needs it — not to a global store
   by default.
2. **Server state is not component state.** Data from APIs belongs in a
   data-fetching layer (TanStack Query, SWR, or RSC), not in `useState` +
   `useEffect`.
3. **Derive, don't duplicate.** If a value can be computed from props/state,
   compute it during render — don't store it in another `useState`.
4. **Keep components small and named for what they render**, not how they're
   implemented (`OrderSummaryCard`, not `Component2`).

## Patterns
- **Compound components** for related UI pieces sharing implicit state
  (`<Tabs><Tabs.List/><Tabs.Panel/></Tabs>`).
- **Custom hooks** to extract reusable stateful logic — name them `useX` and
  ensure they follow the Rules of Hooks.
- **`useMemo`/`useCallback`** only when profiling shows a real cost — not by
  default. Premature memoization adds complexity without benefit.

## Anti-patterns
- `useEffect` for derived state or for data fetching (use a query library).
- Deeply prop-drilled state more than 2-3 levels — use composition or context.
- Inline arrow functions causing unnecessary re-renders of memoized children
  — only fix this if profiling shows it matters.

## Checklist before finishing
- [ ] No `useEffect` without a clear external-system justification
- [ ] Props typed explicitly (no implicit `any`)
- [ ] Component handles loading/error/empty states
- [ ] Keyboard navigable and labeled for screen readers
- [ ] New component has at least one test
```

---

## 8. Writing Your Own Skill: Walkthrough

1. **Identify the trigger.** What kinds of tasks should activate this skill? Write 5 example user requests.
2. **Write the description first.** Turn those 5 examples into a single "use when..." sentence covering all of them and excluding clearly different tasks.
3. **List the 3-5 principles an expert would apply** that a generalist would miss or get wrong.
4. **Add 2-3 concrete patterns** with before/after or code snippets.
5. **Add 2-3 anti-patterns** — things that look reasonable but cause problems.
6. **Add a finishing checklist** — the things an expert double-checks before calling it done.
7. **Test activation.** Start a fresh session, give it one of your 5 example requests, and verify (by asking, or by behavior) that the skill's guidance was applied. Then try a request that should *not* activate it.
8. **Iterate the description** based on activation misses — this is the part most worth tuning.

---

## 9. Anti-Patterns

| Anti-pattern | Why it's a problem | Fix |
|---|---|---|
| **Vague description** ("React stuff") | Either never activates or always does, defeating progressive disclosure | Write specific trigger conditions with keywords |
| **Skill duplicates CLAUDE.md** | Two sources of truth for project conventions | CLAUDE.md = this repo's facts; skill = general expertise |
| **One mega-skill for everything** | Always loads, defeats the cost benefit, hard to maintain | Split by domain |
| **Skill contradicts CLAUDE.md** | Confusing — which wins? | CLAUDE.md (project-specific) should override general skill guidance; note this explicitly in CLAUDE.md if a deviation exists |
| **Stale version-specific advice** | React/Next/etc. evolve fast; "best practice" from 2 years ago may now be an anti-pattern | Date skills, review periodically |
| **Bundled scripts that don't run** | Worse than no script — wastes a tool call and erodes trust | Test scripts in CI |

---

## 10. Exercises

1. **Write a description.** For a hypothetical "graphql-expert" skill, write 5 example trigger requests, then a single description sentence covering them.

2. **Activation test.** Using the `react-expert` skill above, give Claude Code a task that should activate it ("refactor this component to extract a custom hook") and one that shouldn't ("write a Python script to parse a CSV"). Confirm the skill's guidance shows up only in the first.

3. **Find a contradiction.** Pick one of the 13 skills and one real CLAUDE.md from [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md). Is there a point where the project's CLAUDE.md should explicitly override the skill? Write that override.

4. **Compose two skills.** Design a task that should activate both `typescript-expert` and `testing-expert`. What does each contribute that the other doesn't?

5. **Build a 14th skill.** Pick a domain not covered (GraphQL, Rust, Kubernetes, Terraform, mobile/React Native). Write a complete `SKILL.md` following the structure above and save it to `.claude/skills/`.

---

[← Agents Masterclass](AGENTS_MASTERCLASS.md) · [Index](README.md) · [Next: Commands Masterclass →](COMMANDS_MASTERCLASS.md)
