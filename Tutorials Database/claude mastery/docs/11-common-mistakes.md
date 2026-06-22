# Section 11 — Common Mistakes

[← Workflow Playbooks](10-playbooks.md) · [Index](README.md) · [Next: 30-Day Roadmap →](12-roadmap.md)

---

## 11.1 Beginner
| Mistake | Why it happens | Fix |
|---|---|---|
| Vague prompts ("fix it") | Assume Claude has context it doesn't | Goal + files + acceptance |
| Expecting cross-session memory | Anthropomorphizing | Persist facts in CLAUDE.md/files |
| Pasting whole files/repos | "More context = better" | Point to paths; paste only the relevant slice |
| Accepting code blindly | Trust without review | Read the diff; run tests |
| No CLAUDE.md | Don't know it exists | Add a tight one early |

## 11.2 Intermediate
| Mistake | Why | Fix |
|---|---|---|
| One endless session | Convenience | Fresh session per task |
| Letting it code before planning | Impatience | Plan Mode for non-trivial work |
| Refactoring without tests | Overconfidence | Characterization tests first |
| Ignoring token cost of tool output | Invisible | Filter logs; Grep not cat |
| Stale CLAUDE.md/commands | Drift | Keep synced with manifest |

## 11.3 Advanced
| Mistake | Why | Fix |
|---|---|---|
| Multi-agent for everything | Hype | Use only for fan-out/quality gates |
| RAG dumping many chunks | "Recall over precision" | Few high-relevance chunks + re-rank |
| No evals for agents | Hard to measure | Golden tasks before scaling |
| Unbounded agent loops | Missing guards | Cap iterations + token budget |
| Trusting model output as SQL/shell | Underrating injection | Validate/sanitize all tool inputs |
| Over-stuffing context window | Fear of missing info | Middle band; summarize; sub-agents |
| Rephrasing stable prompts mid-session | Not knowing about caching | Keep prefixes byte-stable for cache hits |

---

[← Workflow Playbooks](10-playbooks.md) · [Index](README.md) · [Next: 30-Day Roadmap →](12-roadmap.md)
