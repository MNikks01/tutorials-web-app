---
description: Create a PR description from the current branch's diff
---

Generate a pull request description for the current branch against `$1`
(default: `main` if not specified).

1. Run `git diff $1...HEAD --stat` and `git log $1..HEAD --oneline` to
   understand the scope of changes.
2. Read the actual diffs for the changed files to understand *what* changed,
   not just file names.
3. Produce a PR description with: Summary, Changes (bulleted), Testing
   (how was this verified), and Risk/Rollback notes.
4. Do not open or submit the PR — output the description as markdown for the
   user to paste.
