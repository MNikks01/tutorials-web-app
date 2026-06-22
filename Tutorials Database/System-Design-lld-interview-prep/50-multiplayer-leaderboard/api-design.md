# Leaderboard — API

## POST /match
Idempotent by matchId.

## GET /lb/global?season=&k=100
## GET /lb/region/:region?season=&k=100
## GET /lb/friends?friendIds=a,b,c&season=
## GET /lb/me?season=&scope=GLOBAL|REGIONAL

## Rate Limits
- 1 match submission / 60s / game client per player (anti-cheat).
