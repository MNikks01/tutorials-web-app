#!/usr/bin/env bash
# Stop hook — prevents Claude from finishing while tests are failing or
# FIXME-BEFORE-COMMIT markers are present in staged changes.
# Registered in .claude/settings.json under hooks.Stop.
# See HOOKS_MASTERCLASS.md §6.6.
#
# Use sparingly — always leave an escape valve so the user can override
# if tests are known-broken for an unrelated reason.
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
