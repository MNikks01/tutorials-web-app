# Microsoft Word (Document Editor)

> Companies: Microsoft, Adobe, Apple, Atlassian (Confluence). Extends text editor with rich formatting, paragraphs, styles, tables, images.

## 1. Problem Statement

A WYSIWYG editor with paragraph + character formatting, styles, lists, tables, images, embedded objects, sections, headers/footers, page layout. Save/load .docx (zip + XML).

## 2. Requirement Gathering

### Functional
- Rich text: bold/italic/color/font.
- Paragraph formatting: alignment, line-height, indent.
- Styles (Heading 1/2/3, body).
- Lists (ordered/unordered, nested).
- Tables (cells, rows, merging).
- Images + embedded objects.
- Find/replace with formatting.
- Track changes + comments.
- .docx save/load.

### Non-Functional
- Open 100-page doc in < 1s.
- Type latency < 16ms (60fps).
- Memory bounded.

### Extended
- Mail merge.
- Macros.
- Co-authoring (#26).

### Out of scope
- Print/PDF rendering details.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Document** | Root |
| **Section** | Page layout group |
| **Paragraph** | Block with style |
| **Run** | Contiguous chars with same formatting |
| **Style** | Named formatting (paragraph + character) |
| **List** | Ordered/unordered |
| **Table** | Grid of cells |
| **InlineImage / EmbeddedObject** | Media |
| **TrackedChange** | Pending revision |
| **Comment** | Range-anchored |

## 5. Domain Model

Document is a tree: Sections → Paragraphs → Runs (with optional Inlines for images/tables). Styles applied by name; resolved at render.

Tables are paragraphs inside cells inside rows inside tables.

Track changes are a side log; render decides whether to show.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Composite** | Document tree |
| **Strategy** | Style resolver, layout engine |
| **Visitor** | Render, search, save-to-xml |
| **Decorator** | Tracked changes overlay |
| **Memento** | Snapshots |
| **Command** | Edits + undo (reuses #25) |
| **Adapter** | .docx zip+xml IO |

## 12. SOLID
Standard.

## 13. Concurrency
- Single-user; undo/redo from #25.
- Co-authoring → switch to #26 OT engine.

## 14. Scalability
Per-document file size bounded; client-side rendering.

## 15. Reliability
Autosave every N seconds; recovery.

## 16. Security
Macro sandboxing; document encryption.

## 17. Extensibility
- New inline types → extends Inline.
- New file formats → adapter.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Composite tree | Flat sequence | Tree mirrors document semantics; easier styling |
| Run granularity | Per-char | Run keeps memory bounded for long runs of same formatting |
| Separate tracked-changes log | Inline markup | Side log allows toggling display |

## 19. Interview Discussion

**Q: How do you store formatting?**
A: Runs with attributes. Identical-attribute neighbors merged on edit.

**Q: Find with formatting?**
A: Search tree; filter runs matching attribute predicate.

**Q: Tables performance?**
A: Each cell is a mini-document; lazy layout.

## 20. Evolution Roadmap

v1 — paragraphs + runs + simple styles. v2 — lists, tables, images. v3 — track changes, comments. v4 — co-authoring + macros.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Bold inside paragraph creates run split.
- Style change propagates render.
- Track changes can be accepted/rejected.
- Save/load roundtrip .docx.
