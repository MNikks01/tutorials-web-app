# Phone Directory — Implementation

```typescript
export class PhoneDirectory {
  private avail: Uint8Array;     // bitset
  private queue: number[] = [];

  constructor(private max: number) {
    this.avail = new Uint8Array(Math.ceil(max / 8));
    for (let i = 0; i < max; i++) { this.setBit(i, true); this.queue.push(i); }
  }

  get(): number {
    while (this.queue.length) {
      const n = this.queue.shift()!;
      if (this.bit(n)) { this.setBit(n, false); return n; }
    }
    return -1;
  }
  check(n: number): boolean { return n >= 0 && n < this.max && this.bit(n); }
  release(n: number): void {
    if (!this.check(n) && n >= 0 && n < this.max) { this.setBit(n, true); this.queue.push(n); }
  }

  private bit(i: number): boolean { return !!(this.avail[i >> 3] & (1 << (i & 7))); }
  private setBit(i: number, v: boolean): void { if (v) this.avail[i >> 3] |= (1 << (i & 7)); else this.avail[i >> 3] &= ~(1 << (i & 7)); }
}
```
