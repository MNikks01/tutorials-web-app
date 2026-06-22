# Appendix — Cheat Sheet & Checklists

[← Personal Recommendations](13-recommendations.md) · [Index](README.md)

---

## Quick Reference Cheat Sheet

**Prompt skeleton:** `Goal + Inputs(files) + Constraints + Acceptance + Output format`
**Token savers:** point > paste · Grep > cat · ranged reads · fresh sessions · sub-agents · tight CLAUDE.md · stable prefixes (cache)
**Quality boosters:** plan first · done-criteria up front · few-shot real file · list assumptions · request a diff · positive examples > prohibitions
**Agent must-haves:** typed/validated tools · evals · iteration+token caps · logging · input sanitization · "when to call" in tool descriptions
**Refactor rule:** never without green tests · small steps · separate refactor from behavior commits
**Bug rule:** exact error → hypothesis → failing test → minimal fix

## Master Checklist (pin this)

```
PER TASK
☐ Fresh session, clear goal + acceptance
☐ Pointed to exact files/paths (or pasted exact error/spec)
☐ Plan reviewed (if non-trivial)
☐ Diff read, tests run, before accepting

PER REPO
☐ Tight CLAUDE.md (commands incl. single-test, conventions, do/don't, gotchas)
☐ docs/architecture.md + conventions.md
☐ ADRs for big decisions

PER AGENT
☐ Evals exist and pass
☐ Tools typed, validated, logged, minimal
☐ Iteration + token budget caps
☐ No raw model output to shell/db/http
```

## Model quick reference (as of 2026)

| Model | ID | Notes |
|---|---|---|
| Claude Opus 4.8 | `claude-opus-4-8` | Most capable; default for hard/agentic work; 1M context |
| Claude Sonnet 4.6 | `claude-sonnet-4-6` | Best speed/intelligence balance for high volume |
| Claude Haiku 4.5 | `claude-haiku-4-5` | Fastest/cheapest for simple, latency-critical tasks |

API best-practice defaults: `thinking: {type: "adaptive"}`, `output_config: {effort: "high"}` (or `"xhigh"` for coding/agentic), prompt caching on stable prefixes, stream for large outputs.

---

[← Personal Recommendations](13-recommendations.md) · [Index](README.md)
