# Music — Implementation (sketch)

```typescript
class QueueService {
  constructor(private pg: any, private bus: any) {}
  async add(userId: string, trackId: string, position?: number): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const q = (await tx.query('SELECT tracks FROM queues WHERE user_id=$1 FOR UPDATE', [userId])).rows[0] || { tracks: [] };
      const list = q.tracks as string[];
      list.splice(position ?? list.length, 0, trackId);
      await tx.query(`INSERT INTO queues (user_id, tracks) VALUES ($1,$2)
                      ON CONFLICT (user_id) DO UPDATE SET tracks = $2`, [userId, list]);
    });
    this.bus.publish(`queue.${userId}`, { type: 'UPDATED' });
  }
}
```
