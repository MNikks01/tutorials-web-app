# Excel — API Design

In-process:

```ts
interface Workbook {
  addSheet(name: string): void;
  setCell(addr: string, input: string): void;   // input may be raw value or "=formula"
  getCell(addr: string): { value: any; formula?: string; format?: any };
  getRange(start: string, end: string): any[][];
  defineName(name: string, range: string): void;
}
```

Network variant: each edit POST'd with `(sheet, address, input)`.
