# Delivery Tracking — Class Diagram

```mermaid
classDiagram
    class Shipment { -id; -origin; -destination; -status; -eta; -currentHubId? }
    class ScanEvent { -shipmentId; -externalId; -type; -hubId?; -ts; -notes }
    class Hub { -id; -name; -location; -tz }
    class Route { -fromHub; -toHub; -mode; -avgDurationHours }
    class DeliveryAttempt { -shipmentId; -attemptNo; -ts; -outcome }
    class IEtaCalculator { <<interface>> +eta(shipment) Date }
    class HeuristicEta
    class MlEta
    class IScanIngest { <<interface>> +ingest(events[]) void }
    class TrackingService

    Shipment "1" o-- "*" ScanEvent
    Shipment "1" o-- "*" DeliveryAttempt
    Route --> Hub
    TrackingService --> IEtaCalculator
    IEtaCalculator <|.. HeuristicEta
    IEtaCalculator <|.. MlEta
    IScanIngest <|.. TrackingService
```
