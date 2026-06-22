# Formula Engine — API Design

```ts
interface FormulaEngine {
  parse(expr: string): Node;
  evaluate(ast: Node, ctx: EvalContext): Value;
  register(name: string, fn: IFunction): void;
}

interface EvalContext {
  cellValue(addr: string): Value;
  range(from: string, to: string): Value[][];
  namedRange(name: string): Value;
}
```
