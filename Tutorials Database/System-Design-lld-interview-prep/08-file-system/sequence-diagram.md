# File System — Sequence Diagrams

## 1. Read a File

```mermaid
sequenceDiagram
    actor Caller
    participant FS as FileSystem
    participant Res as PathResolver
    participant Perm as PermissionChecker
    participant Node as FileInode

    Caller->>FS: read("/var/log/app.log", user)
    FS->>Res: resolve("/var/log/app.log", user)
    Res->>Res: split into components: ["var","log","app.log"]
    loop for each component
        Res->>Perm: check(parentDir, EXECUTE, user)
        Perm-->>Res: ok
        Res->>Res: parentDir.get(comp) → next inode
    end
    Res-->>FS: target = FileInode
    FS->>Perm: check(target, READ, user)
    Perm-->>FS: ok
    FS->>Node: read(0, size)
    Node-->>FS: bytes
    FS-->>Caller: bytes
```

## 2. Write with Locking

```mermaid
sequenceDiagram
    actor Caller
    participant FS
    participant Lock as RWLock
    participant Node as FileInode

    Caller->>FS: write("/path/file", data, user)
    FS->>FS: resolve + permission check
    FS->>Lock: acquireWrite(node)
    alt acquired
        FS->>Node: write(data)
        FS->>Lock: releaseWrite(node)
        FS-->>Caller: ok
    end
```

## 3. Hard Link

```mermaid
sequenceDiagram
    actor Caller
    participant FS
    participant DirA as Source dir
    participant DirB as Dest dir
    participant N as FileInode
    Caller->>FS: link("/a/file", "/b/file", user)
    FS->>FS: resolve src → N
    FS->>DirA: existing entry stays
    FS->>DirB: add entry name -> N
    FS->>N: nlink += 1
    FS-->>Caller: ok
```

After: `/a/file` and `/b/file` are two names for the same inode.

## 4. Unlink and Refcount

```mermaid
sequenceDiagram
    actor Caller
    participant FS
    participant Dir
    participant N as Inode
    Caller->>FS: unlink("/a/file", user)
    FS->>Dir: remove("file")
    FS->>N: nlink -= 1
    alt nlink == 0
        FS->>N: free
    else nlink > 0
        Note over N: content survives; other names still resolve
    end
    FS-->>Caller: ok
```

## 5. Symlink Resolution

```mermaid
sequenceDiagram
    participant Res
    participant Node as SymlinkInode
    participant Target as FileInode

    Res->>Node: encountered during resolve
    alt depth < 40
        Res->>Res: resolve(target string, user, depth+1)
    else
        Res-->>Caller: ELOOP
    end
```

## 6. Find (Glob)

```mermaid
sequenceDiagram
    actor Caller
    participant FS
    participant V as FindVisitor

    Caller->>FS: find("/", "*.txt", user)
    FS->>V: walk(root)
    loop DFS
        V->>V: visitDir / visitFile
        V->>V: if name matches glob → add to results
    end
    V-->>FS: matches[]
    FS-->>Caller: matches[]
```

## 7. Concurrent Readers + Writer

```mermaid
sequenceDiagram
    actor R1
    actor R2
    actor W
    participant Lock
    par
        R1->>Lock: acquireRead → granted
    and
        R2->>Lock: acquireRead → granted
    end
    W->>Lock: acquireWrite → blocked until readers release
    R1->>Lock: release
    R2->>Lock: release
    Lock-->>W: granted
    W->>Lock: release
```
