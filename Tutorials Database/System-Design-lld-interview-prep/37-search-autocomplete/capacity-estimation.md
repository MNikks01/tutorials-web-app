# Autocomplete — Capacity

- 10M unique queries × ~30B node × 10 chars avg = ~3 GB trie.
- topK cache per node: K=10 × 30 B × 10M nodes ≈ 3 GB.
- Total ~6 GB per server; cluster horizontal.
- 100K suggest/sec; <10ms p99.
