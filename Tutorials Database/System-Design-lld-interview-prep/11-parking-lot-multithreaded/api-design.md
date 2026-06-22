# Parking Lot Multi-Threaded — API Design

Same surface as `01-parking-lot/api-design.md`. The differences are headers/semantics that surface concurrency:

## Concurrency-Specific Headers

| Header | Direction | Meaning |
|---|---|---|
| `Retry-After: <seconds>` | response | Returned with `503` when contention exceeds bounded retries. |
| `X-Allocation-Attempts` | response | Number of CAS retries the server performed; for debugging. |
| `X-Lock-Wait-Ms` | response | Total time waiting on locks; for tuning. |

## Error Codes

| Code | HTTP | Meaning |
|---|---|---|
| `CONTENTION_EXCEEDED` | 503 | Server retried CAS N times without success — client should retry. |
| `LOCK_TIMEOUT` | 504 | Lock acquisition timed out (stripe locks). |
| `LOT_FULL` | 409 | All compatible spots are occupied. |

## Idempotency Reinforced

Under contention, retries are routine. **Every** allocation request must include `Idempotency-Key` (UUIDv4). Server caches `(key, gateId) → response` for 24 h.

## Endpoints (delta from base)

### POST /tickets
Same body; documented behavior:
1. Server attempts allocation with bounded CAS retries (≤ 5).
2. On exhaustion: 503 + `Retry-After: 2`.
3. On lock-based path: lock wait > 100 ms = 504.

The client SDK auto-retries 503s with jittered exponential backoff (max 3 retries).
