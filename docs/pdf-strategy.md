# PDF Strategy

> Companion to `content-strategy.md`. Covers the 23 PDFs in `Tutorials Database/`.

## Inventory

| Group                           | Count | Path                                                             | Relationship to Markdown                  |
| ------------------------------- | ----- | ---------------------------------------------------------------- | ----------------------------------------- |
| Frontier LLM curriculum exports | 21    | `LLMs-and-Models-frontier-llm-curriculum/pdf/part-NN-*.pdf`      | **1:1 export** of the sibling `.md` parts |
| Data Science research report    | 1     | `Data Science MTech Projects/…Research_Report.pdf`               | **PDF-native** (no Markdown source)       |
| AI Tools & Agents database      | 1     | `AI Tools and Agents List/AI_Tools_and_Agents_Database_2026.pdf` | **PDF-native** (no Markdown source)       |

## Decision per group

### 1. Curriculum exports (21) → **downloadable assets, not pages**

The Markdown parts are the canonical readable content (already registered). The PDFs are
print/offline copies.

- **Serve:** render the Markdown `Page` as the web page.
- **Offer:** attach each PDF as a `Download` on its corresponding page (free = single page;
  premium = whole-category bundle, matching the existing entitlement model).
- **Do not** convert PDF→Markdown (the Markdown already exists; conversion would create drift).
- **Storage:** upload to S3 under `downloads/llm-curriculum/part-NN.pdf`; record a `Download`
  row keyed to the `Page`.

### 2. PDF-native reports (2) → **convert + keep original**

These have no Markdown twin and hold real content.

- **Convert** to Markdown for reading/search/SEO/AI-discoverability (so they're first-class).
  Use a text extractor (e.g. `pdf-parse` / `pdftotext`) in an **offline, one-time** script —
  not at request time. Review the output (tables/figures degrade).
- **Keep** the original PDF as the downloadable artifact (figures/layout matter for a research
  report).
- The AI Tools database PDF should additionally be parsed into structured `AiTool` rows where
  feasible.

## Why not "all PDFs as pages" or "all PDFs as downloads only"

- **All as pages:** the 2 native PDFs lose fidelity (figures/tables), and you'd be parsing at
  runtime — slow and fragile.
- **All as downloads only:** the 2 native PDFs would be invisible to search, SEO, and AI
  discovery — a real content loss, since 1 of them is unique research.

So: **exports → download; native → convert-for-reading + keep-for-download.**

## Pipeline (to implement in the importer PR)

```
content/registry.json (pdfs[])
        │
        ├─ exports ──▶ upload S3 ──▶ Download row linked to matching Page
        │
        └─ native  ──▶ pdftotext ──▶ review ──▶ Page (mdx) + Download row (original)
```

PDF text extraction is intentionally **excluded from `ingest.mjs`** (zero-dependency, fast,
deterministic). It belongs in a separate, reviewed conversion step because extraction quality
needs human eyes.

## Security / entitlements

- Never serve PDFs from a public bucket path directly; use **signed URLs** gated by
  `canDownloadBundle` / `canReadPremium` (existing helpers).
- Single-page PDF download = free tier; category/bundle = premium (matches current model).
