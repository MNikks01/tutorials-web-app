# Fantasy — DB

```sql
CREATE TABLE matches (id TEXT PRIMARY KEY, sport TEXT, status TEXT, kickoff_at TIMESTAMPTZ);
CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT, team_code TEXT);
CREATE TABLE fantasy_teams (id TEXT PK, user_id TEXT, match_id TEXT, players TEXT[], captain TEXT, vice_captain TEXT);
CREATE TABLE contests (id TEXT PK, match_id TEXT, entry_fee_minor BIGINT, max_entries INT, payout_plan JSONB, state TEXT);
CREATE TABLE contest_entries (id TEXT PK, contest_id TEXT, team_id TEXT, score NUMERIC DEFAULT 0, rank INT);
CREATE INDEX ce_contest_score ON contest_entries(contest_id, score DESC);
CREATE TABLE match_events (id BIGSERIAL, match_id TEXT, player_id TEXT, kind TEXT, value NUMERIC, ts TIMESTAMPTZ, PRIMARY KEY (id));
```

Redis: `ZSET contest:{cid}:lb` member=entryId score=points.
