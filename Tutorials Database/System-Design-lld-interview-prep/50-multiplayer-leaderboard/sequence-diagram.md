# Leaderboard — Sequence

## Submit Match

```mermaid
sequenceDiagram
    participant Game
    participant API
    participant DB
    participant Redis
    Game->>API: POST /match { matchId, players, winner }
    API->>DB: idempotent insert match (UNIQUE matchId)
    loop per player
      API->>API: rating.update
      API->>Redis: ZADD lb:{season}:global score playerId
      API->>Redis: ZADD lb:{season}:region:{r} score playerId
    end
```

## Top K

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Redis
    U->>API: GET /lb/global?k=100
    API->>Redis: ZREVRANGE lb:{season}:global 0 99 WITHSCORES
    Redis-->>API: entries
    API-->>U: render
```

## Friends

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Redis
    U->>API: GET /lb/friends
    API->>Redis: ZMSCORE lb:{season}:global friendIds[]
    Redis-->>API: scores
    API->>API: sort
    API-->>U: friends LB
```
