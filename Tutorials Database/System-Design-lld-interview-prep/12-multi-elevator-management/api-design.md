# Multi-Elevator Management — API Design

Base: `https://api.elevator.example.com/v1`.
Delta over `02-elevator-system`:

## POST /buildings/:bid/banks/:bankId/destination-calls

Destination dispatch (lobby kiosks, mobile pre-call).

```json
{ "originFloor": 1, "destinationFloor": 27, "groupSize": 2, "kioskId": "k_lobby_a" }
```

**Response 201**
```json
{
  "callId": "dc_...",
  "assignedElevatorId": "E3",
  "expectedWaitSeconds": 12,
  "expectedRideSeconds": 55,
  "cabinTag": "C"
}
```

**Errors**
| Code | HTTP |
|---|---|
| `BANK_NOT_FOUND` | 404 |
| `OUT_OF_ZONE_DESTINATION` | 422 |
| `NO_ELIGIBLE_ELEVATOR` | 503 |

## GET /buildings/:bid/banks/:bankId/state

```json
{
  "bankId": "bank_high_rise",
  "mode": "UP_PEAK",
  "elevators": [
    { "id":"E1","floor":1,"direction":"IDLE","queue":[5,12],"load":0,"state":"IDLE","zone":"25-50" },
    { "id":"E2","floor":18,"direction":"UP","queue":[22,30],"load":4,"state":"MOVING_UP","zone":"25-50" }
  ],
  "leader": "node-2"
}
```

## POST /buildings/:bid/banks/:bankId/mode

```json
{ "mode": "UP_PEAK", "reason": "manual override", "operatorId":"ops_42" }
```

## POST /buildings/:bid/banks/:bankId/zones

Update zone rules (admin only).

```json
{ "elevatorId":"E1", "minFloor":25, "maxFloor":50, "stopAt":[1] }
```

## Validation

- Destination ∈ [bank.minFloor, bank.maxFloor].
- `groupSize ∈ [1, elevator.capacity]`.
- Cannot set `EMERGENCY` mode via API (must be physical or signed-emergency operator action).

## Rate Limits

| Endpoint | Limit |
|---|---|
| Destination calls | 5/sec/kiosk |
| State reads | 10/sec/dashboard |
| Mode changes | 1/10s/bank |
