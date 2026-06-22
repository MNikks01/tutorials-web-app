# Hooks Masterclass: Automating Claude Code Workflows

## Table of Contents

1. [What Are Hooks?](#1-what-are-hooks)
2. [Hook Types](#2-hook-types)
3. [Hook Configuration](#3-hook-configuration)
4. [Hook Security Model](#4-hook-security-model)
5. [Writing Hook Scripts](#5-writing-hook-scripts)
6. [Hook Use Cases](#6-hook-use-cases)
7. [Hook Error Handling](#7-hook-error-handling)
8. [Hook Debugging](#8-hook-debugging)
9. [Production Hook Examples](#9-production-hook-examples)
10. [Best Practices](#10-best-practices)
11. [Anti-Patterns](#11-anti-patterns)
12. [Exercises](#12-exercises)

---

## 1. What Are Hooks?

Hooks are shell commands or scripts that Claude Code executes automatically at specific points in its workflow. They let you inject custom logic — validation, notification, testing, logging — without modifying Claude Code itself.

Think of hooks as middleware for Claude Code's tool usage:

```
User prompt
     |
     v
Claude plans action
     |
     v
[PreToolUse hook] <-- Your script runs here, can BLOCK the action
     |
     v
Claude executes tool (bash, write file, etc.)
     |
     v
[PostToolUse hook] <-- Your script runs here, can FAIL on bad results
     |
     v
Claude continues
     |
     v
[Stop hook] <-- Runs when Claude completes a task
     |
     v
[Notification hook] <-- Runs on notifications
```

### Why Hooks Matter

Without hooks:
- Agents can run dangerous commands
- You find out about problems after the fact
- No automated quality checks
- No audit trail of what was done

With hooks:
- Block dangerous operations before they run
- Auto-run tests after every file change
- Send Slack notifications when long tasks complete
- Log every tool call for compliance audits
- Enforce code quality standards automatically

---

## 2. Hook Types

### PreToolUse

Runs **before** a tool is executed. Can block the tool from running.

```
Trigger: Claude is about to call a tool
Input:   Tool name + input arguments (JSON on stdin)
Output:  Exit 0 to allow, exit non-zero to block
```

**Use cases:**
- Block dangerous shell commands
- Prevent writes to protected files
- Validate parameters before use
- Require approval for destructive operations

### PostToolUse

Runs **after** a tool executes. Can signal failure.

```
Trigger: A tool has just finished executing
Input:   Tool name + input + output (JSON on stdin)
Output:  Exit 0 to continue, exit non-zero to signal error
```

**Use cases:**
- Run tests after file edits
- Lint code after writes
- Verify operations completed correctly
- Log all tool outputs for audit

### Notification

Runs when Claude sends a notification.

```
Trigger: Claude emits a notification event
Input:   Notification message (JSON on stdin)
Output:  Ignored (runs asynchronously)
```

**Use cases:**
- Send Slack/Teams messages when tasks complete
- Trigger webhooks
- Send desktop notifications
- Update status dashboards

### Stop

Runs when Claude completes its task.

```
Trigger: Claude finishes responding
Input:   Task result summary (JSON on stdin)
Output:  Exit 0 to accept completion, exit non-zero to continue
```

**Use cases:**
- Verify all required files were created
- Ensure tests pass before marking complete
- Final quality checks
- Summary reporting

---

## 3. Hook Configuration

Hooks are configured in `.claude/settings.json` (project-level) or `~/.claude/settings.json` (user-level).

### Basic Structure

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": ".claude/hooks/pre-bash.sh"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": ".claude/hooks/post-edit.sh"
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": ".claude/hooks/notify.sh"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": ".claude/hooks/on-stop.sh"
          }
        ]
      }
    ]
  }
}
```

### Matchers

Matchers filter which tool calls trigger the hook. They are regex patterns matched against the tool name:

| Matcher | Triggers on |
|---------|-------------|
| `"Bash"` | Only bash/shell tool calls |
| `"Write"` | Only file write operations |
| `"Edit"` | Only file edit operations |
| `"Write\|Edit"` | Writes and edits |
| `".*"` | All tool calls |
| `""` (empty) | All tool calls |

### Complete Settings Example

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "python3 .claude/hooks/validate_command.py"
          }
        ]
      },
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "bash .claude/hooks/protect_files.sh"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "bash .claude/hooks/run_tests.sh"
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "bash .claude/hooks/slack_notify.sh"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "python3 .claude/hooks/on_complete.py"
          }
        ]
      }
    ]
  }
}
```

### Hook Input Format

Claude passes context to hooks via stdin as JSON:

**PreToolUse input:**
```json
{
  "tool_name": "Bash",
  "tool_input": {
    "command": "rm -rf dist/"
  },
  "session_id": "abc123"
}
```

**PostToolUse input:**
```json
{
  "tool_name": "Write",
  "tool_input": {
    "file_path": "src/api/users.ts",
    "content": "..."
  },
  "tool_output": {
    "success": true
  },
  "session_id": "abc123"
}
```

**Stop input:**
```json
{
  "session_id": "abc123",
  "stop_reason": "end_turn",
  "message": "I have completed the task..."
}
```

---

## 4. Hook Security Model

### Exit Code Semantics

| Hook Type | Exit 0 | Exit non-zero |
|-----------|--------|---------------|
| PreToolUse | Allow tool to proceed | Block tool, Claude sees error |
| PostToolUse | Continue normally | Signal error to Claude |
| Notification | N/A (async) | Ignored |
| Stop | Accept completion | Claude continues working |

### What Hooks Can Do

Hooks run with the same permissions as the Claude Code process. They can:
- Read and write files
- Execute commands
- Make network requests
- Access environment variables

### What Hooks Should NOT Do

- Store secrets in hook scripts (use environment variables)
- Make irreversible changes in PreToolUse hooks (you are just validating)
- Block every operation (hooks that always block render Claude useless)
- Take > 5 seconds (hooks should be fast)

### Running Hooks Safely

```bash
#!/bin/bash
# Always: set error handling
set -euo pipefail

# Always: read from stdin, do not rely on arguments for sensitive data
INPUT=$(cat)

# Always: log what the hook did
echo "[hook] $(date -u) Validating command" >> /tmp/hook.log
```

---

## 5. Writing Hook Scripts

### Bash Hook Template

```bash
#!/usr/bin/env bash
# .claude/hooks/template.sh
#
# Hook type: PreToolUse / PostToolUse / Stop / Notification
# Matcher: Bash / Write / Edit / etc.
#
# Exit 0 = allow / success
# Exit 1 = block / failure (message on stderr is shown to Claude)

set -euo pipefail

# Read input from stdin
INPUT=$(cat)

# Parse fields using jq
TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // empty')
SESSION_ID=$(echo "$INPUT" | jq -r '.session_id // empty')

# Log the hook invocation
LOG_FILE="${CLAUDE_HOOK_LOG:-/tmp/claude-hooks.log}"
echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] hook=$0 tool=$TOOL_NAME session=$SESSION_ID" >> "$LOG_FILE"

# Your logic here
# To block: print error to stderr, exit 1
# To allow: exit 0

exit 0
```

### Python Hook Template

```python
#!/usr/bin/env python3
# .claude/hooks/template.py
#
# Hook type: PreToolUse / PostToolUse / Stop / Notification
# Matcher: configure in settings.json

import json
import sys
import logging
from datetime import datetime

# Configure logging
logging.basicConfig(
    filename='/tmp/claude-hooks.log',
    level=logging.INFO,
    format='%(asctime)s %(name)s %(levelname)s %(message)s'
)
logger = logging.getLogger('claude-hook')

def main():
    # Read input from stdin
    try:
        input_data = json.load(sys.stdin)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse hook input: {e}")
        sys.exit(0)  # Don't block on parse errors

    tool_name = input_data.get('tool_name', 'unknown')
    session_id = input_data.get('session_id', 'unknown')

    logger.info(f"Hook invoked: tool={tool_name} session={session_id}")

    # Your logic here
    # To block: print to stderr, sys.exit(1)
    # To allow: sys.exit(0)

    sys.exit(0)

if __name__ == '__main__':
    main()
```

---

## 6. Hook Use Cases

### Pre-Tool Validation: Block Dangerous Commands

```bash
#!/usr/bin/env bash
# .claude/hooks/pre-bash.sh
# Blocks dangerous shell commands before they execute.

set -euo pipefail

INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

if [ -z "$COMMAND" ]; then
    exit 0
fi

# Define blocked patterns (add your own)
BLOCKED_PATTERNS=(
    "rm -rf /"
    "rm -rf \$HOME"
    ":(){ :|:& };:"          # Fork bomb
    "dd if=/dev/random"
    "mkfs\."                  # Format filesystem
    "> /dev/sd"               # Overwrite disk
    "chmod -R 777 /"
    "curl.*\| *bash"          # Curl pipe to bash
    "wget.*\| *sh"
    "nc -l.*-e"              # Netcat reverse shell
)

for pattern in "${BLOCKED_PATTERNS[@]}"; do
    if echo "$COMMAND" | grep -qE "$pattern"; then
        echo "[BLOCKED] Dangerous command pattern detected: $pattern" >&2
        echo "Command: $COMMAND" >&2
        exit 1
    fi
done

# Block deletion of critical project files
CRITICAL_PATHS=(
    "\.env$"
    "\.env\.production"
    "secrets/"
    "credentials/"
    "package-lock\.json"
)

for path in "${CRITICAL_PATHS[@]}"; do
    if echo "$COMMAND" | grep -qE "(rm|del|unlink).*$path"; then
        echo "[BLOCKED] Attempted deletion of critical file matching: $path" >&2
        exit 1
    fi
done

# Log allowed commands
echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] ALLOWED: $COMMAND" >> /tmp/claude-commands.log

exit 0
```

### Post-Tool Verification: Run Tests After Edits

```bash
#!/usr/bin/env bash
# .claude/hooks/post-edit.sh
# Runs relevant tests after file edits.

set -euo pipefail

INPUT=$(cat)
TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // empty')
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // .tool_input.path // empty')

if [ -z "$FILE_PATH" ]; then
    exit 0
fi

# Only run tests for source files (not docs, configs, etc.)
if ! echo "$FILE_PATH" | grep -qE '\.(ts|tsx|js|jsx|py)$'; then
    exit 0
fi

# Skip test files themselves (avoid infinite loop)
if echo "$FILE_PATH" | grep -qE '\.(test|spec)\.(ts|tsx|js|jsx|py)$'; then
    exit 0
fi

echo "[hook] File edited: $FILE_PATH" >&2
echo "[hook] Running tests..." >&2

# Determine test command based on project type
if [ -f "package.json" ]; then
    if grep -q '"vitest"' package.json; then
        # Vitest: run related tests
        npx vitest run --related "$FILE_PATH" 2>&1
    elif grep -q '"jest"' package.json; then
        # Jest: run related tests
        npx jest --findRelatedTests "$FILE_PATH" --passWithNoTests 2>&1
    fi
elif [ -f "pyproject.toml" ] || [ -f "pytest.ini" ]; then
    # Python: run tests in related test file
    TEST_FILE=$(echo "$FILE_PATH" | sed 's/src\//tests\/test_/; s/\.py$/.py/')
    if [ -f "$TEST_FILE" ]; then
        python -m pytest "$TEST_FILE" -v 2>&1
    fi
fi

TEST_EXIT=$?

if [ $TEST_EXIT -ne 0 ]; then
    echo "[hook] Tests FAILED after editing $FILE_PATH" >&2
    echo "[hook] Fix the test failures before continuing." >&2
    exit 1
fi

echo "[hook] Tests passed." >&2
exit 0
```

### Notification Hook: Slack Alerts

```bash
#!/usr/bin/env bash
# .claude/hooks/slack-notify.sh
# Sends Slack notification when Claude completes a task.

set -euo pipefail

INPUT=$(cat)
MESSAGE=$(echo "$INPUT" | jq -r '.message // .notification // "Task completed"')
SESSION_ID=$(echo "$INPUT" | jq -r '.session_id // "unknown"')

# Slack webhook URL from environment
SLACK_WEBHOOK="${CLAUDE_SLACK_WEBHOOK:-}"

if [ -z "$SLACK_WEBHOOK" ]; then
    # No webhook configured, skip silently
    exit 0
fi

# Build Slack message
PROJECT=$(basename "$PWD")
TIMESTAMP=$(date -u +%Y-%m-%dT%H:%M:%SZ)
SHORT_MSG="${MESSAGE:0:500}"  # Truncate long messages

PAYLOAD=$(jq -n \
    --arg project "$PROJECT" \
    --arg msg "$SHORT_MSG" \
    --arg session "$SESSION_ID" \
    --arg ts "$TIMESTAMP" \
    '{
        text: "Claude Code completed a task",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "*Claude Code* completed a task in `\($project)`"
                }
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: $msg
                }
            },
            {
                type: "context",
                elements: [
                    {
                        type: "mrkdwn",
                        text: "Session: \($session) | \($ts)"
                    }
                ]
            }
        ]
    }')

curl -s -X POST \
    -H "Content-Type: application/json" \
    --data "$PAYLOAD" \
    "$SLACK_WEBHOOK" > /dev/null 2>&1 || true

exit 0
```

### Stop Hook: Verify Task Completion

```python
#!/usr/bin/env python3
# .claude/hooks/verify-complete.py
# Verifies that a task completed correctly before accepting the stop.
# Exit non-zero to make Claude continue working.

import json
import sys
import os
import subprocess

def main():
    input_data = json.load(sys.stdin)
    message = input_data.get('message', '')
    session_id = input_data.get('session_id', '')

    # Check 1: If Claude says it created files, verify they exist
    import re
    created_files = re.findall(r'created?\s+[`"\']([^`"\']+\.[a-z]+)[`"\']', message, re.IGNORECASE)
    missing = []
    for f in created_files:
        if not os.path.exists(f):
            missing.append(f)

    if missing:
        print(f"[stop-hook] Claude claims to have created these files, but they don't exist:", file=sys.stderr)
        for f in missing:
            print(f"  - {f}", file=sys.stderr)
        print("[stop-hook] Please create the missing files.", file=sys.stderr)
        sys.exit(1)  # Tell Claude to continue

    # Check 2: If there are uncommitted test changes, run tests
    result = subprocess.run(
        ['git', 'diff', '--name-only', 'HEAD'],
        capture_output=True, text=True
    )
    changed_files = result.stdout.strip().split('\n') if result.stdout.strip() else []
    has_source_changes = any(
        f.endswith(('.ts', '.tsx', '.js', '.jsx', '.py'))
        for f in changed_files
        if not f.endswith(('.test.ts', '.spec.ts', '.test.tsx', '.test.py'))
    )

    if has_source_changes:
        # Run tests to verify everything still works
        test_result = subprocess.run(
            ['npm', 'test', '--', '--passWithNoTests'],
            capture_output=True,
            text=True,
            timeout=120
        )
        if test_result.returncode != 0:
            print("[stop-hook] Tests are failing. Fix before completing.", file=sys.stderr)
            print(test_result.stdout[-2000:], file=sys.stderr)
            sys.exit(1)

    sys.exit(0)

if __name__ == '__main__':
    main()
```

### Quality Hook: Lint and Format After Edits

```bash
#!/usr/bin/env bash
# .claude/hooks/quality-check.sh
# Runs linting and formatting after file edits.

set -euo pipefail

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // .tool_input.path // empty')

if [ -z "$FILE_PATH" ] || [ ! -f "$FILE_PATH" ]; then
    exit 0
fi

EXT="${FILE_PATH##*.}"

case "$EXT" in
    ts|tsx|js|jsx)
        # TypeScript/JavaScript: run ESLint and Prettier
        if command -v eslint &> /dev/null; then
            if ! npx eslint --fix "$FILE_PATH" 2>&1; then
                echo "[quality] ESLint errors in $FILE_PATH" >&2
                # Don't exit 1 -- ESLint errors are warnings, not blockers
            fi
        fi

        if command -v prettier &> /dev/null; then
            npx prettier --write "$FILE_PATH" 2>&1 || true
        fi
        ;;

    py)
        # Python: run ruff
        if command -v ruff &> /dev/null; then
            ruff check --fix "$FILE_PATH" 2>&1 || true
            ruff format "$FILE_PATH" 2>&1 || true
        elif command -v black &> /dev/null; then
            black "$FILE_PATH" 2>&1 || true
        fi
        ;;

    go)
        # Go: run gofmt
        gofmt -w "$FILE_PATH" 2>&1 || true
        ;;
esac

echo "[quality] Formatted $FILE_PATH" >> /tmp/claude-quality.log
exit 0
```

### Security Hook: Block Writes to Sensitive Paths

```python
#!/usr/bin/env python3
# .claude/hooks/protect-sensitive-files.py
# Blocks Claude from writing to sensitive files and paths.

import json
import sys
import re
import os

# Files/patterns that should never be written by an agent
PROTECTED_PATTERNS = [
    r'\.env$',
    r'\.env\.',           # .env.production, .env.local, etc.
    r'secrets/',
    r'credentials/',
    r'\.ssh/',
    r'\.aws/credentials',
    r'\.npmrc',           # May contain npm tokens
    r'\.pypirc',          # May contain PyPI tokens
    r'Makefile',          # Prevents overwriting build system
    r'package-lock\.json',  # Should be regenerated, not written directly
    r'yarn\.lock',
]

# Directories that should never be modified
PROTECTED_DIRS = [
    '.git/',
    'node_modules/',
    'venv/',
    '.venv/',
    '__pycache__/',
]

def is_protected(file_path: str) -> tuple[bool, str]:
    # Normalize path
    normalized = os.path.normpath(file_path)

    # Check protected directories
    for protected_dir in PROTECTED_DIRS:
        if normalized.startswith(protected_dir) or f'/{protected_dir}' in normalized:
            return True, f"Protected directory: {protected_dir}"

    # Check protected patterns
    for pattern in PROTECTED_PATTERNS:
        if re.search(pattern, normalized):
            return True, f"Protected file pattern: {pattern}"

    return False, ""

def main():
    try:
        input_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        sys.exit(0)

    tool_name = input_data.get('tool_name', '')
    tool_input = input_data.get('tool_input', {})

    # Extract file path from various tool input formats
    file_path = (
        tool_input.get('file_path') or
        tool_input.get('path') or
        ''
    )

    if not file_path:
        sys.exit(0)

    protected, reason = is_protected(file_path)

    if protected:
        print(f"[BLOCKED] Write to protected path: {file_path}", file=sys.stderr)
        print(f"[BLOCKED] Reason: {reason}", file=sys.stderr)
        print(f"[BLOCKED] If you need to modify this file, do it manually.", file=sys.stderr)
        sys.exit(1)

    sys.exit(0)

if __name__ == '__main__':
    main()
```

### Testing Hook: Auto-Run Tests After File Changes

```bash
#!/usr/bin/env bash
# .claude/hooks/auto-test.sh
# Runs the full test suite if multiple source files have changed.
# Uses a debounce approach -- only runs if > 3 files changed.

set -euo pipefail

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // .tool_input.path // empty')

# Track changes in a temp file
CHANGE_TRACKER="/tmp/claude-changes-$PPID.txt"
if [ -n "$FILE_PATH" ] && echo "$FILE_PATH" | grep -qE '\.(ts|tsx|js|py)$'; then
    echo "$FILE_PATH" >> "$CHANGE_TRACKER"
fi

# Count changes
CHANGE_COUNT=$(wc -l < "$CHANGE_TRACKER" 2>/dev/null || echo "0")

# After 5+ changes, run the full test suite
if [ "$CHANGE_COUNT" -ge 5 ]; then
    echo "[auto-test] $CHANGE_COUNT files changed, running test suite..." >&2

    if [ -f "package.json" ]; then
        timeout 120 npm test -- --passWithNoTests 2>&1
        TEST_EXIT=$?
    elif [ -f "pyproject.toml" ]; then
        timeout 120 python -m pytest --tb=short 2>&1
        TEST_EXIT=$?
    else
        TEST_EXIT=0
    fi

    # Reset the tracker after running
    rm -f "$CHANGE_TRACKER"

    if [ $TEST_EXIT -ne 0 ]; then
        echo "[auto-test] FAILED: Fix test failures before continuing." >&2
        exit 1
    fi

    echo "[auto-test] All tests passed." >&2
fi

exit 0
```

### Logging Hook: Audit Trail

```python
#!/usr/bin/env python3
# .claude/hooks/audit-log.py
# Creates an append-only audit log of all Claude actions.

import json
import sys
import os
from datetime import datetime, timezone

LOG_DIR = os.environ.get('CLAUDE_AUDIT_LOG_DIR', '/tmp')
LOG_FILE = os.path.join(LOG_DIR, 'claude-audit.jsonl')

def main():
    try:
        input_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        sys.exit(0)

    # Build audit record
    record = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "session_id": input_data.get('session_id', 'unknown'),
        "tool_name": input_data.get('tool_name', 'unknown'),
        "project": os.path.basename(os.getcwd()),
        "user": os.environ.get('USER', 'unknown'),
    }

    # Add relevant input details (sanitize sensitive content)
    tool_input = input_data.get('tool_input', {})
    if 'command' in tool_input:
        record['command'] = tool_input['command'][:500]  # Truncate long commands
    if 'file_path' in tool_input or 'path' in tool_input:
        record['file_path'] = tool_input.get('file_path') or tool_input.get('path')

    # Append to JSONL log (one JSON object per line)
    with open(LOG_FILE, 'a') as f:
        f.write(json.dumps(record) + '\n')

    sys.exit(0)

if __name__ == '__main__':
    main()
```

### Cost Hook: Token Budget Enforcement

```python
#!/usr/bin/env python3
# .claude/hooks/cost-control.py
# Tracks token usage and stops Claude if budget is exceeded.
# Reads usage from Claude's output metadata.

import json
import sys
import os
from datetime import datetime, date

BUDGET_FILE = '/tmp/claude-budget.json'
DAILY_TOKEN_LIMIT = int(os.environ.get('CLAUDE_DAILY_TOKEN_LIMIT', '500000'))

def load_budget() -> dict:
    if os.path.exists(BUDGET_FILE):
        with open(BUDGET_FILE) as f:
            data = json.load(f)
        # Reset if it's a new day
        if data.get('date') != date.today().isoformat():
            return {'date': date.today().isoformat(), 'tokens_used': 0, 'calls': 0}
        return data
    return {'date': date.today().isoformat(), 'tokens_used': 0, 'calls': 0}

def save_budget(budget: dict) -> None:
    with open(BUDGET_FILE, 'w') as f:
        json.dump(budget, f)

def main():
    try:
        input_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        sys.exit(0)

    budget = load_budget()
    budget['calls'] += 1

    # Check if we are approaching the limit
    if budget['tokens_used'] >= DAILY_TOKEN_LIMIT:
        print(
            f"[cost-hook] Daily token budget exceeded: "
            f"{budget['tokens_used']:,} / {DAILY_TOKEN_LIMIT:,} tokens used today.",
            file=sys.stderr
        )
        print("[cost-hook] Set CLAUDE_DAILY_TOKEN_LIMIT to increase the limit.", file=sys.stderr)
        sys.exit(1)

    if budget['tokens_used'] >= DAILY_TOKEN_LIMIT * 0.9:
        print(
            f"[cost-hook] WARNING: 90% of daily token budget used "
            f"({budget['tokens_used']:,} / {DAILY_TOKEN_LIMIT:,})",
            file=sys.stderr
        )

    save_budget(budget)
    sys.exit(0)

if __name__ == '__main__':
    main()
```

---

## 7. Hook Error Handling

### Principle: Never Block on Hook Errors

If your hook script itself crashes (syntax error, missing dependency, etc.), Claude Code should continue. Catch errors in your hooks and fail gracefully:

```python
#!/usr/bin/env python3
import json
import sys
import logging

logging.basicConfig(filename='/tmp/hook-errors.log', level=logging.ERROR)

def main():
    try:
        input_data = json.load(sys.stdin)
    except Exception as e:
        # Log but do not block
        logging.error(f"Hook failed to parse input: {e}")
        sys.exit(0)

    try:
        # Your hook logic
        result = do_hook_work(input_data)
    except Exception as e:
        # Log but do not block (unless blocking is intentional)
        logging.error(f"Hook failed: {e}", exc_info=True)
        sys.exit(0)

def do_hook_work(data: dict) -> None:
    pass  # Your logic here

if __name__ == '__main__':
    main()
```

### Bash Error Handling

```bash
#!/usr/bin/env bash
set -euo pipefail

# Trap errors and log them without blocking
trap 'echo "[hook-error] Hook failed at line $LINENO: $BASH_COMMAND" >> /tmp/hook-errors.log; exit 0' ERR

INPUT=$(cat)

# Your hook logic here

exit 0
```

### Timeout Protection

Hooks should be fast. Add timeouts to external calls:

```bash
# With timeout
RESULT=$(timeout 5 npm run lint "$FILE_PATH" 2>&1) || {
    echo "[hook] Lint timed out after 5 seconds, skipping" >&2
    exit 0
}
```

```python
import subprocess

try:
    result = subprocess.run(
        ['npm', 'test'],
        capture_output=True,
        text=True,
        timeout=30  # 30 second timeout
    )
except subprocess.TimeoutExpired:
    print("[hook] Tests timed out, skipping", file=sys.stderr)
    sys.exit(0)
```

---

## 8. Hook Debugging

### Enable Verbose Logging

Add a DEBUG mode to all hooks:

```bash
#!/usr/bin/env bash
set -euo pipefail

DEBUG="${CLAUDE_HOOK_DEBUG:-0}"
if [ "$DEBUG" = "1" ]; then
    set -x  # Print every command
    exec 2>> /tmp/hook-debug.log
fi

INPUT=$(cat)
# ...
```

```python
import os
import logging

DEBUG = os.environ.get('CLAUDE_HOOK_DEBUG', '0') == '1'
logging.basicConfig(
    level=logging.DEBUG if DEBUG else logging.WARNING,
    format='%(asctime)s %(levelname)s %(message)s',
    handlers=[
        logging.FileHandler('/tmp/hook-debug.log'),
        logging.StreamHandler(sys.stderr) if DEBUG else logging.NullHandler(),
    ]
)
```

Enable debug logging for a session:
```bash
CLAUDE_HOOK_DEBUG=1 claude "create a new user service"
```

### Testing Hooks Manually

You can test hooks by passing mock input directly:

```bash
# Test a pre-bash hook
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf /"},"session_id":"test"}' \
  | bash .claude/hooks/pre-bash.sh
echo "Exit code: $?"

# Test a post-edit hook
echo '{"tool_name":"Write","tool_input":{"file_path":"src/utils.ts"},"tool_output":{"success":true},"session_id":"test"}' \
  | bash .claude/hooks/post-edit.sh
echo "Exit code: $?"
```

### Hook Logging Dashboard

Query the audit log for debugging:

```bash
# See all tool calls in the last hour
cat /tmp/claude-audit.jsonl | \
  jq -r 'select(.timestamp > "'$(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ)'") | 
    "\(.timestamp) \(.tool_name) \(.file_path // .command // "")"'

# Count tool calls by type
cat /tmp/claude-audit.jsonl | jq -r '.tool_name' | sort | uniq -c | sort -rn

# Find all files written
cat /tmp/claude-audit.jsonl | \
  jq -r 'select(.tool_name == "Write" or .tool_name == "Edit") | .file_path' | sort -u
```

---

## 9. Production Hook Examples

### Complete Hook Suite for a TypeScript Project

**.claude/settings.json:**
```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{"type": "command", "command": "bash .claude/hooks/pre-bash.sh"}]
      },
      {
        "matcher": "Write|Edit",
        "hooks": [{"type": "command", "command": "python3 .claude/hooks/protect-sensitive.py"}]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {"type": "command", "command": "bash .claude/hooks/quality-check.sh"},
          {"type": "command", "command": "bash .claude/hooks/post-edit.sh"}
        ]
      },
      {
        "matcher": ".*",
        "hooks": [{"type": "command", "command": "python3 .claude/hooks/audit-log.py"}]
      }
    ],
    "Notification": [
      {
        "hooks": [{"type": "command", "command": "bash .claude/hooks/slack-notify.sh"}]
      }
    ],
    "Stop": [
      {
        "hooks": [{"type": "command", "command": "python3 .claude/hooks/verify-complete.py"}]
      }
    ]
  }
}
```

### Makefile for Hook Management

```makefile
# Makefile -- Claude hook management

