# Multiplayer Gaming Leaderboard

> Companies: PUBG, Activision/Blizzard, Riot, Steam. Tests global + regional leaderboards, season resets, anti-cheat.

## 1. Problem Statement

Global + regional + friend leaderboards for a game; updated on each match result; supports filters (season, mode); anti-cheat sanity checks.

## 2. Requirements

### Functional
- Submit match result → update player rating.
- Read top-K global / regional / friends.
- Player rank lookup ("you are #1532 globally").
- Season reset.
- Pagination.

### Non-Functional
- Update < 1s post-match.
- Top-K read < 50ms.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

- **Player** (id, region, rating, friends).
- **MatchResult** (players, outcome).
- **Season** (id, openedAt, closedAt, scope: GLOBAL/REGIONAL).
- **LeaderboardEntry** (playerId, score, rank).
- **RatingSystem** (Elo / Glicko / TrueSkill).

## 5. Domain Model

Match result → rating delta per player. Update sorted sets per season per scope (global + region).

Friends leaderboard: client passes friend IDs; server computes ranks among them on the fly (small set).

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Season: SCHEDULED → ACTIVE → ENDED → ARCHIVED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (rating system), Observer (match → leaderboard updates), State (season), Specification (filter).

## 12. SOLID
Standard.

## 13. Concurrency
Per-player rating CAS; sorted set atomic.

## 14. Scalability
- One ZSET per (season, scope). Mega regions sharded by player bucket; aggregate at read.
- Friends LB computed on the fly.

## 15. Reliability
- Match result idempotency by matchId.
- Replayable from event log.

## 16. Security
- Anti-cheat: rate limit; sanity ratings deltas; flag impossible scores.

## 17. Extensibility
- Multiple modes (solo / squad).
- Cross-season aggregate "all time".

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Sorted set per LB | DB ORDER BY | ZSET O(log N) |
| Friends on the fly | Materialize | Small set; not worth materialize |

## 19. Interview Discussion

**Q: 100M players in one global LB — Redis ZSET?**
A: ZSET ~10GB for 100M; shard by player bucket; aggregate top-K at read.

**Q: Season reset?**
A: New ZSET key (`lb:s12:global`); old persisted for history.

**Q: Anti-cheat?**
A: Rating deltas bounded; submission rate limit; ML anomaly check; ban → remove from LB.

## 20. Roadmap
v1 — global only, Elo.
v2 — regional + friends.
v3 — multiple modes + season archives.
v4 — anti-cheat ML.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Match increment correct.
- Top-K read order matches.
- Season reset creates fresh LB.
- Idempotent match update.
