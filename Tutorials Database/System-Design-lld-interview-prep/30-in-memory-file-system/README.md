# In-Memory File System (Slim Variant)

> Variant of `08-file-system` focused on the in-memory implementation with minimal API. Companies: Google, Meta, LeetCode #588-style.

Refer to `08-file-system` for the full design; this folder records the explicit "in-memory only" subset interview problem.

## 1. Problem Statement

Implement an in-memory FS with `mkdir`, `addContentToFile`, `readContentFromFile`, `ls`. (Classic LeetCode 588.)

## 2. Requirements

### Functional
- `ls(path)` returns directory listing OR `[fileName]` if path is a file.
- `mkdir(path)` creates path including parents.
- `addContentToFile(path, content)` appends; creates if absent.
- `readContentFromFile(path)` returns content.

### Non-Functional
- O(path-length) per op.

## 3. Capacity
See `08-file-system/capacity-estimation.md`.

## 4. Core Entities

- **TrieNode** — represents both file and dir; `children: Map<name, TrieNode>`; optional `content: string`.

## 5. Domain Model

Trie of names; `isFile` flag implied by `content !== undefined`.

## 6. Class Diagram

See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
In-memory.

## 11. Design Patterns
Composite (trie).

## 12. SOLID
Standard.

## 13. Concurrency
Per-node RWLock for multi-threaded variant.

## 14. Scalability
Bounded by memory.

## 15. Reliability
N/A for the LeetCode form.

## 16. Security
N/A.

## 17. Extensibility
Promote to full FS (#08).

## 18. Tradeoffs
Single trie vs separate file/dir classes. Single trie is simpler for the LeetCode form; multi-class is cleaner for production.

## 19. Interview Discussion

**Q: ls on a file?**
A: Return list with the file's basename only.

**Q: addContentToFile on missing path?**
A: Create file (and parents if needed).

**Q: ls returns sorted?**
A: Yes — lexicographic.

## 20. Roadmap
Trivially extends to permissions, symlinks → see `08-file-system`.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
LeetCode 588 examples.
