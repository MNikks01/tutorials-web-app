# Prompt: Write Docs

Adopt `agents/docs-writer.md`.

## Decide the doc type

- **Platform content** (a doc page/guide/blog post in the product) → MDX with full frontmatter.
- **Internal docs** (`project/*`, `memory/*`, READMEs) → keep source-of-truth accurate.

## Platform content checklist

- Frontmatter: `title, slug, summary, category, tags, isPremium, seo{title,description,og}`.
- Structure: intro (what + why) → prerequisites → task-oriented sections → next steps.
- Sequential headings (no skipped levels); accurate TOC; realistic, **tested** code samples.
- Use shared MDX components: `<Callout>`, `<Tabs>`, `<Steps>`, `<CodeBlock>`. Alt text on images.
- Set reading time + difficulty. Add canonical + OG metadata. Cross-link related docs.

## Style

Short sentences, active voice, second person ("you"), define jargon on first use, scannable.
Calm + clear — matches the reading-first product. Consistent terminology (glossary).

## Internal docs duty

When a feature lands, update affected `project/*`, add a `memory/changelog.md` entry, and an
ADR in `memory/decisions.md` if a decision was made.

## Verify

Links valid, samples run, frontmatter complete, renders cleanly in both themes, a11y-clean.
