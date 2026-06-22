# Excel — Sequence Diagrams

## 1. Set Cell + Recalc

```mermaid
sequenceDiagram
    actor U
    participant WB as Workbook
    participant DG as DepGraph
    participant CE as CalcEngine
    U->>WB: setCell("A1", "=B1+1")
    WB->>WB: parse formula → AST
    WB->>WB: extract refs: [B1]
    WB->>DG: update inputs of A1 = [B1]
    WB->>CE: evaluate(A1)
    CE->>CE: visit AST; resolve B1.value; compute
    CE-->>WB: 6
    Note over WB: B1's value changes too?
    WB->>DG: affected(B1) → [A1, ...]
    WB->>CE: recalc in topological order
```

## 2. Cycle Detection

```mermaid
sequenceDiagram
    actor U
    participant WB
    participant DG
    U->>WB: setCell("A1", "=B1"); setCell("B1", "=A1")
    WB->>DG: update
    WB->>DG: topological sort A1, B1
    DG-->>WB: cycle detected
    WB-->>U: B1 = #CIRCULAR!
```
