# Phone Directory — Class Diagram

```mermaid
classDiagram
    class PhoneDirectory {
      -avail: Set~int~
      -queue: Queue~int~
      -max: int
      +get() int
      +check(n) bool
      +release(n) void
    }
    class IAllocationStrategy { <<interface>> +next(avail) int }
    class LowestFirstStrategy
    class LruRecycleStrategy

    PhoneDirectory --> IAllocationStrategy
    IAllocationStrategy <|.. LowestFirstStrategy
    IAllocationStrategy <|.. LruRecycleStrategy
```
