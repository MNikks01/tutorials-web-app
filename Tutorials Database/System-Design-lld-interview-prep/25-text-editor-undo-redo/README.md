# Text Editor With Undo / Redo

> Companies: JetBrains, Microsoft, Adobe, Atlassian. Tests Command pattern and history stack semantics.

## 1. Problem Statement

Extend the text editor (#24) with undo and redo. Group keystrokes into logical undo-able actions; multi-level undo; redo until a new edit invalidates the redo stack.

## 2. Requirement Gathering

### Functional
- Undo / Redo single ops.
- Group typing bursts into one undo entry.
- After new edit, redo stack cleared.
- Configurable history size.

### Non-Functional
- Undo/redo O(1) amortized.
- Memory bounded.

### Extended
- Per-selection undo entries.
- Undo across saves.

### Out of scope
- Collaboration (next problem).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **EditorEngine** | (from #24) |
| **ICommand** | `execute()`, `undo()` |
| **InsertCommand**, **DeleteCommand** | Concrete commands |
| **CompositeCommand** | Groups multiple ops |
| **HistoryStack** | Undo stack + redo stack |
| **EditGrouper** | Decides when to start a new undo group |

## 5. Domain Model

Command pattern. Each edit creates a command pushed onto `undoStack`. `Redo` pops `redoStack`; new edit clears `redoStack`.

Grouping: same-kind successive ops within X ms or before navigation/selection change are merged into a CompositeCommand.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Trivial.

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Command** | Each edit |
| **Composite** | Grouped edits |
| **Memento** | Optional snapshot for atomic restore |
| **Strategy** | Grouper policy |

## 12. SOLID
Standard.

## 13. Concurrency
Single-threaded.

## 14. Scalability
History bounded; oldest commands discarded.

## 15. Reliability
Persist history with document for undo-across-saves.

## 16. Security
None special.

## 17. Extensibility
New edit types add new Commands.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Command stack | Snapshot per edit | Memory; commands carry only delta |
| Time-based grouping | Per-keystroke entries | UX expectation: 1 word ≈ 1 undo |
| Bounded history (e.g., 1000) | Unlimited | Memory |

## 19. Interview Discussion

**Q: How do you undo a delete?**
A: DeleteCommand stored deleted text + offset; undo reinserts.

**Q: How do you group typing?**
A: If last command is `InsertCommand` at adjacent position within 500 ms, append to it.

**Q: Why redo cleared on new edit?**
A: Maintains linear history. Branching history is more complex (tree).

**Q: Memory blowup with huge deletes?**
A: Limit history total memory; oldest discarded.

## 20. Evolution Roadmap

v1 — basic command stack. v2 — grouping. v3 — undo across saves. v4 — branching history (tree).

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Undo restores prior text.
- Redo reverts undo.
- New edit clears redo.
- Typing burst groups into one undo.
- Bounded history discards oldest.
