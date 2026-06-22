# Excel — Capacity Estimation

- Cell sparse: ~10K non-empty / typical sheet.
- Per cell ~100 B → ~1 MB/sheet.
- Workbook avg ~5 MB.
- Recalc closure typically < 1K cells; eval in < 10ms.
