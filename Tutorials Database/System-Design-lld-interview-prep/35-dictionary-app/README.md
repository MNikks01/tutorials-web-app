# Dictionary App

> Companies: Google, Apple, language-learning apps. Tests Trie, prefix search, lemmatization.

## 1. Problem Statement

Look up words: meaning, synonyms, examples, audio. Autocomplete prefix as user types; handle plurals/conjugations.

## 2. Requirements

### Functional
- Lookup by exact word.
- Prefix suggestions.
- Spell-correction.
- Synonyms, antonyms, examples.
- Audio pronunciation.
- Offline cached recents.

### Non-Functional
- Suggestion p99 < 50ms.

### Out of scope
- Translation.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **Word** — (text, partOfSpeech, definitions[], examples[]).
- **Definition** — (gloss, examples[]).
- **Trie** — prefix index.
- **Lemmatizer** — base form lookup.
- **SpellCorrector** — edit-distance.

## 5. Domain Model
Trie holds canonical lemmas; lookup tries exact, then lemma, then spell-corrected.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (corrector), Composite (definitions/sub-defs).

## 12. SOLID
Standard.

## 13. Concurrency
Read-heavy; safe.

## 14. Scalability
Static index; CDN-cacheable.

## 15. Reliability
Index immutable; load from snapshot.

## 16. Security
Read-only.

## 17. Extensibility
Multiple languages via per-locale tries.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Trie for prefix | DAWG | Trie simpler; DAWG saves space |
| BK-tree for spell-correct | Levenshtein on top-K | BK-tree gives O(log N) for fuzzy |

## 19. Interview Discussion

**Q: How autocomplete?**
A: Walk trie to prefix node; collect top-N descendants ranked by frequency.

**Q: Spell correction?**
A: BK-tree on lemmas; query returns words within edit distance 2.

## 20. Roadmap
v1 — exact + prefix.
v2 — lemma + corrector.
v3 — multi-locale + audio.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Prefix returns ranked suggestions.
- Lemma "ran" → "run".
- Misspelling "recive" → "receive".
