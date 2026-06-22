# Unix find — Sequence Diagram

```mermaid
sequenceDiagram
    actor U
    participant Eng as FindEngine
    participant Tree
    participant F as Filter (composite)
    U->>Eng: walk('/start')
    loop DFS over Tree
      Eng->>F: matches(node, ctx)
      alt match
        Eng->>Sink: emit(path)
      end
      Eng->>Tree: descend if dir
    end
```
