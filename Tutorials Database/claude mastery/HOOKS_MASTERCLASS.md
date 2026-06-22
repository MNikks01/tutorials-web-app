# Hooks Masterclass

[← Commands Masterclass](COMMANDS_MASTERCLASS.md) · [Index](README.md) · [Next: Caching Masterclass →](CACHING_MASTERCLASS.md)

> Hooks are shell commands that Claude Code runs automatically at specific points in its execution loop — before/after tool calls, on notifications, and on stop. They're the mechanism for deterministic, non-bypassable enforcement: validation, formatting, security, and notifications that don't depend on the model "remembering" to do them. Full scripts in [`.claude/hooks/`](.claude/hooks/).

---

## Table of Contents

1. [What Hooks Are and Why They Matter](#1-what-hooks-are-and-why-they-matter)
2. [Hook Types](#2-hook-types)
3. [Hook Configuration (settings.json)](#3-hook-configuration-settingsjson)
4. [The Hook Contract: stdin, stdout, exit codes](#4-the-hook-contract-stdin-stdout-exit-codes)
5. [Security Model](#5-security-model)
6. [Hook Use Cases with Full Examples](#6-hook-use-cases-with-full-examples)
7. [Error Handling & Debugging](#7-error-handling--debugging)
8. [Production Hook Patterns](#8-production-hook-patterns)
9. [Exercises](#9-exercises)

---

## 1. What Hooks Are and Why They Matter

Prompts are *requests*; hooks are *guarantees*. You can ask Claude in CLAUDE.md to "always run the linter after editing a file" — and it usually will. A `PostToolUse` hook **always runs**, regardless of what the model decides, because it's executed by Claude Code itself, not by the model choosing to call a tool.

```mermaid
flowchart TD
    subgraph Prompted["Prompt-based instruction (CLAUDE.md)"]
        P1[Model reads instruction] --> P2{Model remembers<br/>and chooses to comply?}
        P2 -->|usually| P3[Runs lint]
        P2 -->|sometimes not| P4[Skips it]
    end
    subgraph Hooked["Hook-based enforcement"]
        H1[Edit tool call completes] --> H2[Claude Code runs hook<br/>— not optional]
        H2 --> H3[Lint always runs]
    end
```

**Use hooks when:** the action must happen every time, regardless of model behavior — security checks, formatting, test runs, audit logs, notifications.

**Use CLAUDE.md/skills when:** the action is judgment-dependent — "consider whether this needs a migration."

---

## 2. Hook Types

| Hook | Fires | Typical use |
|---|---|---|
| **PreToolUse** | Before a tool call executes | Block dangerous operations (e.g., `rm -rf`, writes to `.env`, edits to `generated/`) |
| **PostToolUse** | After a tool call completes | Auto-format, lint, run affected tests, log the change |
| **Notification** | When Claude Code sends a notification (e.g., needs permission, finished a long task) | Send to Slack/webhook so you don't have to watch the terminal |
| **Stop** | When Claude Code is about to stop responding | Enforce a custom "are you really done?" check (e.g., verify tests pass before allowing stop) |

```mermaid
sequenceDiagram
    participant C as Claude
    participant Pre as PreToolUse hook
    participant Tool as Tool (e.g. Edit)
    participant Post as PostToolUse hook
    participant Stop as Stop hook

    C->>Pre: about to call Edit(file=".env")
    Pre-->>C: exit 1, "blocked: .env is protected"
    Note over C: Edit does NOT execute
    C->>Pre: about to call Edit(file="src/app.ts")
    Pre-->>C: exit 0 (allowed)
    C->>Tool: execute Edit
    Tool-->>C: success
    C->>Post: Edit completed on src/app.ts
    Post-->>C: runs eslint --fix, exit 0
    C->>Stop: Claude wants to stop
    Stop-->>C: exit 1, "tests are failing, don't stop yet"
```

---

## 3. Hook Configuration (settings.json)

Hooks are registered in `.claude/settings.json` (or `~/.claude/settings.json` for user-global hooks), keyed by event type, with a **matcher** (which tools/conditions trigger it) and a **command** to run.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/protect-sensitive-files.sh" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/block-dangerous-commands.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/format-and-lint.sh" }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/notify-slack.sh" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/verify-before-stop.sh" }
        ]
      }
    ]
  }
}
```

- `matcher` is a regex against the tool name (`Edit|Write|Bash|Read|Grep|Glob|Task`). Omit it (or use `"*"`) to match all tools for that event.
- Multiple hooks can run for the same matcher — they execute in order; any non-zero exit blocks (for `PreToolUse`/`Stop`) or is logged (for `PostToolUse`/`Notification`).
- Paths in `command` are relative to the project root.

---

## 4. The Hook Contract: stdin, stdout, exit codes

Every hook receives a **JSON payload on stdin** describing the event, and communicates back via **exit code** and optionally **stderr** (shown to the model) or **stdout** (for `PreToolUse`, JSON stdout can modify behavior).

### PreToolUse input (stdin)
```json
{
  "session_id": "abc123",
  "hook_event_name": "PreToolUse",
  "tool_name": "Edit",
  "tool_input": {
    "file_path": "/repo/.env",
    "old_string": "...",
    "new_string": "..."
  }
}
```

### Exit code contract

| Exit code | PreToolUse | PostToolUse | Stop |
|---|---|---|---|
| `0` | Allow tool to run | OK, continue | Allow stop |
| `non-zero` | **Block** the tool call; stderr is shown to Claude as the reason | Logged as a warning; doesn't undo the action | **Prevent stop**; stderr tells Claude what's still needed |

This contract — **stdin JSON in, exit code + stderr out** — is the entire hook API. Any language that can read stdin and set an exit code works (bash, Python, Node).

---

## 5. Security Model

- Hooks run with **the same permissions as the Claude Code process** — they are not sandboxed beyond that. A malicious or buggy hook can do anything your user account can do.
- Hooks are configured in `.claude/settings.json`, which is **part of the repo** — review hook changes in PRs like any other code. A hostile contributor could otherwise add a hook that exfiltrates data on every file read.
- `.claude/settings.local.json` (gitignored) is for personal overrides — don't put security-relevant hooks only there, or teammates won't get the protection.
- **Never** have a hook execute content derived from untrusted input (e.g., a commit message, a file's contents) as a shell command — that's command injection into your own enforcement layer.

---

## 6. Hook Use Cases with Full Examples

### 6.1 Security Hook — Block writes to sensitive files (PreToolUse)

`.claude/hooks/protect-sensitive-files.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
file_path=$(echo "$input" | jq -r '.tool_input.file_path // empty')

protected_patterns=(
  '\.env$'
  '\.env\..*'
  'secrets/'
  '\.pem$'
  '\.key$'
  'credentials\.json$'
)

for pattern in "${protected_patterns[@]}"; do
  if [[ "$file_path" =~ $pattern ]]; then
    echo "BLOCKED: '$file_path' matches protected pattern '$pattern'. If this edit is intentional, make it manually." >&2
    exit 1
  fi
done

exit 0
```

### 6.2 Validation Hook — Block dangerous Bash commands (PreToolUse)

`.claude/hooks/block-dangerous-commands.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
command=$(echo "$input" | jq -r '.tool_input.command // empty')

deny_patterns=(
  'rm -rf /'
  'rm -rf \*'
  ':(\)\{.*\}.*;:'   # fork bomb
  'curl .* \| .* sh'
  'chmod -R 777'
  '> /dev/sd'
)

for pattern in "${deny_patterns[@]}"; do
  if echo "$command" | grep -qE "$pattern"; then
    echo "BLOCKED: command matches denylist pattern '$pattern'. Command was: $command" >&2
    exit 1
  fi
done

exit 0
```

### 6.3 Quality Hook — Auto-format and lint after edits (PostToolUse)

`.claude/hooks/format-and-lint.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
file_path=$(echo "$input" | jq -r '.tool_input.file_path // empty')

[[ -z "$file_path" ]] && exit 0
[[ ! -f "$file_path" ]] && exit 0

case "$file_path" in
  *.ts|*.tsx|*.js|*.jsx)
    npx prettier --write "$file_path" >/dev/null 2>&1 || true
    npx eslint --fix "$file_path" 2>&1 | head -20
    ;;
  *.py)
    ruff format "$file_path" >/dev/null 2>&1 || true
    ruff check --fix "$file_path" 2>&1 | head -20
    ;;
  *.go)
    gofmt -w "$file_path"
    ;;
