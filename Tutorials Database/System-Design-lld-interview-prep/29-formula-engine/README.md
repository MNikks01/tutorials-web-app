# Formula Engine

> Companies: Microsoft Excel team, Anthropic, Tableau, Looker, dbt. Standalone parser+evaluator for spreadsheet-style formulas.

## 1. Problem Statement

Parse and evaluate spreadsheet-style formula expressions: numbers, strings, booleans, arithmetic, comparisons, logical ops, cell refs, ranges, function calls (SUM, IF, AVERAGE, ...).

## 2. Requirement Gathering

### Functional
- Lexer + parser → AST.
- Eval AST with context (cell values, named ranges).
- Built-in functions; user-defined functions.
- Error types: #DIV/0!, #VALUE!, #REF!, #NAME?, #CIRCULAR!, #N/A.
- Type coercion compatible with Excel semantics.

### Non-Functional
- Evaluation pure function of inputs.
- 100K eval/sec/core.

### Out of scope
- Cell storage (handled in #28).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Token** | Lexer output |
| **Node** | AST node (Literal, Ref, BinaryOp, FunctionCall) |
| **Parser** | Pratt or recursive-descent |
| **Evaluator** | Visitor that returns Value |
| **FunctionRegistry** | name → IFunction |
| **EvalContext** | cellValue(addr), namedRange(name) |
| **IFunction** | (args, ctx) → value |

## 5. Domain Model

Standard interpreter pipeline. AST nodes implement an `eval(ctx)` method via Visitor or polymorphism. Function library registered separately for extensibility.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
N/A — pure library.

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Interpreter** | AST evaluation |
| **Composite** | AST tree |
| **Visitor** | Print / analyze / serialize |
| **Strategy** | Function registry per workbook |
| **Factory** | Token → AST node |

## 12. SOLID
Standard.

## 13. Concurrency
Evaluation pure; multi-threaded safe.

## 14. Scalability
Stateless evaluators; horizontal scale.

## 15. Reliability
Defensive coding; errors as values not exceptions for cell math.

## 16. Security
- Sandbox UDFs.
- Recursion depth limit.

## 17. Extensibility
New functions plug in via registry.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Errors as values | Throws | Excel semantics; chained ops short-circuit |
| Pratt parser | Recursive descent | Easier precedence handling |

## 19. Interview Discussion

**Q: How do you handle operator precedence?**
A: Pratt parser with binding powers.

**Q: How does VLOOKUP work?**
A: Function takes (key, range, columnIndex, [approxMatch]); evaluates range to 2D array; finds key.

**Q: Recursive formula?**
A: Engine doesn't manage cell deps (caller's job). It just evaluates a single AST.

## 20. Evolution Roadmap

v1 — arithmetic + cell refs.
v2 — comparisons, logical, IF, AND/OR.
v3 — text functions (CONCAT, MID, FIND).
v4 — lookup functions, lambdas, custom UDFs.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Tokenize and parse `(1+2)*3` → BinaryOp tree.
- Eval correctly.
- IF short-circuits.
- VLOOKUP returns correct value.
- Errors propagate (1+#DIV/0! → #DIV/0!).
