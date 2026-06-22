# Text Editor — API Design

In-process library (no REST). Reference interface:

```ts
interface EditorAPI {
  open(text: string): void;
  text(): string;
  length(): number;
  cursor(): { line: number; col: number; offset: number };
  moveCursor(deltaChars: number): void;
  moveCursorTo(line: number, col: number): void;
  insert(text: string): void;
  deleteRange(startOffset: number, endOffset: number): void;
  select(anchorOffset: number, cursorOffset: number): void;
  copy(): string;
  paste(): void;
  lines(): Iterable<string>;
  find(pattern: RegExp | string): { start: number; end: number }[];
  save(): Buffer;
}
```

For a network variant (browser → backend):

| Method | URL | Body | Response |
|---|---|---|---|
| POST | /docs/:id/edits | `{ ops: [{type:'INS', offset, text}, {type:'DEL', start, end}] }` | new version |
| GET | /docs/:id | — | full text + version |

Validation
- Offsets within bounds.
- Editor's version must match server's (otherwise conflict).
