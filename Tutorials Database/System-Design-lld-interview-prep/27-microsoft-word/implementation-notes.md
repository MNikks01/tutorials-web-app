# Microsoft Word — Implementation Notes

```typescript
export interface CharAttrs { bold?: boolean; italic?: boolean; underline?: boolean; color?: string; font?: string; size?: number; }
export class Run { constructor(public text: string, public attrs: CharAttrs = {}) {} }
export class Paragraph {
  styleId?: string;
  alignment: 'LEFT'|'RIGHT'|'CENTER'|'JUSTIFY' = 'LEFT';
  runs: Run[] = [];

  applyAttrs(start: number, end: number, attrs: Partial<CharAttrs>): void {
    const newRuns: Run[] = [];
    let pos = 0;
    for (const r of this.runs) {
      const rStart = pos, rEnd = pos + r.text.length;
      if (rEnd <= start || rStart >= end) newRuns.push(r);
      else {
        const before = r.text.slice(0, Math.max(0, start - rStart));
        const middle = r.text.slice(Math.max(0, start - rStart), Math.min(r.text.length, end - rStart));
        const after = r.text.slice(Math.min(r.text.length, end - rStart));
        if (before) newRuns.push(new Run(before, r.attrs));
        if (middle) newRuns.push(new Run(middle, { ...r.attrs, ...attrs }));
        if (after) newRuns.push(new Run(after, r.attrs));
      }
      pos += r.text.length;
    }
    this.runs = this.mergeAdjacent(newRuns);
  }

  private mergeAdjacent(runs: Run[]): Run[] {
    const out: Run[] = [];
    for (const r of runs) {
      const last = out[out.length - 1];
      if (last && JSON.stringify(last.attrs) === JSON.stringify(r.attrs)) last.text += r.text;
      else out.push(new Run(r.text, { ...r.attrs }));
    }
    return out;
  }

  text(): string { return this.runs.map(r => r.text).join(''); }
}
```

## Tests
- Bold applied to mid-range splits run into 3.
- Identical-attribute adjacents merge.
- text() returns concatenation.
- Table renders rows × cols cells.
