# Phone Directory — Sequence

```mermaid
sequenceDiagram
    actor C
    participant PD
    C->>PD: get()
    PD-->>C: 0 (next available)
    C->>PD: check(0)
    PD-->>C: false (now used)
    C->>PD: release(0)
    PD-->>C: ok
    C->>PD: check(0)
    PD-->>C: true (available again)
```
