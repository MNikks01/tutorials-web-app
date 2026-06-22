# Fantasy Leaderboard — Class Diagram

```mermaid
classDiagram
    class Match { -id; -sport; -teams; -status }
    class MatchEvent { -matchId; -player; -kind; -value; -ts }
    class Player { -id; -name; -teamCode }
    class FantasyTeam { -id; -userId; -players[]; -captain; -viceCaptain }
    class Contest { -id; -matchId; -entryFeeMinor; -maxEntries; -payoutPlan; -state }
    class ContestEntry { -id; -contestId; -teamId; -score; -rank }
    class IScoringRule { <<interface>> +scoreEvent(event, player) Points }
    class CricketScoring
    class FootballScoring
    class IPayoutPlan { <<interface>> +distribute(entries) Map~userId, Money~ }

    Match "1" o-- "*" MatchEvent
    Contest --> Match
    Contest "1" o-- "*" ContestEntry
    ContestEntry --> FantasyTeam
    Contest --> IPayoutPlan
    IScoringRule <|.. CricketScoring
    IScoringRule <|.. FootballScoring
```
