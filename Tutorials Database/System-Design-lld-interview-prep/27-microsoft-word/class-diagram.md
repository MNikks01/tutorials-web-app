# Microsoft Word — Class Diagram

```mermaid
classDiagram
    class Document { -id; -sections[]; -styles; -trackedChanges[] }
    class Section { -pageSize; -headers; -footers; -children[] }
    class IBlock { <<interface>> }
    class Paragraph { -styleId; -runs[]; -alignment; -indent }
    class Run { -text; -attrs: CharAttrs }
    class List { -ordered; -items[] }
    class Table { -rows[]; -columnWidths }
    class TableCell { -children[] }
    class Inline { <<interface>> }
    class InlineImage { -src; -width; -height }
    class EmbeddedObject { -mime; -data }
    class CharAttrs { -bold; -italic; -underline; -color; -font; -size }
    class Style { -id; -basedOn?; -charAttrs; -paragraphAttrs }
    class TrackedChange { -id; -type; -range; -authorId; -ts }
    class Comment { -id; -range; -threadId; -text }
    class IRenderer { <<interface>> +render(doc) Layout }
    class IPersistenceAdapter { <<interface>> +load(bytes) Document; +save(doc) bytes }
    class DocxAdapter

    Document "1" o-- "*" Section
    Section "1" o-- "*" IBlock
    Paragraph ..|> IBlock
    Table ..|> IBlock
    List ..|> IBlock
    Paragraph "1" *-- "*" Run
    Run --> CharAttrs
    Table "1" *-- "*" TableCell
    TableCell "1" o-- "*" IBlock
    Document "1" o-- "*" Style
    Document "1" o-- "*" TrackedChange
    Document "1" o-- "*" Comment
    IPersistenceAdapter <|.. DocxAdapter
```
