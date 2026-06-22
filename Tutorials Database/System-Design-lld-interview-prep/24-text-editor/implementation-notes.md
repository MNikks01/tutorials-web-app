# Text Editor — Implementation Notes (Piece Table)

```typescript
interface Piece { source: 'ORIGINAL' | 'ADD'; offset: number; length: number; }

export class PieceTable {
  private original: string;
  private add = '';
  private pieces: Piece[];

  constructor(initial: string = '') {
    this.original = initial;
    this.pieces = initial ? [{ source: 'ORIGINAL', offset: 0, length: initial.length }] : [];
  }

  length(): number { return this.pieces.reduce((s, p) => s + p.length, 0); }

  text(): string {
    return this.pieces.map(p => p.source === 'ORIGINAL' ? this.original.slice(p.offset, p.offset + p.length) : this.add.slice(p.offset, p.offset + p.length)).join('');
  }

  insert(offset: number, text: string): void {
    if (!text) return;
    const addOffset = this.add.length;
    this.add += text;
    const newPiece: Piece = { source: 'ADD', offset: addOffset, length: text.length };
    this.spliceAt(offset, [newPiece]);
  }

  delete(start: number, end: number): void {
    if (end <= start) return;
    this.spliceRange(start, end, []);
  }

  private spliceAt(offset: number, newPieces: Piece[]): void {
    let acc = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (offset < acc + p.length) {
        const local = offset - acc;
        if (local === 0) { this.pieces.splice(i, 0, ...newPieces); return; }
        const left: Piece = { ...p, length: local };
        const right: Piece = { ...p, offset: p.offset + local, length: p.length - local };
        this.pieces.splice(i, 1, left, ...newPieces, right);
        return;
      }
      acc += p.length;
    }
    this.pieces.push(...newPieces);   // append at end
  }

  private spliceRange(start: number, end: number, replace: Piece[]): void {
    let acc = 0; let startIdx = -1, endIdx = -1; let startLocal = 0, endLocal = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (startIdx === -1 && start < acc + p.length) { startIdx = i; startLocal = start - acc; }
      if (end <= acc + p.length) { endIdx = i; endLocal = end - acc; break; }
      acc += p.length;
    }
    if (startIdx === -1) return;
    const leftRemainder: Piece[] = startLocal > 0 ? [{ ...this.pieces[startIdx], length: startLocal }] : [];
    const rightRemainder: Piece[] = endLocal < this.pieces[endIdx].length
      ? [{ ...this.pieces[endIdx], offset: this.pieces[endIdx].offset + endLocal, length: this.pieces[endIdx].length - endLocal }]
      : [];
    this.pieces.splice(startIdx, endIdx - startIdx + 1, ...leftRemainder, ...replace, ...rightRemainder);
  }
}

export class EditorEngine {
  private cursor = 0;
  constructor(private readonly buf: PieceTable = new PieceTable()) {}
  text(): string { return this.buf.text(); }
  insert(text: string): void { this.buf.insert(this.cursor, text); this.cursor += text.length; }
  deleteBackward(n = 1): void { const start = Math.max(0, this.cursor - n); this.buf.delete(start, this.cursor); this.cursor = start; }
  deleteRange(start: number, end: number): void { this.buf.delete(start, end); if (this.cursor > start) this.cursor = Math.max(start, this.cursor - (end - start)); }
  moveCursor(delta: number): void { this.cursor = Math.max(0, Math.min(this.buf.length(), this.cursor + delta)); }
  find(pattern: string | RegExp): { start: number; end: number }[] {
    const re = typeof pattern === 'string' ? new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : new RegExp(pattern, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    const text = this.buf.text();
    const out: { start: number; end: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { out.push({ start: m.index, end: m.index + m[0].length }); if (m.index === re.lastIndex) re.lastIndex++; }
    return out;
  }
}
```

## Tests
- insert/delete/range correctness across boundaries.
- text() matches incremental view.
- find returns all matches.
