#!/usr/bin/env bash
# Notification hook — posts Claude Code notifications (permission requests,
# long-task completions) to Slack via an incoming webhook.
# Registered in .claude/settings.json under hooks.Notification.
# See HOOKS_MASTERCLASS.md §6.5.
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
