# Excel — Implementation Notes

```typescript
export type Value = number | string | boolean | null | { error: string };

export abstract class Node { abstract eval(ctx: EvalCtx): Value; abstract deps(): string[]; }
export class Literal extends Node { constructor(public v: Value) { super(); } eval() { return this.v; } deps() { return []; } }
export class CellRef extends Node { constructor(public addr: string) { super(); } eval(ctx: EvalCtx) { return ctx.cellValue(this.addr); } deps() { return [this.addr]; } }
export class BinaryOp extends Node {
  constructor(public op: '+'|'-'|'*'|'/', public left: Node, public right: Node) { super(); }
  eval(ctx: EvalCtx): Value {
    const l = Number(this.left.eval(ctx)); const r = Number(this.right.eval(ctx));
    if (Number.isNaN(l) || Number.isNaN(r)) return { error: '#VALUE!' };
    switch (this.op) { case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': return r === 0 ? { error: '#DIV/0!' } : l / r; }
  }
  deps(): string[] { return [...this.left.deps(), ...this.right.deps()]; }
}

export interface EvalCtx { cellValue(addr: string): Value; }

export class DependencyGraph {
  private inputs = new Map<string, string[]>();
  private dependents = new Map<string, Set<string>>();
  setInputs(addr: string, deps: string[]): void {
    for (const old of this.inputs.get(addr) ?? []) this.dependents.get(old)?.delete(addr);
    this.inputs.set(addr, deps);
    for (const d of deps) { if (!this.dependents.has(d)) this.dependents.set(d, new Set()); this.dependents.get(d)!.add(addr); }
  }
  affectedClosure(start: string): string[] {
    const visited = new Set<string>(); const stack = [start];
    while (stack.length) { const a = stack.pop()!; if (visited.has(a)) continue; visited.add(a); for (const d of this.dependents.get(a) ?? []) stack.push(d); }
    visited.delete(start); return [...visited];
  }
  topoSort(addrs: string[]): { order: string[]; hasCycle: boolean } {
    const indeg = new Map<string, number>();
    for (const a of addrs) indeg.set(a, 0);
    for (const a of addrs) for (const d of this.inputs.get(a) ?? []) if (indeg.has(d)) indeg.set(a, (indeg.get(a) ?? 0) + 1);
    const q = [...indeg.entries()].filter(([, c]) => c === 0).map(([a]) => a);
    const order: string[] = [];
    while (q.length) { const a = q.shift()!; order.push(a); for (const d of this.dependents.get(a) ?? []) if (indeg.has(d)) { indeg.set(d, indeg.get(d)! - 1); if (indeg.get(d) === 0) q.push(d); } }
    return { order, hasCycle: order.length !== addrs.length };
  }
}

export class Sheet {
  cells = new Map<string, { input: string; value: Value; ast?: Node }>();
  set(addr: string, input: string, dg: DependencyGraph): void {
    if (input.startsWith('=')) {
      const ast = parse(input.slice(1));  // assume parser exists
      this.cells.set(addr, { input, value: null, ast });
      dg.setInputs(addr, ast.deps());
    } else {
      this.cells.set(addr, { input, value: parseScalar(input) });
      dg.setInputs(addr, []);
    }
  }
}

function parse(_expr: string): Node { /* parser left as exercise */ return new Literal(0); }
function parseScalar(s: string): Value { const n = Number(s); return Number.isNaN(n) ? s : n; }

export class Workbook {
  sheet = new Sheet();
  dg = new DependencyGraph();
  setCell(addr: string, input: string): void {
    this.sheet.set(addr, input, this.dg);
    const closure = this.dg.affectedClosure(addr);
    const { order, hasCycle } = this.dg.topoSort([addr, ...closure]);
    if (hasCycle) { for (const a of order) this.sheet.cells.set(a, { input: this.sheet.cells.get(a)?.input ?? '', value: { error: '#CIRCULAR!' } }); return; }
    for (const a of order) {
      const c = this.sheet.cells.get(a); if (!c?.ast) continue;
      c.value = c.ast.eval({ cellValue: (x: string) => this.sheet.cells.get(x)?.value ?? null });
    }
  }
}
```

## Tests
- A1=5, B1=A1+1 → B1=6.
- Cycle A1=B1, B1=A1 → both #CIRCULAR!.
- Update A1; downstream cells recompute.
- Empty cell reads as 0 in arithmetic.