.PHONY: hooks-test hooks-install hooks-debug hooks-status

hooks-install:
	@chmod +x .claude/hooks/*.sh
	@echo "Hooks installed and made executable"

hooks-test:
	@echo "Testing pre-bash hook..."
	@echo '{"tool_name":"Bash","tool_input":{"command":"ls"},"session_id":"test"}' \
		| bash .claude/hooks/pre-bash.sh && echo "  PASS: safe command allowed"
	@echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf /"},"session_id":"test"}' \
		| bash .claude/hooks/pre-bash.sh; \
		[ $$? -ne 0 ] && echo "  PASS: dangerous command blocked" || echo "  FAIL: dangerous command not blocked"
	@echo "Testing protection hook..."
	@echo '{"tool_name":"Write","tool_input":{"file_path":".env"},"session_id":"test"}' \
		| python3 .claude/hooks/protect-sensitive.py; \
		[ $$? -ne 0 ] && echo "  PASS: .env write blocked" || echo "  FAIL: .env write not blocked"
	@echo "All hook tests done."

hooks-debug:
	@CLAUDE_HOOK_DEBUG=1 claude --headless "list the files in src/"

hooks-status:
	@echo "=== Hook Status ==="
	@echo "Settings file:"
	@cat .claude/settings.json | jq '.hooks | keys'
	@echo ""
	@echo "Hook scripts:"
	@ls -la .claude/hooks/
	@echo ""
	@echo "Recent audit log entries:"
	@tail -20 /tmp/claude-audit.jsonl 2>/dev/null | jq -r '"\(.timestamp) \(.tool_name) \(.file_path // .command // "")"' || echo "(no log entries)"
```

---

## 10. Best Practices

1. **Fast hooks only.** Hooks run synchronously and block Claude. Keep them under 5 seconds. For slow operations (full test suite), use PostToolUse only when enough changes have accumulated.

2. **Fail safely.** Hooks should not crash and burn. Catch all exceptions, log them, and exit 0 if the failure is in the hook itself (not in the validation).

3. **Be specific with matchers.** Only trigger hooks on the tools that need them. A PostToolUse hook on ".*" runs on every single tool call.

4. **Log everything.** You want an audit trail of what hooks did. Always write to a log file.

5. **Test hooks before deploying.** Use the manual testing approach (pipe JSON to the hook script) to verify hooks work before adding them to settings.json.

6. **Use environment variables for configuration.** Never hardcode Slack webhook URLs, log paths, or other configuration in hook scripts. Read from environment variables.

7. **Make hooks idempotent.** Running a hook twice on the same input should produce the same result.

8. **Document your hooks.** Add a comment block at the top of every hook explaining: what it does, what it blocks, what it logs, and how to disable it.

---

## 11. Anti-Patterns

**Slow Hooks**: A PostToolUse hook that runs `npm test` (full suite, 2 minutes) after every file write will make Claude painfully slow. Use test debouncing or run only related tests.

**Always-Blocking Hooks**: A PreToolUse hook that blocks every bash command renders Claude useless. Be specific about what to block.

**Silent Failures**: If your hook encounters an error and silently exits 0, Claude proceeds unaware. Log errors so you can debug.

**Hooks That Modify Claude's Output Files**: A PostToolUse hook that reformats the file Claude just wrote can interfere with Claude's mental model. It thinks the file looks one way; it actually looks another. Prefer linting without auto-fix, or be very careful with auto-fix.

**Secrets in Hook Scripts**: Never hardcode API tokens or passwords in hook scripts. They live in version control. Use environment variables.

**Missing Exit Code Handling**: In bash, if you do not set `set -euo pipefail` and a command fails, the script continues. Always handle exit codes explicitly.

**Hooks That Depend on Other Hooks**: Hooks should be independent. Do not build chains where hook B assumes hook A ran first.

---

## 12. Exercises

**Exercise 1 -- Safety Hook**
Write a PreToolUse hook for Bash that blocks any command containing `sudo`. Log all blocked commands to `/tmp/blocked.log`. Test it manually.

**Exercise 2 -- Quality Hook**
Write a PostToolUse hook for Write/Edit that runs `npx tsc --noEmit` on TypeScript files and exits 1 if there are type errors. Test it by creating a file with a type error.

**Exercise 3 -- Notification System**
Write a Notification hook that sends a notification to a local file `/tmp/claude-notifications.txt` with timestamp and message. Write a companion bash script that tails this file to watch Claude's progress.

**Exercise 4 -- Audit Dashboard**
Write a Stop hook that generates a summary report of the session: how many files were edited, how many bash commands were run, and how long the session took. Save it to `claude-session-report.txt`.

**Exercise 5 -- Complete Hook Suite**
Write a complete hook suite for a Python FastAPI project including:
- PreToolUse: block dangerous commands
- PreToolUse: protect .env and config files
- PostToolUse: run ruff on edited Python files
- PostToolUse: run pytest on the related test file
- Stop: verify all new endpoints have tests
- Notification: log task completion to a file
