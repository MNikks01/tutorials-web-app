# Dictionary — Class Diagram

```mermaid
classDiagram
    class Word { -text; -pos; -definitions[]; -synonyms[]; -antonyms[]; -frequency; -audioUrl }
    class Definition { -gloss; -examples[] }
    class TrieNode { -children: Map; -word?: Word; -topK?: Word[] }
    class Trie { +insert(w); +complete(prefix, k) Word[] }
    class Lemmatizer { +lemmaOf(s) string }
    class BkTreeNode { -word; -children: Map~edit, BkTreeNode~ }
    class BkTree { +insert; +query(s, maxDist) Word[] }
    class DictionaryService { -trie; -lemma; -bktree }

    Word "1" o-- "*" Definition
    Trie --> TrieNode
    BkTree --> BkTreeNode
    DictionaryService --> Trie
    DictionaryService --> Lemmatizer
    DictionaryService --> BkTree
```
