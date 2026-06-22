# Undo/Redo — Capacity Estimation

- 1,000-entry history × ~100 B/cmd = 100 KB per document.
- Bounded; no concerns at single-document scale.
- Persistent variant: 100 KB × users × docs — trim aggressively.
