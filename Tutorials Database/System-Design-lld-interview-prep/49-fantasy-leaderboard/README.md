# Fantasy League Leaderboard

> Companies: Dream11, ESPN Fantasy, FanDuel. Tests sorted set semantics, percentile rank, live update during match.

## 1. Problem Statement

Users join contests with fantasy teams; during match, points accrue per real-world events; live leaderboard ranks teams; payouts after match.

## 2. Requirements

### Functional
- Join contest with team.
- Score updates from match events.
- Live rank per contest.
- Percentile / "you are top X%".
- Payouts after match.

### Non-Functional
- Score update propagation < 5s.
- 10M+ concurrent users on a popular contest.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

- **Match** + **MatchEvent**.
- **Player** (real-world).
- **FantasyTeam** (user's pick).
- **Contest** (entry fee + prize structure).
- **ContestEntry** (team, score, rank).
- **ScoringRule**.
- **PayoutPlan**.

## 5. Domain Model

Match feed emits events → scoring engine maps to fantasy points → for each entry containing that player, increment score → update sorted set.

Redis ZADD per contest = simple O(log N) rank lookup.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Contest: OPEN → LIVE → SETTLED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (scoring rules), Observer (match events → entries), Visitor (compute deltas), State.

## 12. SOLID
Standard.

## 13. Concurrency
Per-entry score atomic INCR; sorted set ZADD is O(log N).

## 14. Scalability
- One sorted set per contest in Redis (or sharded if huge).
- Replicas for read.
- Mega contests: shard by team_id bucket.

## 15. Reliability
- Replayable scoring (events idempotent).
- Snapshot before payout.

## 16. Security
- Anti-cheat: detect unrealistic team patterns.

## 17. Extensibility
- New scoring rules per sport.
- Auction-format contests.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Redis ZSET | Postgres | O(log N) per update + rank |
| Per-contest set | One global | Mega contests get isolation |

## 19. Interview Discussion

**Q: 10M users on one contest — Redis ZSET feasible?**
A: Single ZSET memory ~1GB; CPU bound at ~100K ZADD/s. Shard by team bucket; aggregate.

**Q: Real-time during match?**
A: Subscribe to match feed; on each scoring event, fan out to affected entries.

## 20. Roadmap
v1 — single contest, simple scoring.
v2 — multiple sports, payout plans.
v3 — mega contests via sharding.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Score increments correctly per rule.
- Rank reflects ZSET order.
- Payout matches structure.
