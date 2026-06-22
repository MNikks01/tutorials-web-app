#!/usr/bin/env bash
# PreToolUse hook — blocks Edit/Write to sensitive files.
# Registered in .claude/settings.json under hooks.PreToolUse with matcher "Edit|Write".
# See HOOKS_MASTERCLASS.md §6.1 for the full writeup.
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
