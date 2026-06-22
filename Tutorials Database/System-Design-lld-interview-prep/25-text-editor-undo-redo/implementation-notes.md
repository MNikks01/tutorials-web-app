# Undo/Redo — Implementation Notes

```typescript
export interface ICommand {
  execute(engine: EditorEngineU): void;
  undo(engine: EditorEngineU): void;
  mergeWith?(prev: ICommand): ICommand | null;
}

export class InsertCommand implements ICommand {
  constructor(public offset: number, public text: string) {}
  execute(e: EditorEngineU): void { e.buf.insert(this.offset, this.text); e.cursor = this.offset + this.text.length; }
  undo(e: EditorEngineU): void { e.buf.delete(this.offset, this.offset + this.text.length); e.cursor = this.offset; }
  mergeWith(prev: ICommand): ICommand | null {
    if (prev instanceof InsertCommand && prev.offset + prev.text.length === this.offset && !/\s/.test(this.text)) {
      return new InsertCommand(prev.offset, prev.text + this.text);
    }
    return null;
  }
}

export class DeleteCommand implements ICommand {
  constructor(public offset: number, public text: string) {}
  execute(e: EditorEngineU): void { e.buf.delete(this.offset, this.offset + this.text.length); e.cursor = this.offset; }
  undo(e: EditorEngineU): void { e.buf.insert(this.offset, this.text); e.cursor = this.offset + this.text.length; }
}

export class HistoryStack {
  private undoStack: ICommand[] = [];
  private redoStack: ICommand[] = [];
  constructor(private readonly capacity = 1000) {}

  push(cmd: ICommand): void {
    const top = this.undoStack[this.undoStack.length - 1];
    if (top && cmd.mergeWith) {
      const merged = cmd.mergeWith(top);
      if (merged) { this.undoStack[this.undoStack.length - 1] = merged; this.redoStack.length = 0; return; }
    }
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.capacity) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo(engine: EditorEngineU): boolean {
    const cmd = this.undoStack.pop(); if (!cmd) return false;
    cmd.undo(engine); this.redoStack.push(cmd); return true;
  }
  redo(engine: EditorEngineU): boolean {
    const cmd = this.redoStack.pop(); if (!cmd) return false;
    cmd.execute(engine); this.undoStack.push(cmd); return true;
  }
}

export class EditorEngineU {
  buf = new PieceTable();
  cursor = 0;
  private history = new HistoryStack();
  insert(text: string): void { this.history.push(new InsertCommand(this.cursor, text)); new InsertCommand(this.cursor - text.length, text); }
  delete(start: number, end: number): void {
    const text = this.buf.text().slice(start, end);
    const cmd = new DeleteCommand(start, text);
    cmd.execute(this);
    this.history.push(cmd);
  }
  undo(): boolean { return this.history.undo(this); }
  redo(): boolean { return this.history.redo(this); }
}
```

## Tests
- Undo after insert restores; redo restores.
- Typed "hello" undo → empty.
- Typed "hello" then space then "world": 3 undo groups.
- Bounded history discards oldest.
- After undo, new edit clears redo.
