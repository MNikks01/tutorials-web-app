---
description: Scaffold a new hook script and register it in .claude/settings.json
---

Create a new hook for event `$1` named `$2`.

`$1` must be one of: `PreToolUse`, `PostToolUse`, `Notification`, `Stop`.

1. Read `HOOKS_MASTERCLASS.md` for the stdin-JSON contract and exit-code
   semantics for `$1` hooks.
2. Create `.claude/hooks/$2.sh` (or `.py` if Python is more appropriate for
   the task) that:
   - Reads the JSON payload from stdin
   - Implements the hook's logic
   - Exits `0` to allow/continue, or non-zero with a message on stderr to
     block (for `PreToolUse`) or signal failure (for `Stop`)
3. Make the script executable (`chmod +x`).
4. Add an entry to `.claude/settings.json` under `hooks.$1` with an
   appropriate `matcher` (ask the user for the matcher pattern if it's not
   obvious from `$2`'s name, e.g., `Edit|Write` for a lint-on-edit hook, or
   `Bash` for a command-guard hook).
5. Explain the exit-code contract to the user and how to test the hook
   manually (e.g., `echo '{"tool_input": {...}}' | .claude/hooks/$2.sh`).

Example: `/create-hook PostToolUse run-lint-after-edit` should produce a
`PostToolUse` hook matching `Edit|Write` on `.ts` files that runs
`eslint --fix` on the edited file path (read from
`.tool_input.file_path` in the JSON payload).
