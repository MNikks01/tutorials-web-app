#!/usr/bin/env bash
# PreToolUse hook — blocks obviously destructive Bash commands.
# Registered in .claude/settings.json under hooks.PreToolUse with matcher "Bash".
# See HOOKS_MASTERCLASS.md §6.2.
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
