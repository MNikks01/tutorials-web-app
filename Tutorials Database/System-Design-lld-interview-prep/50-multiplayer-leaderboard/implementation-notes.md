# Leaderboard — Implementation (sketch)

```typescript
interface IRating { update(rA: number, rB: number, scoreA: 1|0|0.5): { rA: number; rB: number }; }

class EloRating implements IRating {
  constructor(private K = 32) {}
  update(rA: number, rB: number, sA: 1|0|0.5): { rA: number; rB: number } {
    const eA = 1 / (1 + 10 ** ((rB - rA) / 400));
    const eB = 1 - eA;
    return { rA: rA + this.K * (sA - eA), rB: rB + this.K * ((1 - sA) - eB) };
  }
}

class LeaderboardService {
  constructor(private pg: any, private redis: any, private rating: IRating) {}

  async submitMatch(match: { id: string; seasonId: string; winnerId: string; loserId: string }): Promise<void> {
    const ins = await this.pg.query('INSERT INTO matches (id, mode, season_id, payload) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id', [match.id, 'solo', match.seasonId, match]);
    if (ins.rowCount === 0) return;
    const [a, b] = await Promise.all([
      this.pg.query('SELECT id, region, rating FROM players WHERE id=$1', [match.winnerId]),
      this.pg.query('SELECT id, region, rating FROM players WHERE id=$1', [match.loserId]),
    ]);
    const { rA, rB } = this.rating.update(Number(a.rows[0].rating), Number(b.rows[0].rating), 1);
    await this.pg.query('UPDATE players SET rating=$1 WHERE id=$2', [rA, match.winnerId]);
    await this.pg.query('UPDATE players SET rating=$1 WHERE id=$2', [rB, match.loserId]);
    await this.redis.zadd(`lb:${match.seasonId}:global`, rA, match.winnerId);
    await this.redis.zadd(`lb:${match.seasonId}:global`, rB, match.loserId);
    await this.redis.zadd(`lb:${match.seasonId}:region:${a.rows[0].region}`, rA, match.winnerId);
    await this.redis.zadd(`lb:${match.seasonId}:region:${b.rows[0].region}`, rB, match.loserId);
  }

  async topK(seasonId: string, scope: string, k: number): Promise<{ playerId: string; score: number }[]> {
    const res = await this.redis.zrevrange(`lb:${seasonId}:${scope}`, 0, k - 1, 'WITHSCORES');
    const out: { playerId: string; score: number }[] = [];
    for (let i = 0; i < res.length; i += 2) out.push({ playerId: res[i], score: Number(res[i + 1]) });
    return out;
  }

  async friendsBoard(seasonId: string, friendIds: string[]): Promise<{ playerId: string; score: number }[]> {
    const scores = await this.redis.zmscore(`lb:${seasonId}:global`, ...friendIds);
    return friendIds.map((id, i) => ({ playerId: id, score: Number(scores[i] ?? 0) })).sort((a, b) => b.score - a.score);
  }
}
```
