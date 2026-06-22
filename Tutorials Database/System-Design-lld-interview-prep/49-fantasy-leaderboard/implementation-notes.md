# Fantasy — Implementation (sketch)

```typescript
class ScoringPipeline {
  constructor(private pg: any, private redis: any, private rule: any) {}
  async onEvent(event: any): Promise<void> {
    const points = this.rule.scoreEvent(event);
    if (points === 0) return;
    const entries = await this.pg.query(`SELECT ce.id, ce.contest_id, t.captain, t.vice_captain
                                          FROM contest_entries ce
                                          JOIN fantasy_teams t ON t.id = ce.team_id
                                         WHERE $1 = ANY(t.players)`, [event.playerId]);
    const multipliers = (t: any) => t.captain === event.playerId ? 2 : t.vice_captain === event.playerId ? 1.5 : 1;
    for (const e of entries.rows) {
      const pts = points * multipliers(e);
      await this.pg.query('UPDATE contest_entries SET score = score + $1 WHERE id=$2', [pts, e.id]);
      await this.redis.zincrby(`contest:${e.contest_id}:lb`, pts, e.id);
    }
  }
}

class LeaderboardService {
  constructor(private redis: any) {}
  async myRank(contestId: string, entryId: string): Promise<{ rank: number; total: number; percentile: number }> {
    const rank = await this.redis.zrevrank(`contest:${contestId}:lb`, entryId);
    const total = await this.redis.zcard(`contest:${contestId}:lb`);
    return { rank: rank + 1, total, percentile: ((total - rank) / total) * 100 };
  }
}
```
