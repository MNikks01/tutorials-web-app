# Unix find — Class Diagram

```mermaid
classDiagram
    class IFilter { <<interface>> +matches(node, ctx) bool }
    class AndFilter { -children }
    class OrFilter { -children }
    class NotFilter { -child }
    class NameFilter { -glob }
    class SizeFilter { -op; -value }
    class TypeFilter { -kind }
    class MtimeFilter { -days }
    class DepthFilter { -min; -max }
    class FindEngine { -root: IFilter; -sink; +walk(rootPath) void }
    class IOutputSink { <<interface>> +emit(path) void }
    class PrintSink
    class CountSink
    class ActionSink

    IFilter <|.. AndFilter
    IFilter <|.. OrFilter
    IFilter <|.. NotFilter
    IFilter <|.. NameFilter
    IFilter <|.. SizeFilter
    IFilter <|.. TypeFilter
    IFilter <|.. MtimeFilter
    IFilter <|.. DepthFilter
    AndFilter o-- IFilter
    OrFilter o-- IFilter
    NotFilter o-- IFilter
    FindEngine --> IFilter
    FindEngine --> IOutputSink
    IOutputSink <|.. PrintSink
    IOutputSink <|.. CountSink
    IOutputSink <|.. ActionSink
```
