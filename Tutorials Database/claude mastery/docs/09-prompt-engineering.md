# Section 9 — Advanced Prompt Engineering

[← Existing Codebases](08-existing-codebases.md) · [Index](README.md) · [Next: Workflow Playbooks →](10-playbooks.md)

---

## 9.1 Universal anatomy of a strong prompt

```
ROLE/CONTEXT (optional): you are working in <repo/stack>.
GOAL: <one sentence + done-criteria>
INPUTS: <files/paths/errors/specs>
CONSTRAINTS: <versions, style, do-not-touch, no new deps>
PROCESS: <plan first | minimal diff | write test>
OUTPUT FORMAT: <plan | diff | function | doc>
```

## 9.2 Planning prompts
```
Before writing any code, produce an implementation plan for: <feature>.
Include: files to change, order of steps, risks/unknowns, and how we'll verify.
Do not edit yet — wait for my approval.
```

## 9.3 Coding prompts
```
Implement <feature> in <files>.
Constraints: <stack/versions>; match existing patterns in <example file>.
Output: minimal diff + one focused test. Run the test and report results.
```

## 9.4 Refactoring prompts
```
Refactor <target> to <goal: e.g., extract service, remove duplication>.
Behavior must not change. First ensure tests cover it (add characterization tests if missing).
Do it in small steps; show the diff per step.
```

## 9.5 Debugging prompts
```
Bug: <symptom>. Exact error:
<paste stack trace>
Repro: <steps>.
Form a hypothesis, confirm it with a targeted read or a failing test, THEN fix minimally.
Explain the root cause in 2 lines.
```

## 9.6 Documentation prompts
```
Document <module> for a new engineer.
Format: purpose (2 lines), public API table, data flow (Mermaid), gotchas.
Derive from the code; mark anything you're inferring as "assumption".
Keep it under one page.
```

## 9.7 Architecture prompts
```
Propose 2-3 architectures for <requirement> given constraints <…>.
For each: Mermaid diagram, tradeoffs (cost, complexity, scale), and when to pick it.
Recommend one and justify in 3 bullets.
```

## 9.8 Expert techniques

| Technique | Effect |
|---|---|
| **Done-criteria up front** | Claude self-verifies against it |
| **"Plan, wait for approval"** | Cheap correction before expensive code |
| **Few-shot with a real file** | Locks in your idioms |
| **"Point, don't paste"** | Lets Claude fetch precisely; saves tokens |
| **Ask for the narrowest output** | Less cost, easier review |
| **"List assumptions you made"** | Surfaces silent wrong guesses |
| **Negative constraints** ("don't touch X") | Prevents scope creep |
| **Request a diff** | Reviewable, minimal changes |
| **Positive examples > prohibitions** | "Do it like this" beats "don't do that" |

---

[← Existing Codebases](08-existing-codebases.md) · [Index](README.md) · [Next: Workflow Playbooks →](10-playbooks.md)
