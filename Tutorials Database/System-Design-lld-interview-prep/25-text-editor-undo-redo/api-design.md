# Undo/Redo — API Design

In-process; extends the EditorAPI:

```ts
interface UndoableEditor extends EditorAPI {
  undo(): boolean;
  redo(): boolean;
  beginGroup(): void;   // force-start a new undo group
  endGroup(): void;
  setHistoryLimit(n: number): void;
  historyDepth(): { undo: number; redo: number };
}
```

For network-backed editors, undo/redo round-trip through the server only when persistent history is needed.
