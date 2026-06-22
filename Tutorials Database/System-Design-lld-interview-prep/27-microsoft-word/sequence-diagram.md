# Microsoft Word — Sequence Diagrams

## 1. Apply Bold to Selection

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant P as Paragraph
    U->>Engine: bold (sel=10..20)
    Engine->>P: split runs at 10 and 20
    Engine->>P: middle run.bold = true
    Engine->>P: merge identical neighbors
    Engine-->>U: rerender
```

## 2. Insert Table

```mermaid
sequenceDiagram
    actor U
    participant Engine
    U->>Engine: insertTable(rows=3, cols=4)
    Engine->>Engine: build Table with 12 empty TableCells, each containing empty Paragraph
    Engine->>Engine: insert as IBlock at cursor's paragraph boundary
```

## 3. Save to .docx

```mermaid
sequenceDiagram
    actor U
    participant Engine
    participant Adapter as DocxAdapter
    U->>Engine: save()
    Engine->>Adapter: save(document)
    Adapter->>Adapter: serialize tree to OOXML
    Adapter->>Adapter: zip with content_types + relationships
    Adapter-->>U: .docx bytes
```
