---
description: Scaffold a new .claude/skills/<name>/SKILL.md following the project's skill structure
---

Create a new skill named `$1`.

The remainder of `$ARGUMENTS` after `$1` is the "when to use" description
(typically passed in quotes), e.g.:
`/create-skill graphql-expert "Use when designing or modifying GraphQL schemas/resolvers"`

1. Read `SKILLS_MASTERCLASS.md` to follow the established SKILL.md format.
2. Create `.claude/skills/$1/SKILL.md` with frontmatter:
   ```yaml
   ---
   name: $1
   description: <the when-to-use description provided>
   ---
   ```
3. Add the standard sections, with `[TODO]` placeholders where domain
   expertise is needed:
   - `## When to use this skill` — expand on the description
   - `## Core principles` — 3-4 numbered, `[TODO: fill in]`
   - `## Patterns` — 2-3 bullets, `[TODO: fill in]`
   - `## Anti-patterns` — 2-3 bullets, `[TODO: fill in]`
   - `## Checklist before finishing` — 4-6 checkboxes, `[TODO: fill in]`
4. If the skill name suggests an existing related skill (e.g.,
   `graphql-expert` is related to `nodejs-expert`/`typescript-expert`),
   note the relationship at the top of the file as a comment.
5. Tell the user the skill scaffold is ready and which sections need
   domain-specific content.
