# Email Service — Sequences

## Send

```mermaid
sequenceDiagram
    participant API
    participant Sup as Suppression
    participant Sign as DKIM
    participant SMTP
    API->>Sup: address suppressed?
    alt allowed
      API->>Sign: sign with domain key
      API->>SMTP: send
      SMTP-->>API: 250 OK
      API->>DB: status=SENT
    else
      API->>DB: status=SUPPRESSED
    end
```

## Open tracking

```mermaid
sequenceDiagram
    participant Reader
    participant Server
    Reader->>Server: GET /track/open/{id}.png
    Server->>DB: INSERT open_event
    Server-->>Reader: 1x1 px
```
