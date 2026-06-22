# Intermediate Guide to Claude Code

> **Level:** Intermediate | **Time:** 4–6 hours | **Prerequisites:** Completed [Beginner Guide](BEGINNER_GUIDE.md), comfortable with basic Claude Code sessions

---

## Table of Contents

1. [Context Engineering for Real Projects](#1-context-engineering-for-real-projects)
2. [Token Optimization Techniques](#2-token-optimization-techniques)
3. [Working with Existing Codebases](#3-working-with-existing-codebases)
4. [CLAUDE.md for Monorepos](#4-claudemd-for-monorepos)
5. [Custom Slash Commands](#5-custom-slash-commands)
6. [Using `claude --print` for Scripting](#6-using-claude---print-for-scripting)
7. [Integrating with CI/CD](#7-integrating-with-cicd)
8. [Working with Large Files](#8-working-with-large-files)
9. [Multi-File Refactors](#9-multi-file-refactors)
10. [Debugging Sessions with Claude](#10-debugging-sessions-with-claude)
11. [Test-Driven Development with Claude](#11-test-driven-development-with-claude)
12. [Key Takeaways](#12-key-takeaways)
13. [Exercises](#13-exercises)

---

## 1. Context Engineering for Real Projects

Context engineering is the discipline of **deliberately shaping what information Claude sees** in its context window so it can perform tasks accurately and efficiently. This is not prompt engineering in the academic sense — it's practical curation of the information space.

### The Information Hierarchy

Not all context is equal. Prioritize by relevance:

```
Priority 1 (always include): CLAUDE.md, the files being changed
Priority 2 (include when relevant): Related tests, type definitions, config files
Priority 3 (include if asked): Documentation, changelogs
Priority 4 (rarely include): Full directory trees, unrelated modules
```

### Explicit Context Loading

Instead of letting Claude discover files through search, tell it exactly what to read:

```
# Inefficient — Claude will search broadly and waste tokens
> Refactor the auth module

# Efficient — point directly at what matters
> Refactor the authentication flow. The relevant files are:
  - src/auth/login.ts — the login handler
  - src/auth/tokens.ts — JWT creation/validation
  - src/types/auth.ts — shared types
  - tests/auth.test.ts — existing tests (keep them passing)
  
  Goal: Extract token refresh logic into a separate refreshToken() function.
```

### Context Priming

For complex tasks, prime Claude with context before the actual instruction:

```
> First, read src/db/schema.ts and src/models/user.ts so you understand 
  the data model. Don't do anything yet — just confirm you've read them 
  and summarize the User model fields.

[Claude summarizes]

> Good. Now add a `displayName` field to the User model. It should be 
  optional, default to null, and be returned in the getUser query.
```

This two-step approach ensures Claude has the right mental model before acting.

### The Context Lifecycle

```mermaid
graph LR
    A[Session Start] --> B[CLAUDE.md loaded]
    B --> C[You describe task]
    C --> D[Claude reads relevant files]
    D --> E[Claude executes]
    E --> F{Task Done?}
    F -- No --> G[Follow-up instruction]
    G --> D
    F -- Yes --> H{New task?}
    H -- Related --> G
    H -- Unrelated --> I[/compact or /clear]
    I --> C
```

### Context Budgeting

Before starting a complex task, estimate your context budget:

```
CLAUDE.md:                     ~800 tokens
Your task description:        ~300 tokens
Files you need read:         ~8,000 tokens
Back-and-forth conversation: ~3,000 tokens
Tool outputs:                ~2,000 tokens
─────────────────────────────────────────
Total:                      ~14,100 tokens
Remaining (of 200K):       ~185,900 tokens  ✓ Plenty of room
```

For a large refactor reading 20 files × 2,000 tokens each = 40,000 tokens, you are still fine but will want to use `/compact` between logical phases.

For deeper coverage, see [`docs/03-context-engineering.md`](docs/03-context-engineering.md).

---

## 2. Token Optimization Techniques

Tokens cost money and consume context. Intermediate users optimize both.

### Technique 1: Precise File References

```bash
# Instead of asking Claude to "look at the codebase"
# Point it at exactly what it needs

> Look at lines 45-78 of src/parser.ts (the parseExpression function) 
  and fix the off-by-one error in the loop boundary check.
```

### Technique 2: Summarize Before Deep Work

For large files, ask for a summary first:

```
> Summarize the public API of src/services/payment.ts in 3-5 sentences. 
  List only the exported functions and their purpose.
```

Use that summary to decide if you need the full file or just specific functions.

### Technique 3: Use /compact Strategically

Run `/compact` at natural task boundaries, not just when the context is full:

```
> /compact  ← after completing auth refactor

> Now let's work on the payment module...
```

### Technique 4: Scope Your Requests

Every file Claude reads adds tokens. Be surgical:

```
# Expensive: Claude reads the entire module
> Update the payment service to handle refunds

# Cheaper: Scoped to what you know matters
> Add a processRefund(orderId: string, amount: number) function to 
  src/services/payment.ts. Model it after the existing processPayment 
  function. The Stripe refund API call is similar to the charge call 
  on line 34.
```

### Technique 5: Reuse Session State

Don't re-describe things Claude already knows in the same session:

```
# Session already established that we're using Zod for validation
> Good. Now add the same Zod validation pattern to the updateUser route.
  (Claude already knows where the existing routes are from earlier in session)
```

### Token Cost Reference

| Action | Approximate tokens |
|---|---|
| Read a 100-line TypeScript file | ~500 |
| Read a 500-line file | ~2,500 |
| Read package.json | ~200 |
| Your average task description | ~200–500 |
| Claude's typical response | ~500–1,500 |
| Running `npm test` output | ~1,000–5,000 |

See [`docs/04-token-optimization.md`](docs/04-token-optimization.md) for a complete optimization guide.

---

## 3. Working with Existing Codebases

When onboarding Claude onto an existing project (rather than building from scratch), use a structured approach.

### The Orientation Phase

```
> I want you to understand this codebase before we start any tasks.
  
  Please:
  1. Read package.json and list the main dependencies
  2. Read the directory structure of src/ (just listing, not file contents)
  3. Read src/index.ts or the main entry point
  4. Tell me in 3-5 sentences what this project does and how it's structured
```

### Building a CLAUDE.md for an Existing Project

After orientation, generate the CLAUDE.md:

```
> Based on what you've read, generate a CLAUDE.md for this project.
  Include:
  - Project purpose (1-2 sentences)
  - Tech stack
  - Directory structure
  - How to run tests
  - How to run in development
  - Any patterns you noticed (e.g., "uses repository pattern", 
    "all errors are typed Result<T>")
  - What areas might be risky to change
```

Review and edit this carefully — you know things about the project that Claude doesn't.

### Working in Unfamiliar Territory

When asking Claude to change something in a module it hasn't read:

```
# Always prime context first
> Read src/billing/subscription.ts and src/billing/types.ts. 
  Then describe what the `cancelSubscription` function does, step by step.

[Claude explains]

> There's a bug: when canceling an annual subscription in the last 30 days 
  of the period, it should prorate the refund but currently issues no refund. 
  Fix this.
```

### Handling Large Codebases

For codebases with hundreds of files, Claude cannot read everything. Use grep-style discovery:

```
> Search for all files that import from src/auth/tokens.ts. 
  List just the file paths.

[Claude runs: grep -r "from.*auth/tokens" src/ --include="*.ts" -l]

> Of those files, which ones call the validateToken function?
```

This guided search uses far fewer tokens than reading everything.

---

## 4. CLAUDE.md for Monorepos

Monorepos have multiple packages with different conventions. Use a layered CLAUDE.md approach.

### Root CLAUDE.md

```markdown
# Monorepo: My Platform

## Structure
This is a pnpm workspaces monorepo with the following packages:
- `packages/api` — Express REST API (Node.js / TypeScript)
- `packages/web` — Next.js frontend
- `packages/shared` — Shared types and utilities
- `packages/cli` — Developer CLI tools

## Workspace Commands
- `pnpm --filter @myplatform/api test` — test the API package
- `pnpm --filter @myplatform/web dev` — run the web dev server
- `pnpm run build` — build all packages in dependency order
- `pnpm run typecheck` — typecheck all packages

## Cross-Package Rules
- Never import directly between packages; use the package name
- All shared types live in `packages/shared/src/types/`
- Version bumping: use `pnpm changeset` — never edit package.json versions manually

## Before Committing
Run: `pnpm run typecheck && pnpm run test && pnpm run lint`
```

### Package-Level CLAUDE.md

Each package should have its own `CLAUDE.md` with package-specific instructions:

```markdown
# Package: @myplatform/api

## Purpose
REST API serving the web frontend and mobile clients.

## Tech Stack
- Express 4.x with express-async-errors
- Prisma ORM (PostgreSQL)
- Zod for request validation
- Vitest for testing

## Conventions
- Routes: `src/routes/{resource}.ts`
- Controllers: separate from routes, in `src/controllers/`
- All route handlers wrapped in `asyncHandler()`
- Request body always validated with Zod schema before use

## Test Commands
- `pnpm test` — run all tests
- `pnpm test -- --reporter=verbose` — verbose output

## Database
- `pnpm prisma:migrate` — run pending migrations
- `pnpm prisma:generate` — regenerate Prisma client after schema changes
- Never edit `prisma/schema.prisma` without discussing the migration plan first
```

### Claude.md Inheritance

When you run `claude` inside `packages/api/`, Claude reads:
1. The root `CLAUDE.md` (if it exists there)
2. `packages/api/CLAUDE.md`

This layering means package-specific instructions override or supplement root-level ones.

---

## 5. Custom Slash Commands

### What Are Custom Slash Commands?

You can create project-specific slash commands that run predefined prompts. These live in `.claude/commands/` in your project.

### Creating a Custom Command

```bash
mkdir -p .claude/commands

# Create a command file
cat > .claude/commands/review.md << 'EOF'
Review the staged changes (run `git diff --staged` to see them).
For each changed file:
1. Check for security issues (SQL injection, XSS, unvalidated input)
2. Check for missing error handling
3. Check that tests cover the new behavior
4. Note any code that violates our conventions in CLAUDE.md

Output a structured report with: Approved ✓ or Needs Changes ✗ for each file.
EOF
```

### Using Custom Commands

```
> /review
```

Claude runs the predefined prompt automatically. No retyping needed.

### Useful Custom Commands to Create

**`/fix-types`** — Fix TypeScript type errors:
```markdown
Run `npm run typecheck` and fix all type errors. Show me the before/after 
for each fix. Don't change any runtime logic — types only.
```

**`/add-tests`** — Add missing test coverage:
```markdown
Run `npm test -- --coverage` and identify functions with less than 80% 
coverage. Add tests for the uncovered paths. Prioritize error paths and 
edge cases over happy paths.
```

**`/changelog`** — Generate changelog entry:
```markdown
Run `git log --oneline origin/main..HEAD` to see the recent commits.
Write a changelog entry in the format used in CHANGELOG.md for these 
changes. Group by: Features, Bug Fixes, Breaking Changes.
```

**`/check-deps`** — Audit dependencies:
```markdown
Run `npm audit` and `npm outdated`. Summarize:
1. Critical/high severity vulnerabilities that need immediate attention
2. Packages more than 2 major versions behind
3. Recommended action for each
```

### Sharing Commands Across a Team

Commit `.claude/commands/` to your repository. Every team member instantly gets the same custom commands. This is a powerful way to encode team workflows.

---

## 6. Using `claude --print` for Scripting

### The `--print` Flag

The `--print` (or `-p`) flag runs Claude non-interactively and prints the result to stdout. This enables shell scripting, piping, and automation.

```bash
# Basic usage
claude --print "What is 2 + 2?"

# With file input
cat myfile.ts | claude --print "Review this TypeScript for type safety issues"

# In a pipeline
git diff HEAD~1 | claude --print "Summarize these changes in one sentence"
```

### Practical Scripting Examples

**Auto-generate commit messages:**

```bash
#!/usr/bin/env bash
# save as: git-ai-commit

DIFF=$(git diff --staged)
if [ -z "$DIFF" ]; then
  echo "No staged changes."
  exit 1
fi

MSG=$(echo "$DIFF" | claude --print "Write a concise git commit message for these changes. 
Use the format: <type>(<scope>): <description>
Where type is: feat, fix, refactor, docs, test, chore
Output only the commit message, nothing else.")

echo "Proposed commit message:"
echo "$MSG"
echo ""
read -p "Use this message? [Y/n/e(edit)] " choice

case "$choice" in
  [nN]) echo "Aborted." ;;
  [eE]) git commit -e -m "$MSG" ;;
  *) git commit -m "$MSG" ;;
esac
```

**Automated code review on PR:**

```bash
#!/usr/bin/env bash
# save as: scripts/review-pr.sh

BASE_BRANCH="${1:-main}"
DIFF=$(git diff "$BASE_BRANCH"...HEAD)

echo "$DIFF" | claude --print "
You are reviewing a pull request. Analyze the diff and provide:

## Security Issues
List any security vulnerabilities found.

## Logic Errors
List any bugs or logic errors.

## Missing Tests
List functions or paths without test coverage.

## Summary
One paragraph summary of the changes and overall assessment.
" > pr-review.md

echo "Review saved to pr-review.md"
```

**Batch file analysis:**

```bash
#!/usr/bin/env bash
# Analyze all TypeScript files for a specific pattern

for file in src/**/*.ts; do
  result=$(cat "$file" | claude --print "Does this file contain any async functions 
  that don't handle errors? Reply with just YES or NO.")
  
  if [ "$result" = "YES" ]; then
    echo "NEEDS REVIEW: $file"
  fi
done
```

### Combining with `jq` for Structured Output

```bash
# Ask Claude to output JSON
ANALYSIS=$(cat src/api.ts | claude --print "Analyze this file and output JSON with:
{
  \"hasTests\": boolean,
  \"complexity\": \"low\" | \"medium\" | \"high\",
  \"issues\": string[]
}
Output only valid JSON.")

echo $ANALYSIS | jq '.issues[]'
```

---

## 7. Integrating with CI/CD

### GitHub Actions: Automated Code Review

```yaml
# .github/workflows/claude-review.yml
name: Claude Code Review

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Install Claude Code
        run: npm install -g @anthropic-ai/claude-code

      - name: Run Claude Review
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          git diff origin/main...HEAD | claude --print "
          Review this PR diff for:
          1. Security vulnerabilities
          2. Unhandled errors or edge cases  
          3. Missing test coverage for new code
          4. Violations of our coding standards
          
          Format: GitHub markdown with headers for each category.
          Be concise — only flag genuine issues.
          " > review_comment.md

      - name: Post Review Comment
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const body = fs.readFileSync('review_comment.md', 'utf8');
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: `## Claude Code Review\n\n${body}`
            });
```

### Pre-Commit Hook

```bash
#!/usr/bin/env bash
# .git/hooks/pre-commit

STAGED=$(git diff --staged --name-only --diff-filter=ACM | grep -E '\.(ts|tsx|js|jsx)$')

if [ -z "$STAGED" ]; then
  exit 0
fi

echo "Running Claude pre-commit check..."

DIFF=$(git diff --staged -- $STAGED)
RESULT=$(echo "$DIFF" | claude --print "
Check for: syntax errors, obvious bugs, console.log statements, 
TODO comments, and hardcoded secrets (API keys, passwords).
If all clear, respond: PASS
If issues found, respond: FAIL: [brief description]
Output only PASS or FAIL: description.
")

if [[ "$RESULT" == FAIL* ]]; then
  echo "❌ Pre-commit check failed: ${RESULT#FAIL: }"
  exit 1
fi

echo "✓ Pre-commit check passed"
exit 0
```

### Automated Documentation Updates

```yaml
# .github/workflows/update-docs.yml
name: Update API Docs

on:
  push:
    paths:
      - 'src/routes/**'
      - 'src/api/**'

jobs:
  update-docs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install Claude Code
        run: npm install -g @anthropic-ai/claude-code

      - name: Update API documentation
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          cat src/routes/*.ts | claude --print "
          Generate OpenAPI 3.0 YAML documentation for these Express routes.
          Include: path, method, description, request body schema, 
          response schemas for 200, 400, 401, 500.
          " > docs/api.yaml

      - name: Commit docs
        run: |
          git config --local user.email "github-actions@github.com"
          git config --local user.name "GitHub Actions"
          git add docs/api.yaml
          git diff --staged --quiet || git commit -m "docs: auto-update API docs"
          git push
```

---

## 8. Working with Large Files

### The Problem

Files over ~1,000 lines are expensive to include in full. For a 2,000-line file, you're spending 10,000 tokens just to load it.

### Strategy 1: Read Sections, Not Files

```
> Read lines 120-180 of src/parser.ts and explain what the 
  parseStatementList function does.
```

### Strategy 2: Function-Level Targeting

```
> Find the definition of validatePaymentMethod in src/billing/validator.ts.
  Show only that function and any helper functions it calls.
```

### Strategy 3: Outline First

```
> List all exported functions in src/services/user.ts with a one-line 
  description of each. Don't show me the implementation.
```

Then target only what you need:

```
> Now show me the full implementation of createUser and updateUser only.
```

### Strategy 4: Split Large Files Before Editing

For files over 500 lines, ask Claude to split them first:

```
> src/api.ts has grown to 800 lines. Looking at its contents, propose 
  how to split it into smaller, focused modules. Show the proposed 
  file structure and which functions go where. Don't make any changes yet.
```

Review the plan, then:

```
> The split looks good. Execute it.
```

---

## 9. Multi-File Refactors

Multi-file refactors are where Claude Code really shines — and where things can go wrong without a plan.

### The Safe Refactor Pattern

**Phase 1: Map the impact**

```
> I want to rename the User type to AppUser throughout the codebase.
  First, run: grep -r "User" src/ --include="*.ts" -l
  List all affected files, then count how many references there are total.
  Don't change anything yet.
```

**Phase 2: Plan the changes**

```
> /plan Rename the User type to AppUser in all affected files. Make sure 
  to update: type definitions, imports, exports, JSDoc comments, and 
  any string references like "User" in error messages.
```

**Phase 3: Execute incrementally**

```
> Start with src/types/user.ts — rename the type and update exports.
  Run `npm run typecheck` after this file only.
```

```
> The types file is clean. Now update the imports in src/models/*.ts.
  Run typecheck again.
```

```
> Now update the routes. Run typecheck after all routes are done.
```

**Phase 4: Final verification**

```
> Run the full test suite and typecheck. Show me any errors.
```

### Dependency-Order Refactors

When refactoring a type that many things depend on, always work **inside-out**:

```
Refactor order:
1. Core types (most depended-upon, refactor first)
2. Utility functions that use those types
3. Services that use utilities
4. Routes/controllers that use services
5. Tests (update last to reflect new behavior)
```

### Using TypeScript to Drive Refactors

TypeScript type errors are your guide:

```
> Change the return type of getUser from User | null to Result<User, UserNotFoundError>.
  After making that change in src/services/user.ts, run typecheck and fix 
  the type errors in consuming code one file at a time.
```

TypeScript will tell Claude exactly where to look next.

---

## 10. Debugging Sessions with Claude

### The Structured Debug Approach

When you hit a bug, give Claude maximum context upfront:

```
> I have a bug in the payment processing flow. Here's everything I know:

Error: "Cannot read properties of undefined (reading 'stripeId')"
Stack trace:
  at processPayment (src/billing/payment.ts:67)
  at POST /api/orders (src/routes/orders.ts:34)

Steps to reproduce:
1. Create an order for a guest user (not logged in)
2. Attempt checkout
3. Error occurs on step 3

Expected: Guest checkout should work or show a proper error
Actual: Server crashes with the above error

Files I think are involved:
- src/billing/payment.ts (line 67)
- src/routes/orders.ts (line 34)
- src/models/user.ts (the User type probably has stripeId)

Read these files and diagnose the bug. Don't fix yet — explain your diagnosis.
```

### Adding Strategic Logging

```
> Add temporary debug logging to trace the payment flow. 
  Add console.log statements at these points:
  - When the order handler receives the request (log req.user)
  - When processPayment is called (log the user argument)
  - Before the line that accesses stripeId (log the full user object)
  
  Use the format: console.log('[DEBUG payment]', ...)
  so I can easily find and remove them later.
```

### Test-Based Debugging

```
> Write a failing test that reproduces the bug: processPayment called with 
  a guest user (user without stripeId). The test should fail right now, 
  capturing the bug. Don't fix the bug yet.
```

Once the test is written and failing:

```
> Now fix the bug so the test passes. Don't change any other tests.
```

This is the test-driven bug fix approach — you now have a regression test permanently.

---

## 11. Test-Driven Development with Claude

TDD with Claude is highly effective because Claude can write both the tests and the implementation, but in the right order.

### The Red-Green-Refactor Loop

```
> Step 1: Write a failing test for the following behavior:
  
  Function: calculateDiscount(price: number, tier: 'basic' | 'pro' | 'enterprise')
  
  Rules:
  - basic: 5% discount
  - pro: 15% discount  
  - enterprise: 25% discount
  - Price must be positive (throw InvalidPriceError if not)
  - Return value rounded to 2 decimal places
  
  Write the test in src/pricing.test.ts. Don't create src/pricing.ts yet.
  Run the tests and confirm they fail.
```

```
> Step 2: Now implement calculateDiscount in src/pricing.ts to make 
  all tests pass. Run the tests after.
```

```
> Step 3: The implementation works. Now refactor it: 
  - Extract the discount rates into a constant object
  - Add JSDoc comments
  Keep all tests green.
```

### Behavior-Driven Tests

For complex business logic, describe behavior in natural language and let Claude translate to tests:

```
> I need tests for the subscription renewal logic. Here are the business rules:

  1. Annual subscriptions renew 7 days before expiry
  2. Monthly subscriptions renew 1 day before expiry
  3. If payment fails, retry 3 times over 24 hours
  4. After 3 failures, downgrade to free tier and send a notification
  5. A manual renewal can be triggered any time before expiry
  6. Renewals are idempotent — renewing twice should be a no-op

  Write comprehensive tests covering all these rules, plus edge cases 
  (what if the renewal date is a weekend? what if the user cancels 
  mid-retry cycle?).
  
  Use mocks for the payment service. The types are in src/types/subscription.ts.
```

### Adding Tests to Untested Code

```
> src/utils/date.ts has no tests. Read the file and write comprehensive 
  tests for all exported functions. Aim for edge cases:
  - Invalid inputs
  - Timezone edge cases
  - Daylight saving time transitions
  - Leap years for date arithmetic functions
```

---

## 12. Key Takeaways

- **Context engineering is active work** — point Claude at exactly the files it needs, don't let it browse aimlessly
- **`--print` flag unlocks automation** — shell scripts, CI pipelines, git hooks become AI-powered
- **CLAUDE.md scales to monorepos** with a root file plus per-package files
- **Custom slash commands** encode team workflows — commit them to share across the team
- **For multi-file refactors**: map → plan → execute incrementally → verify at each step
- **Debugging pattern**: describe fully upfront, diagnose before fixing, write a regression test
- **TDD with Claude**: write failing tests first, then implement, then refactor — this produces the most reliable code
- **Large files**: summarize first, target sections, split when over 500 lines

---

## 13. Exercises

### Exercise 1: Context Engineering
Take an existing project. Write a task description for a feature change that includes explicit file references. Compare the output quality to a vague version of the same request.

### Exercise 2: Custom Commands
Create three custom slash commands for your project:
- `/review` — security and error handling review
- `/coverage` — identify and fill test gaps  
- `/changelog` — generate a changelog entry from git log

### Exercise 3: Shell Script
Write a git pre-commit hook using `claude --print` that checks for hardcoded secrets (API keys, passwords) in staged files.

### Exercise 4: Multi-File Refactor
Pick a naming inconsistency in an existing codebase (or introduce one). Use the safe refactor pattern (map → plan → incremental execution) to fix it.

### Exercise 5: TDD Loop
Pick a utility function that doesn't exist yet in your project. Write the tests first using Claude, then the implementation, then refactor. Observe how the test-first constraint shapes the API design.

### Exercise 6: CI Integration
Set up the GitHub Actions Claude review workflow. Make a small PR and observe the automated review. Adjust the review prompt based on what you get.

---

## Next Steps

- Read [`ADVANCED_GUIDE.md`](ADVANCED_GUIDE.md) for agents, MCP, and hooks
- Study [`docs/07-building-agents.md`](docs/07-building-agents.md) for SDK-level agent building
- Review [`docs/08-existing-codebases.md`](docs/08-existing-codebases.md) for more codebase onboarding patterns
- Check [`examples/agent/`](examples/agent/) for working agent code

---

*Part of the [Claude Mastery](CLAUDE_MASTERY.md) learning series.*
