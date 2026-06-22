#!/usr/bin/env bash
# PostToolUse hook — appends every tool call to a JSONL audit log.
# Registered in .claude/settings.json under hooks.PostToolUse with matcher "*".
# See HOOKS_MASTERCLASS.md §6.8.
set -euo pipefail

input=$(cat)
mkdir -p .claude/logs
echo "$(date -u +%FT%TZ) $input" >> .claude/logs/tool-calls.jsonl

exit 0
