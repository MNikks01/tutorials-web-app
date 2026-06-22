# Search Autocomplete — Class Diagram

```mermaid
classDiagram
    class TrieNode { -children: Map; -topK: Heap~Query~ }
    class Trie { +insert(q, freq); +suggest(prefix, k) Query[] }
    class Query { -text; -frequency; -lastSelectedAt }
    class IRanker { <<interface>> +score(q, ctx) number }
    class FrequencyRanker
    class RecencyDecayRanker
    class PersonalizedRanker { -userHistory }
    class AutocompleteService { -trie; -ranker; +suggest(prefix, user); +select(query) }
    class FrequencyUpdater { +bumpAsync(query) }

    Trie --> TrieNode
    AutocompleteService --> Trie
    AutocompleteService --> IRanker
    AutocompleteService --> FrequencyUpdater
    IRanker <|.. FrequencyRanker
    IRanker <|.. RecencyDecayRanker
    IRanker <|.. PersonalizedRanker
```
