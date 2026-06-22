#!/usr/bin/env python3
# PostToolUse hook — runs the corresponding test file after a source file is edited.
# Registered in .claude/settings.json under hooks.PostToolUse with matcher "Edit|Write".
# See HOOKS_MASTERCLASS.md §6.4.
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
