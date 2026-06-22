#!/usr/bin/env bash
# PostToolUse hook — auto-formats and lints files after Edit/Write.
# Registered in .claude/settings.json under hooks.PostToolUse with matcher "Edit|Write".
# See HOOKS_MASTERCLASS.md §6.3.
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
