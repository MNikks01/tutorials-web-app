# Unix find — Implementation

```typescript
export interface FSNode { name: string; isDir: boolean; sizeBytes: number; mtime: Date; children?: FSNode[]; }
export interface Ctx { path: string; depth: number; }
export interface IFilter { matches(node: FSNode, ctx: Ctx): boolean; }

export class AndFilter implements IFilter { constructor(private fs: IFilter[]) {} matches(n: FSNode, c: Ctx) { return this.fs.every(f => f.matches(n, c)); } }
export class OrFilter implements IFilter  { constructor(private fs: IFilter[]) {} matches(n: FSNode, c: Ctx) { return this.fs.some(f => f.matches(n, c)); } }
export class NotFilter implements IFilter { constructor(private f: IFilter) {} matches(n: FSNode, c: Ctx) { return !this.f.matches(n, c); } }
export class NameFilter implements IFilter {
  private re: RegExp;
  constructor(glob: string) { this.re = new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\?/g,'.') + '$'); }
  matches(n: FSNode) { return this.re.test(n.name); }
}
export class TypeFilter implements IFilter { constructor(private kind: 'f'|'d') {} matches(n: FSNode) { return this.kind === 'd' ? n.isDir : !n.isDir; } }
export class SizeFilter implements IFilter { constructor(private op: '>'|'<'|'=', private v: number) {} matches(n: FSNode) { return this.op === '>' ? n.sizeBytes > this.v : this.op === '<' ? n.sizeBytes < this.v : n.sizeBytes === this.v; } }
export class MtimeFilter implements IFilter { constructor(private daysAgo: number) {} matches(n: FSNode) { return (Date.now() - n.mtime.getTime()) <= this.daysAgo * 86400000; } }

export class FindEngine {
  constructor(private filter: IFilter, private sink: (path: string) => void) {}
  walk(root: FSNode, basePath = '/'): void {
    const stack: { node: FSNode; path: string; depth: number }[] = [{ node: root, path: basePath, depth: 0 }];
    while (stack.length) {
      const { node, path, depth } = stack.pop()!;
      if (this.filter.matches(node, { path, depth })) this.sink(path);
      if (node.isDir && node.children) for (const c of node.children) stack.push({ node: c, path: path === '/' ? '/' + c.name : path + '/' + c.name, depth: depth + 1 });
    }
  }
}
```

## Tests
- AND/OR/NOT semantics.
- Glob matching.
- Size comparison ops.
- Walk visits every node exactly once.
