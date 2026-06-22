#!/usr/bin/env bash
# PreToolUse hook — blocks production-affecting deploy commands unless
# ALLOW_PROD_DEPLOY=1 is set (i.e., a human has explicitly opted in).
# Registered in .claude/settings.json under hooks.PreToolUse with matcher "Bash".
# See HOOKS_MASTERCLASS.md §6.7.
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
