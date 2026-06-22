# In-Memory FS (slim) — Class Diagram

```mermaid
classDiagram
    class TrieNode { -children: Map~string, TrieNode~; -content?: string }
    class FileSystem {
      -root: TrieNode
      +ls(path) string[]
      +mkdir(path) void
      +addContentToFile(path, content) void
      +readContentFromFile(path) string
    }
    FileSystem --> TrieNode
```

(See `08-file-system/class-diagram.md` for the full Inode model.)
