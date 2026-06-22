# Search Engine — Implementation (sketch)

```typescript
type Posting = { docId: string; tf: number; positions: number[] };

export class InvertedIndex {
  private map = new Map<string, Posting[]>();
  private docLen = new Map<string, number>();
  private docCount = 0;
  private avgDocLen = 0;

  addDoc(docId: string, tokens: string[]): void {
    this.docCount++;
    this.docLen.set(docId, tokens.length);
    const counts = new Map<string, number[]>();
    tokens.forEach((t, i) => { if (!counts.has(t)) counts.set(t, []); counts.get(t)!.push(i); });
    for (const [term, positions] of counts) {
      if (!this.map.has(term)) this.map.set(term, []);
      this.map.get(term)!.push({ docId, tf: positions.length, positions });
    }
    this.avgDocLen = (this.avgDocLen * (this.docCount - 1) + tokens.length) / this.docCount;
  }

  postings(term: string): Posting[] { return this.map.get(term) ?? []; }
  docFreq(term: string): number { return this.postings(term).length; }
  size(): number { return this.docCount; }
  lenOf(docId: string): number { return this.docLen.get(docId) ?? 0; }
  avgLen(): number { return this.avgDocLen; }
}

export class Bm25Ranker {
  constructor(private k1 = 1.2, private b = 0.75) {}
  score(idx: InvertedIndex, queryTerms: string[], docId: string): number {
    const N = idx.size(); const avg = idx.avgLen(); const dl = idx.lenOf(docId);
    let s = 0;
    for (const t of queryTerms) {
      const post = idx.postings(t).find(p => p.docId === docId); if (!post) continue;
      const df = idx.docFreq(t);
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const num = post.tf * (this.k1 + 1);
      const den = post.tf + this.k1 * (1 - this.b + this.b * dl / avg);
      s += idf * num / den;
    }
    return s;
  }
}

export class Searcher {
  constructor(private idx: InvertedIndex, private ranker: Bm25Ranker, private tokenize: (s: string) => string[]) {}
  search(q: string, k = 10): { docId: string; score: number }[] {
    const terms = this.tokenize(q);
    const cands = new Set<string>();
    for (const t of terms) for (const p of this.idx.postings(t)) cands.add(p.docId);
    return [...cands].map(d => ({ docId: d, score: this.ranker.score(this.idx, terms, d) })).sort((a,b) => b.score - a.score).slice(0, k);
  }
}
```