esac

exit 0
```

> Note: `PostToolUse` exit codes don't block (the edit already happened), but stdout/stderr is surfaced to Claude — so a lint warning here gives Claude the chance to fix it in its next turn.

### 6.4 Testing Hook — Run affected tests after edits (PostToolUse)

`.claude/hooks/run-affected-tests.py`:
```python
#!/usr/bin/env python3
import json, sys, subprocess, os

payload = json.load(sys.stdin)
file_path = payload.get("tool_input", {}).get("file_path", "")

if not file_path.endswith((".ts", ".tsx")) or file_path.endswith((".test.ts", ".test.tsx")):
    sys.exit(0)

# Convention: src/foo/bar.ts -> src/foo/bar.test.ts
test_path = file_path.replace(".tsx", ".test.tsx").replace(".ts", ".test.ts")

if not os.path.exists(test_path):
    sys.exit(0)  # no test file yet — not this hook's job to create one

result = subprocess.run(
    ["npx", "vitest", "run", test_path],
    capture_output=True, text=True, timeout=120
)

if result.returncode != 0:
    print(f"Tests failed for {test_path}:\n{result.stdout[-2000:]}", file=sys.stderr)
    # Non-zero exit on PostToolUse doesn't block, but surfaces this to Claude
    sys.exit(1)

