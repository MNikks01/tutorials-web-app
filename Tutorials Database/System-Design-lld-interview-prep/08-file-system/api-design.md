# File System — API Design

This problem is typically an in-process library, not a REST surface. But interviewers often ask "what would the HTTP API look like?" so we cover both.

## Library Interface (TypeScript)

```typescript
interface FileSystemAPI {
  mkdir(path: string, mode?: number, user?: User): void;
  touch(path: string, mode?: number, user?: User): void;
  write(path: string, data: Buffer | string, user?: User): void;
  append(path: string, data: Buffer | string, user?: User): void;
  read(path: string, user?: User): Buffer;
  ls(path: string, user?: User): { name: string; type: 'file'|'dir'|'symlink'; size: number; mode: number }[];
  unlink(path: string, user?: User): void;       // remove file or symlink
  rmdir(path: string, user?: User): void;        // empty dir only
  rmrf(path: string, user?: User): void;         // recursive
  mv(src: string, dst: string, user?: User): void;
  cp(src: string, dst: string, user?: User): void;
  symlink(target: string, link: string, user?: User): void;
  link(src: string, dst: string, user?: User): void;  // hard link
  chmod(path: string, mode: number, user?: User): void;
  chown(path: string, uid: number, gid: number, user?: User): void;
  find(root: string, pattern: string, user?: User): string[];
  stat(path: string, user?: User): { size: number; mode: number; uid: number; gid: number; nlink: number; mtime: Date };
}
```

## Error Codes

| Code | Meaning |
|---|---|
| `ENOENT` | Path does not exist |
| `EEXIST` | Path already exists |
| `ENOTDIR` | Component in path is not a directory |
| `EISDIR` | Target is a directory (when file expected) |
| `EACCES` | Permission denied |
| `ELOOP` | Too many symlink levels |
| `ENOTEMPTY` | rmdir on non-empty directory |
| `EROFS` | Read-only file system |
| `EBUSY` | Resource in use |

---

## REST Surface (optional, networked variant)

Base URL: `https://api.fs.example.com/v1`

### POST /nodes
Create file or directory.

```json
{ "path":"/projects/foo/notes.md", "type":"FILE", "mode":420, "content":"..." }
```

### GET /nodes?path=...
Stat or read (return content if `?content=true`).

### PATCH /nodes?path=...
Update content (file), or rename.

### DELETE /nodes?path=...
Unlink / rmrf based on `?recursive=true`.

### POST /links
Create symlink (`{from,to,kind:"SYMLINK"}`) or hard link.

### GET /search?root=...&pattern=...
Glob search.

### Auth
Bearer JWT with `uid`/`gid` claims. Mutating endpoints require permission check on every path component.

### Rate Limits
- 50 rps per user for reads
- 10 rps per user for writes

## Validation

- Paths must start with `/`, be < 4096 chars, components < 256 chars.
- `mode` in [0, 0o777].
- Reject paths containing null bytes.
