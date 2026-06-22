# Google Drive — Implementation (sketch)

```typescript
type Role = 'OWNER'|'EDITOR'|'COMMENTER'|'VIEWER'|'NONE';
const RANK: Record<Role, number> = { NONE:0, VIEWER:1, COMMENTER:2, EDITOR:3, OWNER:4 };

export class PermissionResolver {
  constructor(private readonly pg: any, private readonly cache: any) {}

  async effective(itemId: string, userId: string): Promise<Role> {
    const cached = await this.cache.get(`perm:${itemId}:${userId}`);
    if (cached) return cached;
    let cur = itemId;
    let best: Role = 'NONE';
    while (cur) {
      const rows = (await this.pg.query(`SELECT role, inherit FROM permissions WHERE item_id=$1 AND principal_id IN ($2, 'anyone')`, [cur, userId])).rows;
      for (const r of rows) if (RANK[r.role as Role] > RANK[best]) best = r.role;
      const item = (await this.pg.query('SELECT parent_id FROM drive_items WHERE id=$1', [cur])).rows[0];
      cur = item?.parent_id;
      if (!cur || rows.some((r: any) => !r.inherit)) break;
    }
    await this.cache.set(`perm:${itemId}:${userId}`, best, 300);
    return best;
  }
}
```
