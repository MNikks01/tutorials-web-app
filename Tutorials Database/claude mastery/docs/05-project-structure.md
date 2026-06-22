# Section 5 — Claude Project Structure Best Practices

[← Token Optimization](04-token-optimization.md) · [Index](README.md) · [Next: Mastering CLAUDE.md →](06-claude-md.md)

---

## 5.1 Ideal repository layout

```text
repo/
├── CLAUDE.md                 # primary agent instructions (commands, conventions, map)
├── AGENTS.md                 # optional: agent rules for tools that read it
├── README.md                 # human onboarding: purpose + quickstart
├── .env.example              # required config keys (no secrets)
├── package.json              # accurate scripts/deps (ground truth)
├── tsconfig.json             # path aliases, strictness
├── docker-compose.yml        # service topology
├── docs/
│   ├── architecture.md       # system overview + Mermaid diagram
│   ├── conventions.md        # naming, error handling, testing style
│   ├── adr/                  # architecture decision records
│   │   └── 0001-...md
│   └── specs/                # feature specs / requirements
│       └── feature-x.md
├── src/
│   ├── index.ts              # clear entry point
│   ├── modules/<domain>/     # domain-grouped, not type-grouped at scale
│   └── ...
└── tests/
```

## 5.2 Which documents should exist, why, when Claude reads them, how it uses them

| Document | Why it matters | When Claude reads it | How Claude uses it |
|---|---|---|---|
| CLAUDE.md | Persistent rules & map | Every turn | Governs commands, style, boundaries |
| README.md | Human + agent onboarding | Early/exploration | Setup, scripts, intent |
| docs/architecture.md | Boundaries & data flow | When task spans modules | Avoids wrong cross-module edits |
| docs/conventions.md | Consistency | When writing code | Matches your idioms |
| docs/adr/* | Why decisions were made | When changing a decided area | Prevents re-litigating settled choices |
| docs/specs/* | Requirements/acceptance | When implementing a feature | Defines done-criteria |
| .env.example | Config contract | Config/infra tasks | Wires env correctly |

## 5.3 Principles

- **Group by domain at scale** (`modules/billing/…`) so a task touches one folder.
- **Co-locate** code, tests, and a short README per major module.
- **One source of truth** per fact; link rather than duplicate.
- **Discoverability:** every important doc is linked from CLAUDE.md or README so Claude can find and fetch it on demand.

---

[← Token Optimization](04-token-optimization.md) · [Index](README.md) · [Next: Mastering CLAUDE.md →](06-claude-md.md)
