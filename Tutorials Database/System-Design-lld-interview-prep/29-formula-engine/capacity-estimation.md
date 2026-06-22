# Formula Engine — Capacity Estimation

- Parsing: ~1µs / token; typical formula 20 tokens → 20µs.
- Eval: O(AST size) excluding cell refs.
- Throughput: 100K+ evals/sec/core for small formulas.
