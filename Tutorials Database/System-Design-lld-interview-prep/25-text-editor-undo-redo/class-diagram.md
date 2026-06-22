# Text Editor Undo/Redo — Class Diagram

```mermaid
classDiagram
    class EditorEngine { -buf; -cursor; -history: HistoryStack; -grouper }
    class ICommand { <<interface>> +execute(engine) void; +undo(engine) void; +mergeWith(prev) ICommand? }
    class InsertCommand { -offset; -text }
    class DeleteCommand { -offset; -text }
    class CompositeCommand { -children[] }
    class HistoryStack {
      -undoStack: ICommand[]
      -redoStack: ICommand[]
      -capacity
      +push(cmd) void
      +undo(engine) void
      +redo(engine) void
    }
    class EditGrouper {
      -lastCmdTs
      -gapMs
      +shouldMerge(prev, next) bool
    }

    ICommand <|.. InsertCommand
    ICommand <|.. DeleteCommand
    ICommand <|.. CompositeCommand
    EditorEngine --> HistoryStack
    EditorEngine --> EditGrouper
    HistoryStack "1" o-- "*" ICommand
    CompositeCommand "1" o-- "*" ICommand
```
