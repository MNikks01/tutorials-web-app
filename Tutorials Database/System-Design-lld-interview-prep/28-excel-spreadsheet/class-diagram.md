# Excel — Class Diagram

```mermaid
classDiagram
    class Workbook { -name; -sheets[]; -namedRanges; -depGraph: DependencyGraph; -engine: CalcEngine }
    class Sheet { -name; -cells: Map }
    class Cell { -address; -rawInput; -value; -formula?; -format }
    class CellAddress { -sheet; -row; -col }
    class Formula { -ast: Node }
    class Node { <<abstract>> }
    class Literal { -value }
    class CellRef { -address; -absolute }
    class RangeRef { -from; -to }
    class BinaryOp { -op; -left; -right }
    class FunctionCall { -name; -args[] }
    class DependencyGraph {
      -inputs: Map~addr, addr[]~
      -dependents: Map~addr, Set~addr~~
      +update(addr, deps[])
      +affected(addr) addr[]
    }
    class CalcEngine { +evaluate(workbook, addr) any; +recalc(workbook, changed) void }
    class IFunction { <<interface>> +call(args, ctx) any }
    class SumFn
    class IfFn
    class VlookupFn

    Workbook "1" o-- "*" Sheet
    Workbook --> DependencyGraph
    Workbook --> CalcEngine
    Sheet "1" o-- "*" Cell
    Cell --> Formula
    Formula --> Node
    Node <|-- Literal
    Node <|-- CellRef
    Node <|-- RangeRef
    Node <|-- BinaryOp
    Node <|-- FunctionCall
    IFunction <|.. SumFn
    IFunction <|.. IfFn
    IFunction <|.. VlookupFn
```
