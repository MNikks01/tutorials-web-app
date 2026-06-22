# Text Editor — Sequence Diagrams

## 1. Insert Text

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant Buffer as PieceTable
    U->>Engine: insert("hello", at=cursor)
    Engine->>Buffer: append "hello" to add-buffer
    Engine->>Buffer: split piece at cursor; insert new piece referencing add-buffer
    Engine->>Engine: cursor += len("hello")
```

## 2. Delete Range

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant Buffer
    U->>Engine: deleteRange(start, end)
    Engine->>Buffer: split pieces at start and end; remove pieces in between; adjust head/tail piece offsets
    Engine->>Engine: cursor = start
```

## 3. Line Iteration

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant Buffer
    U->>Engine: for each line
    Engine->>Buffer: walk pieces; emit chunks split at \n
    Engine-->>U: line strings
```

## 4. Find

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant Buffer
    U->>Engine: find(/needle/)
    Engine->>Buffer: lazy substring iterator
    Engine->>Engine: regex against chunks
    Engine-->>U: positions
```
