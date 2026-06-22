# Dictionary — Sequence Diagrams

## Lookup

```mermaid
sequenceDiagram
    actor U
    participant S as DictionaryService
    U->>S: lookup("running")
    S->>S: exact in trie? no
    S->>Lemma: lemmaOf
    Lemma-->>S: "run"
    S->>Trie: get("run")
    Trie-->>S: Word
    S-->>U: Word
```

## Suggest

```mermaid
sequenceDiagram
    actor U
    participant S
    U->>S: suggest("rec", k=10)
    S->>Trie: complete("rec", 10)
    Trie-->>S: words sorted by frequency
    S-->>U: list
```

## Spell Correct

```mermaid
sequenceDiagram
    actor U
    participant S
    U->>S: lookup("recive")
    S->>Trie: not found
    S->>BkTree: query("recive", maxDist=2)
    BkTree-->>S: ["receive", "revive"]
    S-->>U: "did you mean…"
```
