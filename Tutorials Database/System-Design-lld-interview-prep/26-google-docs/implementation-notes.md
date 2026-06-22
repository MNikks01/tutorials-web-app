# Google Docs — Implementation Notes (OT skeleton)

```typescript
export type OpKind = 'INS' | 'DEL' | 'RETAIN';
export interface Op { type: OpKind; offset?: number; text?: string; length?: number; }

/** Single-character primitive operations to keep transforms simple */
export class TextOT {
  /** Transform op a (local) against b (already applied). Returns new a'. */
  transform(a: Op, b: Op): Op {
    const aOff = a.offset ?? 0; const bOff = b.offset ?? 0;
    if (a.type === 'INS' && b.type === 'INS') return aOff <= bOff ? a : { ...a, offset: aOff + (b.text?.length ?? 0) };
    if (a.type === 'INS' && b.type === 'DEL') {
      const bEnd = bOff + (b.length ?? 0);
      if (aOff <= bOff) return a;
      if (aOff >= bEnd) return { ...a, offset: aOff - (b.length ?? 0) };
      return { ...a, offset: bOff };
    }
    if (a.type === 'DEL' && b.type === 'INS') {
      if (bOff <= aOff) return { ...a, offset: aOff + (b.text?.length ?? 0) };
      return a;
    }
    if (a.type === 'DEL' && b.type === 'DEL') {
      const aStart = aOff, aEnd = aOff + (a.length ?? 0);
      const bStart = bOff, bEnd = bOff + (b.length ?? 0);
      if (aEnd <= bStart) return a;
      if (bEnd <= aStart) return { ...a, offset: aOff - (b.length ?? 0) };
      // overlapping deletes: shrink
      const start = Math.max(aStart, bStart);
      const end = Math.min(aEnd, bEnd);
      const overlap = end - start;
      return { ...a, length: Math.max(0, (a.length ?? 0) - overlap), offset: aStart < bStart ? aStart : bEnd - overlap };
    }
    return a;
  }
}

export class CollaborationServer {
  constructor(private readonly pg: any, private readonly ot: TextOT, private readonly bus: { broadcast(docId: string, msg: any): void }) {}

  async acceptOp(docId: string, incoming: { op: Op; baseVersion: number; clientOpId: string; authorId: string }): Promise<{ newVersion: number; transformedOp: Op }> {
    return await this.pg.transaction(async (tx: any) => {
      const doc = (await tx.query('SELECT current_version FROM docs WHERE id=$1 FOR UPDATE', [docId])).rows[0];
      const sinceOps = (await tx.query('SELECT * FROM doc_ops WHERE doc_id=$1 AND version > $2 ORDER BY version ASC', [docId, incoming.baseVersion])).rows;
      let op = incoming.op;
      for (const past of sinceOps) {
        op = this.ot.transform(op, this.toOp(past));
      }
      const newVersion = Number(doc.current_version) + 1;
      await tx.query(`INSERT INTO doc_ops (doc_id, version, op_type, offset, length, text, author_id, client_op_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [docId, newVersion, op.type, op.offset ?? null, op.length ?? null, op.text ?? null, incoming.authorId, incoming.clientOpId]);
      await tx.query('UPDATE docs SET current_version=$1 WHERE id=$2', [newVersion, docId]);
      this.bus.broadcast(docId, { type: 'REMOTE_OP', op, version: newVersion, authorId: incoming.authorId });
      return { newVersion, transformedOp: op };
    });
  }

  private toOp(row: any): Op { return { type: row.op_type, offset: row.offset, length: row.length, text: row.text }; }
}
```

## Tests
- 2 concurrent INS at same offset → server transforms second.
- Concurrent DEL on overlapping ranges → no double-delete.
- INS after DEL same region → INS happens at correct adjusted offset.
- Offline batch: ops queued, applied on reconnect with correct transforms.