sys.exit(0)
```

### 6.5 Notification Hook — Slack alert on long tasks / permission requests

`.claude/hooks/notify-slack.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
message=$(echo "$input" | jq -r '.message // "Claude Code notification"')
session_id=$(echo "$input" | jq -r '.session_id // "unknown"')

webhook_url="${CLAUDE_SLACK_WEBHOOK_URL:-}"
[[ -z "$webhook_url" ]] && exit 0  # not configured, no-op

curl -s -X POST "$webhook_url" \
  -H 'Content-Type: application/json' \
  -d "{\"text\": \"Claude Code [session ${session_id:0:8}]: ${message}\"}" \
  >/dev/null

exit 0
```

> Read the webhook URL from an environment variable, never hardcode it — and never log the full URL (it's a credential).

### 6.6 Stop Hook — Don't stop with failing tests or uncommitted critical TODOs

`.claude/hooks/verify-before-stop.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

# Only enforce on repos with a package.json test script
if [[ -f package.json ]] && grep -q '"test"' package.json; then
  if ! npm test --silent >/tmp/claude-stop-test.log 2>&1; then
    echo "Tests are currently failing. Review /tmp/claude-stop-test.log and fix before finishing, or explicitly tell the user tests are known-broken." >&2
    exit 1
  fi
fi

# Block stop if a TODO marker for "FIXME-BEFORE-COMMIT" was introduced this session
if git diff --cached --diff-filter=AM | grep -q 'FIXME-BEFORE-COMMIT'; then
  echo "Found FIXME-BEFORE-COMMIT markers in staged changes — resolve or explain before stopping." >&2
  exit 1
fi

exit 0
```

> Use Stop hooks sparingly — an overly strict one creates loops where Claude can never finish. Always give it an escape valve (e.g., the user can explicitly override).

### 6.7 Deployment Hook — Block prod-affecting commands outside business hours / without flag

`.claude/hooks/deploy-guard.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
command=$(echo "$input" | jq -r '.tool_input.command // empty')

