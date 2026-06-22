# File System — Class Diagram

```mermaid
classDiagram
    class Inode {
      <<abstract>>
      -id; -ownerUid; -groupGid; -mode (rwxrwxrwx); -ctime; -mtime; -atime; -nlink
      +canRead(uid, gid) bool
      +canWrite(uid, gid) bool
      +canExecute(uid, gid) bool
    }
    class FileInode {
      -content: Buffer
      +read(off, len) Buffer
      +write(off, data) void
      +append(data) void
      +size() int
    }
    class DirectoryInode {
      -entries: Map~string, Inode~
      +list() string[]
      +add(name, inode) void
      +remove(name) void
      +get(name) Inode
    }
    class SymlinkInode {
      -target: string
    }
    class PathResolver {
      +resolve(path, user, opts) Inode
    }
    class IPermissionChecker { <<interface>> +check(inode, op, user) bool }
    class UnixPermChecker
    class AclPermChecker
    class FileSystem {
      -root: DirectoryInode
      -resolver: PathResolver
      -checker: IPermissionChecker
      +mkdir(path, mode, user) void
      +touch(path, mode, user) FileInode
      +write(path, data, user) void
      +read(path, user) Buffer
      +ls(path, user) string[]
      +unlink(path, user) void
      +symlink(target, link, user) void
      +link(src, dst, user) void
      +mv(src, dst, user) void
      +chmod(path, mode, user) void
      +chown(path, uid, gid, user) void
      +find(path, pattern, user) string[]
    }
    class InodeVisitor { <<interface>> +visitFile(f) void; +visitDir(d) void; +visitSymlink(s) void }
    class DuVisitor
    class FindVisitor
    class User { -uid; -gid; -groups }

    Inode <|-- FileInode
    Inode <|-- DirectoryInode
    Inode <|-- SymlinkInode
    DirectoryInode "1" o-- "*" Inode
    FileSystem "1" *-- "1" DirectoryInode : root
    FileSystem --> PathResolver
    FileSystem --> IPermissionChecker
    IPermissionChecker <|.. UnixPermChecker
    IPermissionChecker <|.. AclPermChecker
    InodeVisitor <|.. DuVisitor
    InodeVisitor <|.. FindVisitor
    PathResolver ..> Inode
```

## Explanation

- **Composite**: `DirectoryInode` contains a map of children, each being an `Inode`. Visitors can walk the tree uniformly.
- **Hard links**: directory entries map `name → Inode`. Two directories can map to the same inode (`nlink > 1`). `unlink` decrements `nlink` and frees the inode at zero.
- **Symlinks** are inodes that hold a target path; `PathResolver` recurses, capped by depth.
- **Permissions** delegate to a strategy: `UnixPermChecker` for classic rwx, `AclPermChecker` for fine-grained ACLs. Swappable.

### Relationships

- Composition: `FileSystem *-- DirectoryInode` (the root).
- Aggregation: `DirectoryInode o-- Inode`. Children may live elsewhere (hard links).
- Inheritance: file/dir/symlink extend `Inode`.
- Dependency: `FileSystem ..> PathResolver`, `..> IPermissionChecker`.

### Why this shape

The base `Inode` keeps metadata uniform — every node has owner, group, mode, mtime. Specialization sits in subclasses. Visitor lets new tree operations (size totals, search, integrity check) compose without modifying inode classes.
