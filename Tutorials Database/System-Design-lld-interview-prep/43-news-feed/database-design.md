# News Feed — Storage

```sql
CREATE TABLE users (id TEXT PRIMARY KEY, followers_count BIGINT DEFAULT 0, following_count BIGINT DEFAULT 0, is_celebrity BOOLEAN DEFAULT FALSE);
CREATE TABLE follows (follower TEXT, followee TEXT, since TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (follower, followee));
CREATE INDEX follows_followee ON follows(followee, since DESC);
CREATE TABLE posts (id TEXT PRIMARY KEY, author_id TEXT, content TEXT, media_url TEXT, created_at TIMESTAMPTZ DEFAULT now(), visibility TEXT);
CREATE INDEX posts_author_time ON posts(author_id, created_at DESC);
```

Redis: `ZSET timeline:{userId}` with cap (LTRIM to 1000).
