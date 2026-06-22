# Delivery Tracking System

> Companies: Amazon Logistics, FedEx, UPS, DHL, Delhivery. Tests event ingestion, milestone tracking, ETA computation.

## 1. Problem Statement

Track shipment lifecycle from pickup to delivery: scans at hubs, route legs, delivery attempts, exceptions. Provide customer tracking page with ETA.

## 2. Requirements

### Functional
- Ingest scan events (pickup, in-hub, out-for-delivery, delivered, exception).
- Compute current status + ETA.
- Customer + sender views.
- Exception handling (failed delivery, lost).

### Non-Functional
- p99 update < 5s after scan.
- ETA accuracy ± 1h.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

- **Shipment** (id, sender, recipient, addr, dims, weight, status, eta).
- **ScanEvent** (shipmentId, type, location, ts).
- **Hub** + **Route** (hub graph).
- **DeliveryAttempt**.
- **EtaCalculator**.

## 5. Domain Model

Shipment moves through hubs along routes. Each scan updates status. ETA = current location → final via route graph distance + historical leg durations.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Shipment: CREATED → PICKED → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED / FAILED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (ETA calculator), Observer (status webhooks), State (shipment), Adapter (carrier event format).

## 12. SOLID
Standard.

## 13. Concurrency
Idempotent ingestion via external event id.

## 14. Scalability
- Kafka ingest, idempotent consumers.
- Status cached in Redis.

## 15. Reliability
- Reconcile against carriers daily.

## 16. Security
- Customer auth on tracking page; tokenized link otherwise.

## 17. Extensibility
- ML ETA predictor.
- Photo on delivery (PoD).

## 18. Tradeoffs
Heuristic vs ML ETA — heuristic at v1; ML later.

## 19. Interview Discussion

**Q: How compute ETA?**
A: From current hub, sum expected leg durations to destination + last-mile.

**Q: How dedupe scan events?**
A: External event id UNIQUE.

## 20. Roadmap
v1 — scans + status.
v2 — ETA, exceptions.
v3 — ML ETA, PoD.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Duplicate scan ingested once.
- ETA changes when scanned at next hub.