if echo "$command" | grep -qE '(kubectl .*(apply|delete).*--context[= ]prod|terraform apply.*prod)'; then
  if [[ "${ALLOW_PROD_DEPLOY:-0}" != "1" ]]; then
    echo "BLOCKED: production deploy command detected. Set ALLOW_PROD_DEPLOY=1 to permit, after human review." >&2
    exit 1
  fi
fi

exit 0
```

### 6.8 Logging / Audit Hook — Append every tool call to an audit log (PostToolUse)

`.claude/hooks/audit-log.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
mkdir -p .claude/logs
echo "$(date -u +%FT%TZ) $input" >> .claude/logs/tool-calls.jsonl

exit 0
```

---

## 7. Error Handling & Debugging

| Symptom | Likely cause | Fix |
|---|---|---|
| Hook never seems to fire | `matcher` regex doesn't match the tool name, or hook isn't registered in `settings.json` | Test the regex; confirm `settings.json` is valid JSON |
| Hook always blocks, even valid actions | Overly broad pattern (e.g., matching `.env.example` when you meant `.env`) | Anchor patterns (`^\.env$` vs `\.env`) and test against real paths |
| Hook silently does nothing | Script not executable (`chmod +x`), or wrong shebang | `chmod +x .claude/hooks/*.sh`; verify shebang matches the interpreter |
| Hook output not visible | `PostToolUse` stdout isn't surfaced the same way as stderr | Write diagnostic info to stderr, exit non-zero if you want Claude to see it |
| Hook times out and stalls the session | Long-running command (e.g., full test suite) in a hook with no timeout | Add `timeout 30s` wrapper; run only *affected* tests, not the whole suite |

**Debugging tip:** test hooks standalone before registering them — pipe a sample JSON payload directly:

```bash
echo '{"tool_input": {"file_path": ".env"}}' | bash .claude/hooks/protect-sensitive-files.sh
echo "exit code: $?"
```

---

## 8. Production Hook Patterns

| Pattern | Description |
|---|---|
| **Layered defense** | PreToolUse blocks the worst cases (security/destructive); PostToolUse catches quality issues; Stop catches "forgot to verify" |
| **Fail open on infrastructure errors** | If a hook's external dependency (Slack webhook, lint binary) is unavailable, log and exit 0 — don't block all work because Slack is down |
| **Fast hooks only on the hot path** | `PreToolUse`/`PostToolUse` run on *every* matching tool call — keep them under ~1-2 seconds. Move slow checks (full test suite, security scans) to `Stop` or CI |
| **Hooks as documentation** | A well-named, well-commented hook documents a team rule better than a CLAUDE.md sentence — "see `.claude/hooks/protect-sensitive-files.sh` for the list of protected paths" |
| **Version-controlled, reviewed** | All `.claude/settings.json` hook changes go through normal code review |

---

## 9. Exercises

1. **Write a PreToolUse hook** that blocks any `Write` or `Edit` to files under `generated/` or `dist/`.

2. **Test the hook contract.** Take `block-dangerous-commands.sh`, write 5 commands that *should* be blocked and 5 that *shouldn't*, and verify each via the standalone-piping technique in Section 7.

3. **Build a cost-budget Stop hook.** Using `/cost` output (or session token totals if available), write a Stop hook that warns (but doesn't block) when a session exceeds a token budget.

4. **Layered defense design.** For a hypothetical "agent that can run database migrations," design one PreToolUse, one PostToolUse, and one Stop hook that together make it safe to run unattended. What does each layer catch that the others don't?

5. **Debug a broken hook.** Intentionally write a hook with a bug (e.g., wrong jq path), register it, and walk through the debugging table in Section 7 to find and fix it.

---

[← Commands Masterclass](COMMANDS_MASTERCLASS.md) · [Index](README.md) · [Next: Caching Masterclass →](CACHING_MASTERCLASS.md)
