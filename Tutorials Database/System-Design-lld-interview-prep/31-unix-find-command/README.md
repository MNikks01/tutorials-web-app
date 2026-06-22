# Unix `find` Command

> Companies: Google, Amazon, Adobe, Bloomberg. Classic Composite + Specification pattern interview.

## 1. Problem Statement

Implement `find <path> <filters>...` over a file system tree: filter by name, size, type, mtime, depth; AND/OR/NOT composition; print or apply action.

## 2. Requirement Gathering

### Functional
- Filters: name glob, type (f/d/l), size (>N, <N, =N), mtime (last N days), depth (≥N, ≤N).
- Boolean composition.
- Action: print, count, execute callback.

### Non-Functional
- Stream results (don't buffer).
- O(tree size).

### Out of scope
- Optimization (parallel walk).

## 3. Capacity
Per-tree memory bounded.

## 4. Core Entities
- **IFilter** (Specification) with `matches(node, ctx)`.
- Composites: `AndFilter`, `OrFilter`, `NotFilter`.
- Concrete: `NameFilter`, `SizeFilter`, `TypeFilter`, `MtimeFilter`, `DepthFilter`.
- **FindEngine**: walks tree applying root filter.

## 5. Domain Model
Specification pattern. Each filter is composable. Tree walked via DFS.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagram
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
N/A.

## 11. Patterns
Composite, Specification, Visitor, Strategy (output sinks).

## 12. SOLID
Each filter SRP; OCP for adding filter types.

## 13. Concurrency
Single thread. Multi-thread variant uses bounded queue of subtrees.

## 14. Scalability
Tree size bound. For network FS, parallel descent.

## 15. Reliability
Skip-on-error policy configurable.

## 16. Security
Respect permissions.

## 17. Extensibility
New filter = new class.

## 18. Tradeoffs
Composite vs flat predicate list. Composite explicit.

## 19. Interview Discussion

**Q: How would you implement `-and -or -not`?**
A: Composite filters; left-to-right precedence with NOT highest.

**Q: How do you avoid loading the whole tree?**
A: Streaming generator over DFS; consumer pulls.

## 20. Roadmap
v1 → filters; v2 → composition; v3 → actions + xargs-like pipeline.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- `find . -name '*.txt'` matches.
- `find . -size +1k -mtime -7` AND filter.
- `! -type d` NOT filter.
