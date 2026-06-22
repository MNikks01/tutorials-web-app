# Formula Engine — Class Diagram

```mermaid
classDiagram
    class Lexer { +tokenize(s) Token[] }
    class Token { -kind; -text; -pos }
    class Parser { +parse(tokens) Node }
    class Node { <<abstract>> +eval(ctx) Value }
    class Literal
    class CellRef
    class RangeRef
    class UnaryOp
    class BinaryOp
    class FunctionCall
    class Evaluator
    class FunctionRegistry { +register(name, fn); +get(name) IFunction }
    class IFunction { <<interface>> +call(args, ctx) Value }
    class SumFn
    class IfFn
    class VlookupFn
    class EvalContext { +cellValue(addr) Value; +namedRange(name) Value }

    Lexer ..> Token
    Parser ..> Node
    Node <|-- Literal
    Node <|-- CellRef
    Node <|-- RangeRef
    Node <|-- UnaryOp
    Node <|-- BinaryOp
    Node <|-- FunctionCall
    Evaluator --> EvalContext
    Evaluator --> FunctionRegistry
    IFunction <|.. SumFn
    IFunction <|.. IfFn
    IFunction <|.. VlookupFn
```
