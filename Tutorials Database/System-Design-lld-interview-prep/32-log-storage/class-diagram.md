# Log Storage — Class Diagram

```mermaid
classDiagram
    class LogEvent { -service; -ts; -level; -message; -fields }
    class IIngestor { <<interface>> +accept(events[]) void }
    class HttpIngestor
    class AgentIngestor
    class IBuffer { <<interface>> +produce; +consume }
    class KafkaBuffer
    class IIndexer { <<interface>> +index(events[]) void }
    class EsIndexer
    class ClickhouseIndexer
    class IColdStore { <<interface>> +flush(segment) void; +query(q) Iter }
    class S3ParquetStore
    class QueryService { +search(q) Iter~LogEvent~ }
    class RetentionJob { +runDaily() void }
    class IAlert { <<interface>> +check(event) }
    class PatternAlert

    IIngestor <|.. HttpIngestor
    IIngestor <|.. AgentIngestor
    IIngestor --> IBuffer
    IBuffer <|.. KafkaBuffer
    IBuffer --> IIndexer
    IIndexer <|.. EsIndexer
    IIndexer <|.. ClickhouseIndexer
    QueryService --> IIndexer
    QueryService --> IColdStore
    RetentionJob --> IIndexer
    RetentionJob --> IColdStore
    IColdStore <|.. S3ParquetStore
    IAlert <|.. PatternAlert
```
