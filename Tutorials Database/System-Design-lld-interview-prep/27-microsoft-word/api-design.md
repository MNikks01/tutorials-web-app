# Microsoft Word — API Design

In-process; sketch:

```ts
interface WordDocumentAPI {
  open(bytes: Buffer): void;
  save(): Buffer;
  applyStyle(range: Range, styleId: string): void;
  setCharAttrs(range: Range, attrs: Partial<CharAttrs>): void;
  insertParagraph(at: Position): void;
  insertTable(at: Position, rows: number, cols: number): void;
  insertImage(at: Position, image: Buffer, w: number, h: number): void;
  trackChanges(enable: boolean): void;
  acceptChange(id: string): void;
  rejectChange(id: string): void;
}
```

Network variant uses Drive-like endpoints (#34).
