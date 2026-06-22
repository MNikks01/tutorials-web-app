# Search Engine — Class Diagram

```mermaid
classDiagram
    class Doc { -id; -url; -title; -body; -fields }
    class Token { -term; -position }
    class Posting { -docId; -termFreq; -positions[] }
    class InvertedIndex { -map: Map~term, Posting[]~ }
    class Crawler { +crawl(seed) Doc[] }
    class ITokenizer { <<interface>> +tokenize(text) Token[] }
    class StandardTokenizer
    class IRanker { <<interface>> +score(doc, query) number }
    class Bm25Ranker
    class PageRankRanker
    class QueryParser { +parse(q) Node }
    class QueryNode { <<abstract>> }
    class TermNode
    class PhraseNode
    class BoolNode
    class FilterNode
    class Searcher { +search(query) Result[] }

    Doc "1" o-- "*" Token
    InvertedIndex "1" o-- "*" Posting
    Crawler --> Doc
    Searcher --> InvertedIndex
    Searcher --> IRanker
    IRanker <|.. Bm25Ranker
    IRanker <|.. PageRankRanker
    QueryNode <|-- TermNode
    QueryNode <|-- PhraseNode
    QueryNode <|-- BoolNode
    QueryNode <|-- FilterNode
    QueryParser ..> QueryNode
    ITokenizer <|.. StandardTokenizer
    Searcher --> ITokenizer
```
