# Formula Engine — Implementation Notes (sketch)

```typescript
type Value = number | string | boolean | null | { error: string };

abstract class Node { abstract eval(ctx: any): Value; }
class Literal extends Node { constructor(public v: Value) { super(); } eval() { return this.v; } }
class CellRef extends Node { constructor(public addr: string) { super(); } eval(ctx: any) { return ctx.cellValue(this.addr); } }
class BinaryOp extends Node {
  constructor(public op: string, public l: Node, public r: Node) { super(); }
  eval(ctx: any): Value {
    const lv = this.l.eval(ctx); const rv = this.r.eval(ctx);
    if (typeof lv === 'object' && lv && 'error' in lv) return lv;
    if (typeof rv === 'object' && rv && 'error' in rv) return rv;
    const a = Number(lv); const b = Number(rv);
    if (Number.isNaN(a) || Number.isNaN(b)) return { error: '#VALUE!' };
    switch (this.op) {
      case '+': return a + b; case '-': return a - b;
      case '*': return a * b; case '/': return b === 0 ? { error: '#DIV/0!' } : a / b;
      case '<': return a < b; case '>': return a > b;
      case '=': return a === b; case '<>': return a !== b;
    }
    return { error: '#VALUE!' };
  }
}
class FunctionCall extends Node {
  constructor(public name: string, public args: Node[]) { super(); }
  eval(ctx: any): Value {
    const fn = ctx.fn(this.name);
    if (!fn) return { error: '#NAME?' };
    return fn.call(this.args, ctx);
  }
}

interface IFunction { call(args: Node[], ctx: any): Value; }

const SumFn: IFunction = {
  call(args, ctx) {
    let s = 0;
    for (const a of args) {
      const v = a.eval(ctx);
      if (typeof v === 'number') s += v;
      else if (Array.isArray(v)) for (const row of v as any[]) for (const cell of row) if (typeof cell === 'number') s += cell;
      else if (typeof v === 'object' && v && 'error' in v) return v;
    }
    return s;
  }
};

const IfFn: IFunction = {
  call(args, ctx) {
    const cond = args[0].eval(ctx);
    return cond ? args[1].eval(ctx) : args[2].eval(ctx);
  }
};

// Pratt parser sketch
function parse(expr: string): Node {
  // tokenize + Pratt parse — omitted for brevity; returns Node
  return new Literal(0);
}
```

## Tests
- `=1+2*3` → 7.
- `=A1+B1` resolves via ctx.
- `=SUM(A1:A3)` sums range.
- `=IF(A1>0, "yes", "no")` short-circuits.
- `=1/0` → `#DIV/0!`.
- `=1+#DIV/0!` → `#DIV/0!`.
