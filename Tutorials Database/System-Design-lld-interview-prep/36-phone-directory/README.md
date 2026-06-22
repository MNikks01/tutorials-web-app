# Phone Directory

> Companies: phone manufacturers; Google Contacts. Tests Bloom filter or bitset for available-number tracking.

## 1. Problem Statement

LeetCode 379-style: maintain pool of phone numbers; `get()` reserves; `check()` returns availability; `release()` frees.

## 2. Requirements

### Functional
- `get()` → number or -1.
- `check(n)` → bool.
- `release(n)` → void.

### Non-Functional
- O(1) operations.
- Memory ~ O(maxNumbers).

## 3. Capacity
maxNumbers up to 10K (LeetCode); for real telco 10B+.

## 4. Core Entities
- **PhoneDirectory** — bitset + queue.

## 5. Domain Model
Two structures:
- BitSet of size N for O(1) `check`.
- Queue of available numbers for O(1) `get`.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
Trivial.

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
In-memory.

## 11. Patterns
Strategy (allocation: lowest-first vs LRU).

## 12. SOLID
Standard.

## 13. Concurrency
Atomic on get/release.

## 14. Scalability
For 10B numbers: chunked allocation; per-range workers.

## 15. Reliability
Persist available set on shutdown.

## 16. Security
N/A.

## 17. Extensibility
Country code partitioning.

## 18. Tradeoffs
Bitset memory vs simplicity.

## 19. Interview Discussion

**Q: How to get O(1) get?**
A: Queue of available numbers.

**Q: Why bitset?**
A: O(1) check + low memory.

## 20. Roadmap
v1 — bitset + queue.
v2 — country partitions.
v3 — LRU recycle policy (avoid immediate reuse).

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
LeetCode 379 examples.
