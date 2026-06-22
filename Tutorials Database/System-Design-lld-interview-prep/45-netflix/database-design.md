# Netflix — DB

```sql
CREATE TABLE titles (id TEXT PRIMARY KEY, kind TEXT, title TEXT, synopsis TEXT, genres TEXT[], released_at DATE);
CREATE TABLE seasons (id TEXT PK, title_id TEXT REFERENCES titles(id), number INT);
CREATE TABLE episodes (id TEXT PK, season_id TEXT REFERENCES seasons(id), number INT, duration_sec INT);
CREATE TABLE assets (id TEXT PK, episode_id TEXT, resolution TEXT, codec TEXT, drm TEXT, region TEXT, manifest_url TEXT);
CREATE TABLE rights (title_id TEXT, region TEXT, from_date DATE, to_date DATE, PRIMARY KEY (title_id, region));

CREATE TABLE accounts (id TEXT PRIMARY KEY, plan_id TEXT, country TEXT);
CREATE TABLE profiles (id TEXT PK, account_id TEXT, name TEXT, maturity_rating TEXT, avatar TEXT);
CREATE TABLE watch_progress (profile_id TEXT, episode_id TEXT, position_sec INT, updated_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (profile_id, episode_id));
CREATE TABLE subscriptions (account_id TEXT PRIMARY KEY, plan TEXT, status TEXT, period_end TIMESTAMPTZ);
```
