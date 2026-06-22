# Autocomplete — Implementation

```typescript
class TrieNode {
  children = new Map<string, TrieNode>();
  topK: { text: string; freq: number }[] = [];   // sorted desc
}

export class AutocompleteTrie {
  root = new TrieNode();
  constructor(private K = 10) {}

  insert(text: string, freq: number): void {
    let n = this.root;
    const path = [n];
    for (const ch of text) {
      if (!n.children.has(ch)) n.children.set(ch, new TrieNode());
      n = n.children.get(ch)!;
      path.push(n);
    }
    for (const node of path) this.bumpTopK(node, text, freq);
  }

  suggest(prefix: string): string[] {
    let n = this.root;
    for (const ch of prefix) { const next = n.children.get(ch); if (!next) return []; n = next; }
    return n.topK.map(x => x.text);
  }

  private bumpTopK(node: TrieNode, text: string, freq: number): void {
    const idx = node.topK.findIndex(x => x.text === text);
    if (idx >= 0) node.topK[idx].freq = Math.max(node.topK[idx].freq, freq);
    else node.topK.push({ text, freq });
    node.topK.sort((a, b) => b.freq - a.freq);
    node.topK = node.topK.slice(0, this.K);
  }
}
```
