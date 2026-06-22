# Excel Spreadsheet

> Companies: Microsoft, Google, Anthropic, Atlassian. Tests sparse storage + dependency graph + formula recalc.

## 1. Problem Statement

A workbook with multiple sheets. Each sheet is an arbitrarily large grid of cells. Cells contain values (number/string/bool) or formulas referencing other cells. When a cell updates, dependents must recalc.

## 2. Requirement Gathering

### Functional
- Cells: value, formula, format.
- Multiple sheets per workbook.
- Cross-sheet references.
- Recalculation on change.
- Cycle detection.
- Functions (SUM, IF, VLOOKUP, etc.).
- Named ranges.
- Cut/copy/paste.

### Non-Functional
- Sparse storage (most cells empty).
- Recalc only affected cells.
- Open 1M cell sheet in < 2s.

### Extended
- Pivot tables, charts.
- Macros (VBA).
- Real-time co-authoring.

### Out of scope
- Rendering.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Workbook** | Container of sheets |
| **Sheet** | Sparse cell map |
| **Cell** | Address + value + formula + format |
| **CellAddress** | (sheet, row, col) |
| **DependencyGraph** | cell → dependents |
| **Formula** | AST after parsing |
| **CalcEngine** | Topologically recalc |
| **NamedRange** | Alias for address range |
| **Function** | Built-ins (SUM, etc.) |

## 5. Domain Model

Sparse map: `Map<Address, Cell>`. Empty cells aren't stored.

Each cell with a formula has a list of **inputs**; we maintain a reverse-edge **dependents** map for triggering recalc.

On edit: compute affected closure (transitive dependents); topologically sort; recalc each.

Cycle = error (`#CIRCULAR!`).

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
| **Composite** | Formula AST |
| **Interpreter** | Eval AST |
| **Visitor** | Print, find references, dependency extraction |
| **Strategy** | Function library, recalc strategy (eager/lazy) |
| **Observer** | Dependency graph updates |
| **Command** | Edits + undo |

## 12. SOLID
Standard.

## 13. Concurrency
- Per-cell mutex.
- Recalc on single thread; UI thread separate.

## 14. Scalability
- Sparse map: O(non-empty cells) memory.
- Per-sheet partitioning into blocks for large sheets.

## 15. Reliability
- Snapshot + edit log.

## 16. Security
- Macro sandbox.

## 17. Extensibility
- New functions plug in.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Sparse map | Dense array | Memory; spreadsheets are mostly empty |
| Eager recalc | Lazy | Eager simpler; lazy can be huge optimization |
| Cycle = error | Allow iterative | Predictable; users expect error |

## 19. Interview Discussion

**Q: How do you recalc when A1 changes?**
A: Look up `dependents[A1]` recursively. Topologically sort. Eval in order.

**Q: How do you detect cycles?**
A: Cycle detection during topological sort.

**Q: Cut/Copy/Paste of formulas?**
A: Adjust relative refs by delta; absolute refs unchanged.

**Q: Large sheets?**
A: Partition into 256x256 blocks; only loaded ones in memory.

## 20. Evolution Roadmap

v1 — single sheet, basic functions, eager recalc.
v2 — cross-sheet refs, named ranges.
v3 — pivot, charts, macros.
v4 — collaboration.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Update A1=5; B1=A1+1 → B1=6.
- Cycle detection: A1=B1; B1=A1 → error.
- Cross-sheet ref recalcs.
- Cut+paste adjusts formulas.
