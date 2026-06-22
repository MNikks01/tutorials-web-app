# Text Editor (in-memory)

> Companies: Microsoft, Adobe, JetBrains. Tests buffer data structures and edit operations.

## 1. Problem Statement

Implement an in-memory text editor: insert/delete characters and ranges, move cursor, select, copy/paste, line iteration, find, save/load.

## 2. Requirement Gathering

### Functional
- Cursor (line, col).
- Insert character + string at cursor.
- Delete character / range.
- Selection (anchor + cursor).
- Copy/paste.
- Find (literal + regex).
- Iterate lines.
- Length, character access.

### Non-Functional
- Insert/delete amortized O(log n).
- Memory ~ O(content size + small overhead).

### Extended
- Multiple cursors.
- Folding / wrap.
- Syntax highlighting (out of scope).

### Out of scope
- Rendering / GUI.
- Undo/redo (covered in #25).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Buffer** | Backing structure (Gap Buffer / Rope / Piece Table) |
| **Cursor** | (line, col) or absolute offset |
| **Selection** | (anchor, cursor) |
| **Clipboard** | Last copied text |
| **EditorEngine** | Public API |
| **LineIndex** | Maps line → offset; reset on edit |

## 5. Domain Model

Three classic buffer choices:
- **Gap Buffer**: simple, fast inserts at cursor; bad random access.
- **Rope (balanced tree of strings)**: O(log n) for everything; complex.
- **Piece Table**: append-only original + add buffer + ordered piece list; basis of VSCode, Word. Best for editing huge docs.

We model **Piece Table** as the default.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Trivial (mostly stateless apart from edits).

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md). (Not applicable directly; covers persistent variants.)

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | `IBuffer` (GapBuffer/Rope/PieceTable) |
| **Iterator** | Line iterator |
| **Command** | Each edit = command (used heavily in #25) |
| **Observer** | Selection-change events for rendering |
| **Composite** | Piece list |

## 12. SOLID
EditorEngine depends on `IBuffer`; swap buffers freely.

## 13. Concurrency
Single-threaded in-process. Web editors use web workers + diffs.

## 14. Scalability
Per-document buffer; documents independent.

## 15. Reliability
Periodic snapshot + journal of edits.

## 16. Security
Sanitize on save; clipboard scoped to document.

## 17. Extensibility
Multiple cursors → list of `Cursor`. Plugin commands → register on engine.

## 18. Tradeoffs

| Buffer | Pros | Cons |
|---|---|---|
| Gap Buffer | Trivial; fast at cursor | Bad jumping around |
| Rope | All ops O(log n); great for huge docs | Complex |
| Piece Table | O(log n) edits; append-only original = fast loads + simple undo log | Random char access slower |

VSCode uses **Piece Tree** (Piece Table + red-black tree of pieces).

## 19. Interview Discussion

**Q: Why piece table?**
A: Original file mmapped; edits go to "add" buffer; pieces reference offsets. Append-only nature simplifies undo (just shift piece list).

**Q: How do you compute line N's offset?**
A: Maintain per-piece line counts; sum prefix; descend tree.

**Q: Find with regex?**
A: Linearize buffer (lazy iterator), feed regex engine.

## 20. Evolution Roadmap

v1 — gap buffer. v2 — piece table. v3 — piece tree with red-black tree. v4 — multi-cursor + CRDT for collaboration (→ Google Docs in #26).

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Insert at start/middle/end correct.
- Delete range correct.
- Line iteration matches expected.
- Find returns correct positions.
