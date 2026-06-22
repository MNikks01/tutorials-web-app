# Leaderboard — DB

```sql
CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT, region TEXT, rating NUMERIC DEFAULT 1000);
CREATE TABLE friendships (a TEXT, b TEXT, since TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (a, b));
CREATE TABLE matches (id TEXT PRIMARY KEY, mode TEXT, season_id TEXT, payload JSONB, ts TIMESTAMPTZ DEFAULT now());
CREATE TABLE seasons (id TEXT PRIMARY KEY, mode TEXT, opened_at TIMESTAMPTZ, closed_at TIMESTAMPTZ, state TEXT);
CREATE TABLE rating_history (player_id TEXT, season_id TEXT, ts TIMESTAMPTZ, rating NUMERIC, PRIMARY KEY (player_id, season_id, ts));
```

Redis: `ZSET lb:{seasonId}:global`, `ZSET lb:{seasonId}:region:{r}`.
