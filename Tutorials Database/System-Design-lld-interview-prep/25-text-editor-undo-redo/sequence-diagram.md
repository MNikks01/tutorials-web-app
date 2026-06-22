# Undo/Redo — Sequence Diagrams

## 1. Insert + Grouped Typing

```mermaid
sequenceDiagram
    actor U
    participant E as Editor
    U->>E: type 'h'
    E->>E: push InsertCommand("h")
    U->>E: type 'i'
    E->>E: shouldMerge? yes
    E->>E: replace top with InsertCommand("hi")
    U->>E: type ' '
    E->>E: shouldMerge? (boundary char) → new entry
    E->>E: push InsertCommand(" ")
```

## 2. Undo / Redo

```mermaid
sequenceDiagram
    actor U
    participant E
    U->>E: Ctrl+Z
    E->>E: pop undo
    E->>E: cmd.undo(engine)
    E->>E: push to redo
    U->>E: Ctrl+Shift+Z
    E->>E: pop redo
    E->>E: cmd.execute(engine)
    E->>E: push to undo
```

## 3. New Edit Clears Redo

```mermaid
sequenceDiagram
    actor U
    participant E
    U->>E: type 'x' (new edit after undo)
    E->>E: redoStack.clear()
    E->>E: push new command
```
