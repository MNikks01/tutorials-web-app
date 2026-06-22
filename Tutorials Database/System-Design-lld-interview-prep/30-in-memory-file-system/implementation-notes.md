# In-Memory FS (slim) — Implementation Notes

```typescript
class TrieNode {
  children = new Map<string, TrieNode>();
  content?: string;
}

export class FileSystem {
  private root = new TrieNode();

  private walk(path: string, create = false): TrieNode | null {
    let node = this.root;
    if (path === '/') return node;
    for (const part of path.split('/').filter(Boolean)) {
      let next = node.children.get(part);
      if (!next) {
        if (!create) return null;
        next = new TrieNode();
        node.children.set(part, next);
      }
      node = next;
    }
    return node;
  }

  ls(path: string): string[] {
    const node = this.walk(path)!;
    if (node.content !== undefined) return [path.split('/').pop()!];
    return [...node.children.keys()].sort();
  }

  mkdir(path: string): void { this.walk(path, true); }

  addContentToFile(path: string, content: string): void {
    const node = this.walk(path, true)!;
    node.content = (node.content ?? '') + content;
  }

  readContentFromFile(path: string): string {
    return this.walk(path)?.content ?? '';
  }
}
```

## Tests (LeetCode 588)
- mkdir + ls round-trips.
- addContentToFile creates parents implicitly.
- ls on file returns single-element list.
- readContentFromFile concatenates.
