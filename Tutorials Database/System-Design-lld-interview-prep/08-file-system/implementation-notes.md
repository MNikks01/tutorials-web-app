# File System — Implementation Notes

## TypeScript

```typescript
export enum InodeType { FILE='FILE', DIR='DIR', SYMLINK='SYMLINK' }

export interface User { uid: number; gid: number; groups: number[]; }
export const ROOT_USER: User = { uid: 0, gid: 0, groups: [0] };

export class FsError extends Error { constructor(public code: string, msg?: string) { super(msg ?? code); } }
```

### Inode Hierarchy (Composite)

```typescript
export abstract class Inode {
  public readonly id: number;
  public ownerUid: number;
  public groupGid: number;
  public mode: number;     // 9-bit rwxrwxrwx (e.g., 0o755)
  public nlink = 1;
  public ctime = new Date(); public mtime = new Date(); public atime = new Date();
  public abstract type: InodeType;
  constructor(id: number, owner: User, mode: number) {
    this.id = id; this.ownerUid = owner.uid; this.groupGid = owner.gid; this.mode = mode;
  }

  canRead(user: User): boolean    { return this.bit(user, 0b100); }
  canWrite(user: User): boolean   { return this.bit(user, 0b010); }
  canExecute(user: User): boolean { return this.bit(user, 0b001); }

  private bit(user: User, bit: number): boolean {
    if (user.uid === 0) return true;
    if (user.uid === this.ownerUid) return Boolean(((this.mode >> 6) & 0b111) & bit);
    if (user.groups.includes(this.groupGid)) return Boolean(((this.mode >> 3) & 0b111) & bit);
    return Boolean((this.mode & 0b111) & bit);
  }
}

export class FileInode extends Inode {
  type = InodeType.FILE;
  private content: Buffer = Buffer.alloc(0);
  read(): Buffer { this.atime = new Date(); return Buffer.from(this.content); }
  write(data: Buffer): void { this.content = Buffer.from(data); this.mtime = new Date(); }
  append(data: Buffer): void { this.content = Buffer.concat([this.content, data]); this.mtime = new Date(); }
  size(): number { return this.content.length; }
}

export class DirectoryInode extends Inode {
  type = InodeType.DIR;
  private entries: Map<string, Inode> = new Map();
  list(): string[] { return [...this.entries.keys()].sort(); }
  add(name: string, inode: Inode): void {
    if (this.entries.has(name)) throw new FsError('EEXIST', name);
    this.entries.set(name, inode); inode.nlink++;
    this.mtime = new Date();
  }
  remove(name: string): Inode {
    const i = this.entries.get(name);
    if (!i) throw new FsError('ENOENT', name);
    this.entries.delete(name); i.nlink--;
    this.mtime = new Date();
    return i;
  }
  get(name: string): Inode | undefined { return this.entries.get(name); }
  isEmpty(): boolean { return this.entries.size === 0; }
}

export class SymlinkInode extends Inode {
  type = InodeType.SYMLINK;
  constructor(id: number, owner: User, public readonly target: string) { super(id, owner, 0o777); }
}
```

### Path Resolver

```typescript
const MAX_SYMLINK_DEPTH = 40;

export class PathResolver {
  constructor(private readonly root: DirectoryInode) {}

  resolve(absPath: string, user: User, depth = 0): Inode {
    if (depth > MAX_SYMLINK_DEPTH) throw new FsError('ELOOP', absPath);
    if (!absPath.startsWith('/')) throw new FsError('EINVAL', absPath);
    const parts = absPath.split('/').filter(Boolean);
    let cur: Inode = this.root;
    for (const part of parts) {
      if (cur.type !== InodeType.DIR) throw new FsError('ENOTDIR', absPath);
      if (!cur.canExecute(user)) throw new FsError('EACCES', absPath);
      const next = (cur as DirectoryInode).get(part);
      if (!next) throw new FsError('ENOENT', absPath);
      if (next.type === InodeType.SYMLINK) {
        cur = this.resolve((next as SymlinkInode).target, user, depth + 1);
      } else {
        cur = next;
      }
    }
    return cur;
  }

  resolveParent(absPath: string, user: User): { parent: DirectoryInode; name: string } {
    const parts = absPath.split('/').filter(Boolean);
    const name = parts.pop();
    if (name === undefined) throw new FsError('EINVAL', absPath);
    const parentPath = '/' + parts.join('/');
    const parent = this.resolve(parentPath, user);
    if (parent.type !== InodeType.DIR) throw new FsError('ENOTDIR', absPath);
    if (!parent.canExecute(user) || !parent.canWrite(user)) throw new FsError('EACCES', absPath);
    return { parent: parent as DirectoryInode, name };
  }
}
```

