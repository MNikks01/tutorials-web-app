# In-Memory FS (slim) — Sequence Diagrams

## mkdir /a/b/c

```mermaid
sequenceDiagram
    actor U
    participant FS
    U->>FS: mkdir("/a/b/c")
    loop walk components
      FS->>FS: create child if missing
    end
```

## ls /a

```mermaid
sequenceDiagram
    actor U
    participant FS
    U->>FS: ls("/a")
    FS->>FS: walk to node
    alt is file
      FS-->>U: [basename]
    else dir
      FS-->>U: sort(children keys)
    end
```
