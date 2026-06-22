# Elevator System — API Design

Most input is hardware (physical button presses), but a REST + WebSocket surface exists for:
- Mobile pre-call apps
- Building management dashboards
- Maintenance & emergency operations

Base URL: `https://api.elevator.example.com/v1`

---

## POST /buildings/:buildingId/hall-calls

Submit a hall call (typically from a mobile app or a smart button).

**Request**
```json
{
  "floor": 5,
  "direction": "UP",
  "riderHint": { "destinationFloor": 12, "groupSize": 1 }
}
```

**Response 202**
```json
{
  "requestId": "req_01H...",
  "assignedElevatorId": "E2",
  "estimatedArrivalSeconds": 18
}
```

**Errors**: `BUILDING_NOT_FOUND` (404), `INVALID_FLOOR` (400), `FIRE_MODE_ACTIVE` (503).

---

## POST /buildings/:buildingId/elevators/:elevatorId/cabin-calls

Press a destination button inside the cabin (used by accessible-input devices).

**Request**
```json
{ "destinationFloor": 12 }
```

**Response 200**
```json
{ "queued": true, "elevatorId": "E2", "destinationFloor": 12 }
```

---

## GET /buildings/:buildingId/state

Real-time state snapshot for dashboards.

**Response 200**
```json
{
  "buildingId": "BLD-001",
  "elevators": [
    { "id": "E1", "floor": 7, "direction": "UP", "state": "MOVING_UP", "queue": [10, 14], "load": 320, "capacity": 1000 },
    { "id": "E2", "floor": 1, "direction": "IDLE", "state": "IDLE", "queue": [], "load": 0, "capacity": 1000 }
  ],
  "floors": [
    { "floorNumber": 1, "up": false, "down": false }
  ],
  "mode": "NORMAL"
}
```

---

## POST /buildings/:buildingId/mode

Admin: set building-wide mode.

**Request**
```json
{ "mode": "FIRE", "reason": "Drill 2026-06-03", "operatorId": "ops_42" }
```

**Response 200**
```json
{ "mode": "FIRE", "activatedAt": "...", "operatorId": "ops_42" }
```

Modes: `NORMAL | FIRE | EARTHQUAKE | LOCKDOWN`.

---

## POST /buildings/:buildingId/elevators/:elevatorId/maintenance

Admin: take an elevator in/out of service.

**Request**
```json
{ "action": "OUT_OF_SERVICE", "reason": "Cable inspection" }
```

---

## WebSocket /buildings/:buildingId/stream

Live state events.

```json
{ "type": "ELEVATOR_STATE_CHANGED", "elevatorId": "E1", "state": "STOPPED_AT_FLOOR", "floor": 7, "at": "..." }
{ "type": "HALL_CALL", "floor": 5, "direction": "UP", "assignedElevatorId": "E2" }
{ "type": "MODE_CHANGED", "mode": "FIRE" }
```

---

## Validation

- `floor` must be in `[building.minFloor, building.maxFloor]`.
- `direction` ∈ `UP | DOWN`.
- A hall-call request to a floor at the top of the building with `direction=UP` is rejected (`INVALID_DIRECTION_FOR_FLOOR`).
- Cabin-call destination must differ from the current floor.

## Error Envelope

Standard:
```json
{ "error": { "code": "FIRE_MODE_ACTIVE", "message": "Building is in fire mode", "details": {} } }
```

## Auth

- Mobile pre-call: bearer JWT with `building:request` scope.
- Admin: bearer JWT with `building:admin` scope.
- All admin actions audit-logged with operator identity.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /hall-calls` | 5 rps per user |
| `POST /mode` | 1 per 10 s per building |
| `GET /state` | 10 rps per dashboard session (use WS instead) |