### FileSystem (RWLock omitted for brevity — see notes)

```typescript
export class FileSystem {
  private nextId = 1;
  private readonly root: DirectoryInode;
  private readonly resolver: PathResolver;

  constructor() {
    this.root = new DirectoryInode(this.nextId++, ROOT_USER, 0o755);
    this.resolver = new PathResolver(this.root);
  }

  mkdir(path: string, mode = 0o755, user: User = ROOT_USER): void {
    const { parent, name } = this.resolver.resolveParent(path, user);
    parent.add(name, new DirectoryInode(this.nextId++, user, mode));
  }

  touch(path: string, mode = 0o644, user: User = ROOT_USER): FileInode {
    const { parent, name } = this.resolver.resolveParent(path, user);
    const f = new FileInode(this.nextId++, user, mode);
    parent.add(name, f);
    return f;
  }

  write(path: string, data: Buffer | string, user: User = ROOT_USER): void {
    const node = this.resolver.resolve(path, user);
    if (node.type !== InodeType.FILE) throw new FsError('EISDIR', path);
    if (!node.canWrite(user)) throw new FsError('EACCES', path);
    (node as FileInode).write(typeof data === 'string' ? Buffer.from(data) : data);
  }

  read(path: string, user: User = ROOT_USER): Buffer {
    const node = this.resolver.resolve(path, user);
    if (node.type !== InodeType.FILE) throw new FsError('EISDIR', path);
    if (!node.canRead(user)) throw new FsError('EACCES', path);
    return (node as FileInode).read();
  }

  ls(path: string, user: User = ROOT_USER): string[] {
    const node = this.resolver.resolve(path, user);
    if (node.type !== InodeType.DIR) throw new FsError('ENOTDIR', path);
    if (!node.canRead(user)) throw new FsError('EACCES', path);
    return (node as DirectoryInode).list();
  }

  unlink(path: string, user: User = ROOT_USER): void {
    const { parent, name } = this.resolver.resolveParent(path, user);
    const removed = parent.remove(name);
    // refcount handled in remove(); freeing handled by GC when nlink hits 0
  }

  link(srcPath: string, dstPath: string, user: User = ROOT_USER): void {
    const src = this.resolver.resolve(srcPath, user);
    if (src.type === InodeType.DIR) throw new FsError('EPERM', 'cannot hard-link directories');
    const { parent, name } = this.resolver.resolveParent(dstPath, user);
    parent.add(name, src);  // nlink incremented
  }

  symlink(target: string, linkPath: string, user: User = ROOT_USER): void {
    const { parent, name } = this.resolver.resolveParent(linkPath, user);
    parent.add(name, new SymlinkInode(this.nextId++, user, target));
  }

  mv(src: string, dst: string, user: User = ROOT_USER): void {
    const node = this.resolver.resolve(src, user);
    const { parent: srcParent, name: srcName } = this.resolver.resolveParent(src, user);
    const { parent: dstParent, name: dstName } = this.resolver.resolveParent(dst, user);
    srcParent.remove(srcName);
    dstParent.add(dstName, node);
  }

  find(rootPath: string, pattern: string | RegExp, user: User = ROOT_USER): string[] {
    const re = pattern instanceof RegExp ? pattern : this.globToRegex(pattern);
    const results: string[] = [];
    const walk = (path: string, node: Inode) => {
      if (re.test(path.split('/').pop() ?? '')) results.push(path);
      if (node.type === InodeType.DIR) {
        for (const name of (node as DirectoryInode).list()) {
          walk(path === '/' ? '/' + name : path + '/' + name, (node as DirectoryInode).get(name)!);
        }
      }
    };
    const root = this.resolver.resolve(rootPath, user);
    walk(rootPath, root);
    return results;
  }

  private globToRegex(glob: string): RegExp {
    // Very basic: * → .*, ? → .
    const re = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp('^' + re + '$');
  }
}
```

