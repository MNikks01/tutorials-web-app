# News Feed — Implementation (sketch)

```typescript
class HybridFanOut {
  constructor(private pg: any, private redis: any, private kafka: any, private celebrityThreshold = 100000) {}

  async onPost(post: any): Promise<void> {
    const u = (await this.pg.query('SELECT followers_count, is_celebrity FROM users WHERE id=$1', [post.authorId])).rows[0];
    if (u.is_celebrity || u.followers_count > this.celebrityThreshold) return; // pull on read
    // Push to followers in batches
    const followers = await this.pg.query('SELECT follower FROM follows WHERE followee=$1', [post.authorId]);
    for (const f of followers.rows) await this.kafka.produce('timeline_writes', { userId: f.follower, postId: post.id, score: +new Date(post.createdAt) });
  }
}

class FeedService {
  constructor(private pg: any, private redis: any, private ranker: any) {}
  async loadFeed(userId: string): Promise<any[]> {
    const pushed = await this.redis.zrevrange(`timeline:${userId}`, 0, 99);
    const celebs = (await this.pg.query(`SELECT followee FROM follows WHERE follower=$1 AND followee IN (SELECT id FROM users WHERE is_celebrity)`, [userId])).rows.map((r: any) => r.followee);
    const pulled = celebs.length ? (await this.pg.query(`SELECT id, author_id, created_at FROM posts WHERE author_id = ANY($1) ORDER BY created_at DESC LIMIT 100`, [celebs])).rows : [];
    const all = await this.fetchPosts([...pushed, ...pulled.map((p: any) => p.id)]);
    return this.ranker.rank(all, userId);
  }
  private async fetchPosts(_ids: string[]): Promise<any[]> { return []; }
}
```
