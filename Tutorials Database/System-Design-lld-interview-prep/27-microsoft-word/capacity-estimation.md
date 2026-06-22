# Microsoft Word — Capacity Estimation

- Per-doc 200 KB avg.
- 100M docs × 200 KB = 20 TB primary; tier history to cold.
- Local memory: ~50 MB working set per open doc.
- Render latency goal < 16ms requires incremental layout.
