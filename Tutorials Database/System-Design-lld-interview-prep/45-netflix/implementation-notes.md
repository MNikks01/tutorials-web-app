# Netflix — Implementation (sketch)

```typescript
class EntitlementService {
  constructor(private pg: any) {}
  async check(profileId: string, episodeId: string): Promise<{ allowed: boolean; reason?: string }> {
    const p = (await this.pg.query(`
      SELECT p.maturity_rating, a.country, s.status, s.period_end
        FROM profiles p JOIN accounts a ON a.id = p.account_id
        JOIN subscriptions s ON s.account_id = a.id
       WHERE p.id = $1`, [profileId])).rows[0];
    if (!p) return { allowed: false, reason: 'NO_PROFILE' };
    if (p.status !== 'ACTIVE') return { allowed: false, reason: 'INACTIVE' };
    const ep = (await this.pg.query(`SELECT s.title_id FROM episodes e JOIN seasons s ON s.id = e.season_id WHERE e.id=$1`, [episodeId])).rows[0];
    const rights = (await this.pg.query(`SELECT 1 FROM rights WHERE title_id=$1 AND region=$2 AND from_date <= CURRENT_DATE AND (to_date IS NULL OR to_date >= CURRENT_DATE)`, [ep.title_id, p.country])).rows[0];
    if (!rights) return { allowed: false, reason: 'GEOBLOCKED' };
    return { allowed: true };
  }
}
```