### Tests

```typescript
describe('FileSystem', () => {
  it('creates, reads, lists', () => {
    const fs = new FileSystem();
    fs.mkdir('/home');
    fs.mkdir('/home/alice');
    fs.touch('/home/alice/notes.txt');
    fs.write('/home/alice/notes.txt', 'hello');
    expect(fs.read('/home/alice/notes.txt').toString()).toBe('hello');
    expect(fs.ls('/home/alice')).toEqual(['notes.txt']);
  });

  it('hard link survives one unlink', () => {
    const fs = new FileSystem();
    fs.mkdir('/a'); fs.mkdir('/b');
    fs.touch('/a/f'); fs.write('/a/f', 'hi');
    fs.link('/a/f', '/b/g');
    fs.unlink('/a/f');
    expect(fs.read('/b/g').toString()).toBe('hi');
  });

  it('symlink resolves', () => {
    const fs = new FileSystem();
    fs.mkdir('/a');
    fs.touch('/a/f'); fs.write('/a/f', 'x');
    fs.symlink('/a/f', '/b');
    expect(fs.read('/b').toString()).toBe('x');
  });

  it('symlink loop detected', () => {
    const fs = new FileSystem();
    fs.symlink('/a', '/b');
    fs.symlink('/b', '/a');
    expect(() => fs.read('/a')).toThrow(/ELOOP/);
  });

  it('permission denied', () => {
    const fs = new FileSystem();
    fs.mkdir('/x', 0o700);
    const alice: User = { uid: 100, gid: 100, groups:[100] };
    expect(() => fs.ls('/x', alice)).toThrow(/EACCES/);
  });

  it('find with glob', () => {
    const fs = new FileSystem();
    fs.mkdir('/d');
    fs.touch('/d/a.txt'); fs.touch('/d/b.md'); fs.touch('/d/c.txt');
    expect(fs.find('/d', '*.txt').sort()).toEqual(['/d/a.txt','/d/c.txt']);
  });
});
```

---

## JavaScript

Mechanical port; drop type annotations, keep classes.

```javascript
const InodeType = Object.freeze({ FILE:'FILE', DIR:'DIR', SYMLINK:'SYMLINK' });
class FsError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
class Inode { /* same body */ }
class FileInode extends Inode { /* same */ }
class DirectoryInode extends Inode { /* same */ }
class SymlinkInode extends Inode { /* same */ }
class PathResolver { /* same */ }
class FileSystem { /* same */ }
module.exports = { FileSystem, FsError };
```

## Notes

1. **RWLock per inode**: not shown above for brevity. Production code wraps `read/write/list/add/remove` with `lock.acquireRead()` / `lock.acquireWrite()` (use `async-rwlock` or similar in Node).
2. **Path resolution depth**: Linux caps at ~4096 for total path length, 40 for symlink chain. Replicate both.
3. **`mv` across parents**: should lock both directories in canonical order (lower inode id first) to prevent deadlocks.
4. **Hard links on directories** are forbidden — they make tree traversal undecidable.
5. **Performance**: hot paths (open + read 4 KB) should avoid per-op allocations. Pre-allocated buffers, slot-based locks.
6. **Persistence**: layer a journal — every mutation appends to a redo log; on crash, replay.
