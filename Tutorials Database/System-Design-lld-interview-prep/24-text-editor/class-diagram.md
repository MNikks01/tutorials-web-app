# Text Editor — Class Diagram

```mermaid
classDiagram
    class EditorEngine {
      -buffer: IBuffer
      -cursor: Cursor
      -selection?: Selection
      -clipboard: string
      +insert(text) void
      +deleteRange(range) void
      +moveCursor(delta) void
      +select(start, end) void
      +copy(); paste()
      +find(pattern) Position[]
      +lines() Iterator
    }
    class IBuffer { <<interface>> +insert(offset, text); +delete(offset, len); +charAt(offset); +length(); +substring(off, len); +lineCount(); +offsetOf(line, col) }
    class GapBuffer
    class PieceTable {
      -original: string
      -add: string
      -pieces: Piece[]
    }
    class Piece { -source: ORIGINAL|ADD; -offset; -length; -lineCounts }
    class RopeNode { -left; -right; -weight; -text? }
    class Cursor { -offset }
    class Selection { -anchor; -cursor }

    EditorEngine --> IBuffer
    IBuffer <|.. GapBuffer
    IBuffer <|.. PieceTable
    IBuffer <|.. RopeNode
    PieceTable "1" o-- "*" Piece
```
