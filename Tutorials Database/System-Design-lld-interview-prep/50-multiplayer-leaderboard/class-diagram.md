# Multiplayer Leaderboard — Class Diagram

```mermaid
classDiagram
    class Player { -id; -name; -region; -friends[] }
    class MatchResult { -matchId; -mode; -participants[]; -winnerId; -ts }
    class Season { -id; -mode; -openedAt; -closedAt; -state }
    class LeaderboardEntry { -playerId; -score; -rank }
    class IRatingSystem { <<interface>> +update(p1, p2, outcome) Delta }
    class EloRating
    class GlickoRating
    class TrueSkillRating
    class LeaderboardService { +submitMatch(result); +topK(season, scope, k); +rank(playerId, season, scope); +friendsBoard(playerId, friendIds) }

    Player --> Season
    LeaderboardService --> IRatingSystem
    IRatingSystem <|.. EloRating
    IRatingSystem <|.. GlickoRating
    IRatingSystem <|.. TrueSkillRating
```
