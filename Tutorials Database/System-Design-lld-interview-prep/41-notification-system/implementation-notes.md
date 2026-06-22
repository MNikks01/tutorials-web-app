# Notification System — Implementation (sketch)

```typescript
interface IFilter { allow(n: any, ctx: any): Promise<boolean>; }

class DedupeFilter implements IFilter {
  constructor(private pg: any) {}
  async allow(n: any) {
    const r = await this.pg.query('INSERT INTO notifications (id, user_id, template_id, data, dedup_key, channels) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id, dedup_key) DO NOTHING RETURNING id',
      [n.id, n.userId, n.templateId, n.data, n.dedupKey, n.channels]);
    return r.rowCount > 0;
  }
}

class DndFilter implements IFilter {
  constructor(private pg: any) {}
  async allow(n: any) {
    const pref = (await this.pg.query('SELECT dnd_start, dnd_end, tz FROM preferences WHERE user_id=$1 AND channel=$2', [n.userId, n.channels[0]])).rows[0];
    if (!pref || !pref.dnd_start) return true;
    // Compare to local time; defer if within DND window
    return !inDnd(pref);
  }
}

function inDnd(_pref: any): boolean { return false; }

class NotificationService {
  constructor(private filters: IFilter[], private kafka: any) {}
  async enqueue(n: any): Promise<void> {
    for (const f of this.filters) if (!(await f.allow(n, {}))) return;
    for (const ch of n.channels) await this.kafka.produce(`notif.${ch.toLowerCase()}`, { key: n.id, value: JSON.stringify(n) });
  }
}
```
