# Tracking — Sequence

## Ingest

```mermaid
sequenceDiagram
    participant Carrier
    participant API
    participant DB
    participant Eta as EtaCalculator
    Carrier->>API: scan events
    API->>DB: INSERT ON CONFLICT (shipmentId, externalId) DO NOTHING
    API->>DB: UPDATE shipment.status, currentHubId
    API->>Eta: recompute
    Eta-->>API: newEta
    API->>DB: UPDATE shipment.eta
```

## Customer View

```mermaid
sequenceDiagram
    actor C
    participant API
    participant Cache
    C->>API: GET /track/:trackingNumber
    API->>Cache: shipment:{id}
    alt hit
      Cache-->>API: status + eta
    else miss
      API->>DB: SELECT shipment + scan events
      API->>Cache: SET
    end
    API-->>C: render
```
