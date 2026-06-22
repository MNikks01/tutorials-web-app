# Google Docs — Class Diagram

```mermaid
classDiagram
    class Document {
      -id; -ownerId; -version; -content
      -aclList; -snapshots[]
      +apply(op)
    }
    class Op {
      -type: INS|DEL|FORMAT
      -offset; -text?; -length?; -attrs?
      -authorId; -baseVersion; -clientOpId
    }
    class IOT {
      <<interface>>
      +transform(opA, opB) [Op, Op]
    }
    class TextOT
    class FormatOT
    class DocumentSession {
      -docId; -userId; -ws
      +sendLocal(op); receiveServer(op)
    }
    class PresenceManager { +pushCursor(doc, user, offset) void }
    class Snapshot { -version; -content }
    class Comment { -id; -anchorStart; -anchorEnd; -threadId; -authorId; -text }
    class Permission { -userId; -role }
    class CollaborationServer { +acceptOp(op) Op; +subscribe(docId, ws) }

    Document "1" o-- "*" Snapshot
    Document "1" o-- "*" Comment
    Document "1" o-- "*" Permission
    DocumentSession --> Document
    CollaborationServer --> IOT
    CollaborationServer --> PresenceManager
    IOT <|.. TextOT
    IOT <|.. FormatOT
```
