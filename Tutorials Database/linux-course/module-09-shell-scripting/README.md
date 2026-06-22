# Module 09: Shell Scripting

> **Module focus:** Bash scripting fundamentals — variables, conditionals, loops, functions, error handling — applied to real DevOps automation: deployment scripts, health checks, and CI/CD glue code.

---

## 1. Introduction

Shell scripting is the glue that holds DevOps automation together. Deployment scripts, CI/CD pipeline steps, cron jobs, Docker `ENTRYPOINT` scripts, and Kubernetes init containers are frequently just bash scripts. As a Node.js/Express developer, think of bash as "the scripting language the OS speaks natively" — every command you've learned in Modules 01-08 becomes a building block here.

---

## 2. Why This Topic Matters

- **Docker `ENTRYPOINT`/`CMD` scripts**: Many production Docker images use a shell script as the entrypoint to handle environment setup, wait-for-dependencies logic, then exec the actual app.
- **CI/CD pipeline steps** (GitHub Actions `run:`, Jenkins `sh` steps) are bash scripts.
- **Deployment automation**: zero-downtime deploy scripts, backup scripts, log rotation, health-check scripts — all bash.
- **Cron jobs**: scheduled maintenance tasks (cleanup, backups, certificate renewal) are bash scripts run by `cron`.
- Understanding bash deeply helps you read and debug OTHER people's scripts (and there are a LOT of them in any production environment).

---

## 3. Theory

### 3.1 Shebang, Execution, and Shell Types

```bash
#!/bin/bash          # interpret this script with bash, wherever it is on PATH
#!/usr/bin/env bash  # more portable - finds bash via PATH (preferred)
#!/bin/sh            # POSIX shell - more minimal, used in Alpine (no bash by default!)
```

```mermaid
flowchart LR
    A["./deploy.sh"] --> B{"Has execute<br/>permission?<br/>(chmod +x)"}
    B -->|No| C["Permission denied"]
    B -->|Yes| D["Kernel reads shebang line<br/>(#!/bin/bash)"]
    D --> E["Executes /bin/bash deploy.sh"]
    E --> F["Bash interprets script<br/>line by line"]
```

**Important Docker note**: Alpine-based images use `/bin/sh` (usually `dash` or `busybox sh`), NOT bash, by default. Scripts using bash-specific features (`[[ ]]`, arrays, `${var//search/replace}`) will FAIL on Alpine unless bash is installed (`apk add bash`) and the shebang is `#!/bin/bash`.

### 3.2 Exit Codes — The Universal Success/Failure Signal

Every command returns an **exit code**: `0` = success, non-zero (1-255) = failure (specific meaning varies by command). This is THE mechanism CI/CD pipelines use to determine pass/fail.

```bash
ls /tmp; echo $?     # $? = exit code of the last command (0 = success)
ls /nonexistent; echo $?  # non-zero (e.g., 2)
```

`set -e` makes a script exit immediately if ANY command fails (non-zero exit) — critical for deployment scripts where you don't want to continue after a failed step.

---

## 4. Internal Working

### 4.1 Variable Expansion and Quoting

```mermaid
flowchart TB
    A["Bash reads line"] --> B["Variable expansion<br/>$VAR, ${VAR}"]
    B --> C["Word splitting<br/>(unquoted vars split on spaces!)"]
    C --> D["Globbing<br/>(* expands to filenames)"]
    D --> E["Command execution"]

    F["Unquoted: rm $FILE"] -.->|"FILE='a b.txt'"| G["rm a b.txt<br/>= tries to remove TWO files: 'a' and 'b.txt'"]
    H["Quoted: rm \"$FILE\""] -.->|"FILE='a b.txt'"| I["rm 'a b.txt'<br/>= removes ONE file correctly"]
```

**This is THE most common bash bug**: failing to quote variables that might contain spaces or special characters. Always use `"$VAR"`, not `$VAR`.

### 4.2 Script Execution Flow with `set` Options

```bash
#!/bin/bash
set -euo pipefail
# -e: exit immediately if any command fails
# -u: error on undefined variables (catches typos like $FILEE instead of $FILE)
# -o pipefail: a pipeline's exit code is the first non-zero exit (not just the last command)
```

```mermaid
flowchart TD
    A["Script starts with set -euo pipefail"] --> B["Command 1"]
    B --> C{"Exit code 0?"}
    C -->|Yes| D["Command 2"]
    C -->|No -e triggers| E["Script exits immediately<br/>with that exit code"]
    D --> F["... continues"]
```

---

## 5. Visual Diagrams

### 5.1 Conditional and Loop Control Flow

```mermaid
flowchart TD
    subgraph IfElse["if/elif/else"]
        A["if [ condition ]"] -->|true| B["then block"]
        A -->|false| C["elif [ condition2 ]"]
        C -->|true| D["elif block"]
        C -->|false| E["else block"]
    end

    subgraph Loops["Loop types"]
        F["for VAR in LIST; do ... done"]
        G["while [ condition ]; do ... done"]
        H["until [ condition ]; do ... done"]
    end
```

### 5.2 Docker Entrypoint Script Pattern

```mermaid
sequenceDiagram
    participant Docker
    participant Entrypoint as entrypoint.sh
    participant App as Node.js app

    Docker->>Entrypoint: Run as PID 1
    Entrypoint->>Entrypoint: Wait for DB to be ready (loop with nc/pg_isready)
    Entrypoint->>Entrypoint: Run migrations
    Entrypoint->>Entrypoint: Set up env vars / config
    Entrypoint->>App: exec node server.js
    Note over App: App replaces entrypoint as PID 1<br/>(exec, not fork - signals pass through correctly)
```

---

## 6. Detailed Explanations

### 6.1 Variables and Quoting

```bash
NAME="production"
echo "Deploying to $NAME"
echo "Deploying to ${NAME}"          # braces disambiguate (e.g., ${NAME}_backup)

# Command substitution
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
FILE_COUNT=$(ls /var/log | wc -l)

# Default values
PORT="${PORT:-3000}"                  # use $PORT if set, else default to 3000

# Always quote variables in conditionals and commands
if [ -z "$NAME" ]; then echo "NAME is empty"; fi
rm -f "$LOG_FILE"
```

### 6.2 Conditionals

```bash
# Test operators
if [ -f "$FILE" ]; then echo "File exists"; fi          # -f: regular file exists
if [ -d "$DIR" ]; then echo "Directory exists"; fi       # -d: directory exists
if [ -z "$VAR" ]; then echo "Empty"; fi                  # -z: string is empty
if [ -n "$VAR" ]; then echo "Not empty"; fi              # -n: string is non-empty
if [ "$A" -eq "$B" ]; then echo "Equal numbers"; fi      # -eq: numeric equality
if [ "$A" == "$B" ]; then echo "Equal strings"; fi       # ==: string equality

# [[ ]] is bash-specific, more powerful (supports regex, no word-splitting issues)
if [[ "$ENV" == "prod"* ]]; then echo "Production-like environment"; fi
if [[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then echo "Valid semver"; fi

# Combining conditions
if [ -f "$FILE" ] && [ -r "$FILE" ]; then echo "File exists and is readable"; fi
```

### 6.3 Loops

```bash
# for loop over a list
for ENV in dev staging prod; do
  echo "Deploying to $ENV"
done

# for loop over files
for FILE in /var/log/*.log; do
  echo "Processing $FILE"
done

# while loop - common for "wait until ready"
RETRIES=0
until curl -sf http://localhost:3000/health > /dev/null; do
  RETRIES=$((RETRIES + 1))
  if [ "$RETRIES" -ge 30 ]; then
    echo "App failed to start after 30 attempts"
    exit 1
  fi
  echo "Waiting for app to be ready... ($RETRIES/30)"
  sleep 2
done
echo "App is ready!"
```

### 6.4 Functions

```bash
deploy_service() {
  local service_name="$1"
  local version="$2"

  echo "Deploying $service_name version $version"
  if ! docker pull "myregistry/$service_name:$version"; then
    echo "ERROR: Failed to pull image" >&2
    return 1
  fi
  docker stop "$service_name" 2>/dev/null || true
  docker run -d --name "$service_name" "myregistry/$service_name:$version"
}

deploy_service "api" "v1.2.3" || { echo "Deployment failed"; exit 1; }
```

### 6.5 Argument Parsing and `$@`/`$*`

```bash
#!/bin/bash
# Usage: ./deploy.sh --env prod --version v1.2.3

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) ENV="$2"; shift 2 ;;
    --version) VERSION="$2"; shift 2 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

echo "Environment: $ENV, Version: $VERSION"
```

---

## 7. Command Syntax

```bash
#!/bin/bash
VAR=value
$VAR  ${VAR}  $(command)  $((arithmetic))
if [ condition ]; then ... elif ... else ... fi
[[ condition ]]
for VAR in LIST; do ... done
while [ condition ]; do ... done
until [ condition ]; do ... done
function_name() { ... }
case "$VAR" in pattern) ... ;; esac
set -euo pipefail
trap 'cleanup' EXIT
```

---

## 8. Command Breakdown

### `set` (shell options)

| What it does | Configures shell behavior — critical for robust scripts |
|---|---|
| **Syntax** | `set -OPTIONS` |
| **Options** | `-e` exit on error; `-u` error on unset variables; `-x` print each command before executing (debug mode); `-o pipefail` propagate pipeline failures |
| **Examples** | `set -euo pipefail` (the standard "strict mode" header for production scripts); `set -x` (temporarily, for debugging — shows exactly what's executing) |
| **Production use case** | Every deployment/CI script should start with `set -euo pipefail` to fail fast and loudly rather than silently continuing after errors |
| **Troubleshooting** | `set -e` doesn't catch failures inside `if`, `&&`/`\|\|`, or command substitution in some contexts — always explicitly check exit codes for critical commands |

### `trap`

| What it does | Run a command/function when the script receives a signal or exits |
|---|---|
| **Syntax** | `trap 'COMMAND' SIGNAL` |
| **Examples** | `trap 'rm -f "$TMPFILE"' EXIT` (cleanup temp files even if script fails); `trap 'echo "Interrupted"; exit 1' INT TERM` |
| **Production use case** | Ensuring lock files, temp directories, or partial deployment state are cleaned up regardless of how the script exits (success, error, or Ctrl+C) |

### `test` / `[` / `[[`

| What it does | Evaluate conditional expressions |
|---|---|
| **Syntax** | `[ EXPRESSION ]` (POSIX, `test` builtin); `[[ EXPRESSION ]]` (bash extension) |
| **Options** | `-f` file exists; `-d` dir exists; `-x` executable; `-z`/`-n` string empty/non-empty; `-eq`/`-ne`/`-lt`/`-gt` numeric comparison; `=~` regex match (bash only) |
| **Examples** | `[[ -f /etc/myapp.conf ]] && echo "config exists"`; `[[ "$1" =~ ^[0-9]+$ ]] && echo "numeric argument"` |
| **Troubleshooting** | `[ $VAR == "value" ]` fails with "unary operator expected" if `$VAR` is empty/unquoted — always quote: `[ "$VAR" == "value" ]`, or use `[[ ]]` which handles this better |

### `read`

| What it does | Read input into variables (from stdin, files, or user input) |
|---|---|
| **Syntax** | `read [-p PROMPT] [-r] VAR` |
| **Examples** | `read -p "Deploy to production? (y/n) " CONFIRM`; `while IFS= read -r line; do echo "$line"; done < file.txt` |
| **Production use case** | Interactive confirmation prompts in deployment scripts (`if [[ "$CONFIRM" != "y" ]]; then exit 1; fi`); reading config files line-by-line |

### `exit` / `$?`

| What it does | Terminate script with a specific exit code / check the last command's exit code |
|---|---|
| **Syntax** | `exit [CODE]`; `$?` |
| **Examples** | `exit 0` (success); `exit 1` (generic failure); custom codes for specific failure types in CI (`exit 2` = "tests failed", `exit 3` = "build failed") |
| **Production use case** | CI/CD pipelines check the exit code of each step — non-zero fails the pipeline and (often) prevents deployment |

---

## 9. Real-World Examples

### 9.1 "Wait for it" — Database Readiness Check (Docker Entrypoint Pattern)

```bash
#!/bin/bash
set -euo pipefail

DB_HOST="${DB_HOST:-db}"
DB_PORT="${DB_PORT:-5432}"
MAX_RETRIES=30
RETRY_INTERVAL=2

echo "Waiting for database at $DB_HOST:$DB_PORT..."
for i in $(seq 1 "$MAX_RETRIES"); do
  if nc -z "$DB_HOST" "$DB_PORT" 2>/dev/null; then
    echo "Database is ready!"
    break
  fi
  if [ "$i" -eq "$MAX_RETRIES" ]; then
    echo "ERROR: Database not ready after $((MAX_RETRIES * RETRY_INTERVAL)) seconds" >&2
    exit 1
  fi
  echo "Attempt $i/$MAX_RETRIES: database not ready, retrying in ${RETRY_INTERVAL}s..."
  sleep "$RETRY_INTERVAL"
done

echo "Running database migrations..."
npm run migrate

echo "Starting application..."
exec node server.js   # exec replaces this script's process - app becomes PID 1
```

### 9.2 Simple Deployment Script with Rollback

```bash
#!/bin/bash
set -euo pipefail

APP_DIR="/var/www/myapp"
RELEASES_DIR="$APP_DIR/releases"
CURRENT_LINK="$APP_DIR/current"
NEW_RELEASE="$RELEASES_DIR/$(date +%Y%m%d_%H%M%S)"

trap 'echo "Deployment failed - rolling back not automatic, check $NEW_RELEASE"' ERR

echo "Creating new release directory: $NEW_RELEASE"
mkdir -p "$NEW_RELEASE"

echo "Cloning latest code..."
git clone --depth 1 --branch main git@github.com:myorg/myapp.git "$NEW_RELEASE"

cd "$NEW_RELEASE"
echo "Installing dependencies..."
npm ci --production

echo "Running health check on new release (build verification)..."
node -e "require('./server.js')" --check 2>/dev/null || { echo "Build check failed"; exit 1; }

echo "Switching symlink..."
ln -sfn "$NEW_RELEASE" "$CURRENT_LINK"

echo "Restarting application..."
sudo systemctl restart myapp

echo "Deployment complete: $NEW_RELEASE"
```

### 9.3 Log Cleanup Cron Script

```bash
#!/bin/bash
set -euo pipefail

LOG_DIR="/var/log/myapp"
DAYS_TO_KEEP=14

echo "Cleaning logs older than $DAYS_TO_KEEP days in $LOG_DIR"
find "$LOG_DIR" -name "*.log" -mtime "+$DAYS_TO_KEEP" -print -delete

echo "Current disk usage:"
du -sh "$LOG_DIR"
```

---

## 10. Production Use Cases

1. **Docker `ENTRYPOINT` scripts**: wait-for-dependency loops, environment variable validation, then `exec` the main process (preserving PID 1 / signal handling — see Module 06).
2. **CI/CD pipeline steps**: GitHub Actions/Jenkins `run`/`sh` steps are bash — build, test, lint, deploy commands chained with proper exit-code checking.
3. **Zero-downtime deployment scripts**: symlink-swap pattern (Module 01) combined with health checks before switching traffic.
4. **Cron-based maintenance**: log rotation, database backups, certificate renewal checks, disk cleanup.
5. **Server bootstrapping** (EC2 user-data, Ansible `shell` tasks): initial setup scripts that install packages, configure services, and start applications.

---

## 11. Common Mistakes

1. **Not quoting variables** — `rm $FILE` vs `rm "$FILE"` — causes word-splitting bugs, especially with filenames containing spaces.
2. **Missing `set -euo pipefail`** — scripts silently continue after failures, masking real problems until much later.
3. **Using `#!/bin/bash` features in `#!/bin/sh` scripts** (or vice versa) — breaks on Alpine/minimal images where `/bin/sh` isn't bash.
4. **Comparing strings with `=` vs numbers with `-eq`** — `[ "$a" = "$b" ]` for strings, `[ "$a" -eq "$b" ]` for numbers; mixing them up causes subtle bugs (`"10" -eq "9"` is false numerically, but `"10" = "9"` is also false — the bug is more subtle with leading zeros or different formats).
5. **Infinite loops without exit conditions** in "wait for X" patterns — always have a max retry count.
6. **Hardcoding paths/values** instead of using variables/environment variables — makes scripts non-portable across environments.
7. **Not handling the case where a command in a pipeline fails** — without `pipefail`, `false | true` has exit code 0 (from `true`), masking the failure of `false`.

---

## 12. Best Practices

- Start every script with `#!/bin/bash` (or `#!/usr/bin/env bash`) and `set -euo pipefail`.
- Always quote variable expansions: `"$VAR"`, `"${VAR}"`.
- Use `local` for variables inside functions to avoid polluting global scope.
- Use `trap ... EXIT` for cleanup (temp files, locks).
- Provide default values for environment variables: `"${VAR:-default}"`.
- Add meaningful error messages to stderr (`echo "Error: ..." >&2`) and use specific exit codes.
- Use `shellcheck` (a static analysis tool) to catch common bash bugs before they reach production.
- For anything beyond ~100 lines or complex logic, consider whether Python/Node.js would be more maintainable — bash is best for orchestration/glue, not complex logic.

---

## 13. Security Considerations

- **Never `eval` user-supplied input** — major injection risk.
- **Be careful with `rm -rf "$VAR"`** — if `$VAR` is empty/unset and unquoted, `rm -rf $VAR/*` could become `rm -rf /*`. `set -u` helps catch unset variables before this happens.
- **Don't hardcode secrets in scripts** — use environment variables, secret managers (AWS Secrets Manager, Kubernetes Secrets), never commit credentials to version control.
- **Validate/sanitize external input** (command-line args, file contents) before using in commands, especially if constructing commands dynamically.
- **Avoid `curl | bash`** patterns from untrusted sources in production — verify scripts before execution, or pin to checksummed releases.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Bash Fundamentals

**Objective:** Practice variables, conditionals, and loops.

**Steps:**
```bash
mkdir -p ~/labs/bash-basics && cd ~/labs/bash-basics

cat > basics.sh << 'EOF'
#!/bin/bash
set -euo pipefail

ENVIRONMENTS=(dev staging production)

for ENV in "${ENVIRONMENTS[@]}"; do
  if [[ "$ENV" == "production" ]]; then
    echo "$ENV: requires manual approval"
  else
    echo "$ENV: auto-deploy enabled"
  fi
done

read -p "Enter a number: " NUM
if [[ "$NUM" =~ ^[0-9]+$ ]]; then
  if [ "$NUM" -gt 100 ]; then
    echo "Large number"
  else
    echo "Small number"
  fi
else
  echo "Not a valid number"
fi
EOF

chmod +x basics.sh
./basics.sh
```

**Expected Output:** Loop prints deploy policy per environment; the number check correctly classifies input as valid/invalid and large/small.

---

### Lab 2 (Intermediate): Build a Health-Check Wait Script

**Objective:** Build the "wait for service" pattern used in Docker entrypoints.

**Steps:**
```bash
mkdir -p ~/labs/wait-script && cd ~/labs/wait-script

# Start a "slow starting" server (simulates a DB taking time to be ready)
cat > slow-server.js << 'EOF'
setTimeout(() => {
  require('http').createServer((req, res) => res.end('OK')).listen(4000, () => {
    console.log('Server ready on :4000');
  });
}, 8000);  // takes 8 seconds to start
EOF
node slow-server.js &

# Build the wait script
cat > wait-for-it.sh << 'EOF'
#!/bin/bash
set -euo pipefail

HOST="${1:-localhost}"
PORT="${2:-4000}"
MAX_RETRIES=10
INTERVAL=2

for i in $(seq 1 "$MAX_RETRIES"); do
  if nc -z "$HOST" "$PORT" 2>/dev/null; then
    echo "$(date '+%H:%M:%S') - $HOST:$PORT is ready (attempt $i)"
    exit 0
  fi
  echo "$(date '+%H:%M:%S') - $HOST:$PORT not ready, attempt $i/$MAX_RETRIES"
  sleep "$INTERVAL"
done

echo "ERROR: $HOST:$PORT not ready after $((MAX_RETRIES * INTERVAL))s" >&2
exit 1
EOF

chmod +x wait-for-it.sh
./wait-for-it.sh localhost 4000
```

**Expected Output:** The script polls every 2 seconds, printing "not ready" attempts, then succeeds once the server starts (~8 seconds in).

**Troubleshooting:** If `nc` isn't available, install with `apt install -y netcat` or use `curl -sf http://localhost:4000` as the readiness check instead.

---

### Lab 3 (Advanced): Full Deployment Script with Error Handling and Rollback

**Objective:** Build a realistic deploy script with validation, error handling, logging, and rollback capability.

**Steps:**
```bash
mkdir -p ~/labs/deploy-sim/{releases,shared} && cd ~/labs/deploy-sim

cat > deploy.sh << 'EOF'
#!/bin/bash
set -euo pipefail

APP_DIR="$(pwd)"
RELEASES_DIR="$APP_DIR/releases"
CURRENT_LINK="$APP_DIR/current"
LOG_FILE="$APP_DIR/deploy.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_FILE"
}

rollback() {
  log "ERROR: Deployment failed. Rolling back..."
  PREVIOUS=$(ls -1 "$RELEASES_DIR" | sort -r | sed -n '2p')
  if [ -n "$PREVIOUS" ]; then
    ln -sfn "$RELEASES_DIR/$PREVIOUS" "$CURRENT_LINK"
    log "Rolled back to $PREVIOUS"
  else
    log "No previous release to roll back to!"
  fi
  exit 1
}

trap rollback ERR

VERSION=$(date +%Y%m%d_%H%M%S)
NEW_RELEASE="$RELEASES_DIR/$VERSION"

log "Starting deployment of version $VERSION"
mkdir -p "$NEW_RELEASE"
echo "console.log('App version $VERSION running');" > "$NEW_RELEASE/app.js"

log "Validating new release..."
node -c "$NEW_RELEASE/app.js"   # syntax check

# Simulate a failure on every other deploy for demonstration
if [ $((RANDOM % 2)) -eq 0 ]; then
  log "Simulated validation failure!"
  false   # triggers ERR trap -> rollback
fi

log "Switching to new release..."
ln -sfn "$NEW_RELEASE" "$CURRENT_LINK"

log "Deployment successful: $VERSION"
node "$CURRENT_LINK/app.js"
EOF

chmod +x deploy.sh

# Run it multiple times to see both success and rollback paths
./deploy.sh || true
./deploy.sh || true
./deploy.sh || true

cat deploy.log
```

**Expected Output:** Some runs succeed (printing "App version ... running"); others trigger the simulated failure and the `rollback` function via the `ERR` trap, restoring `current` to point at the previous successful release. `deploy.log` shows the full audit trail.

**Troubleshooting:** If `current` doesn't exist on the very first run and that run fails, `rollback` will report "No previous release to roll back to" — this is expected for the first deployment.

---

## 15. Mini Assignments

1. Write a script that takes a directory path as an argument, validates it exists, and prints the count of `.log` files older than 7 days.
2. Explain why `set -e` alone might not catch a failure in `mycommand | grep pattern` and how `pipefail` fixes this.
3. Write a function `retry()` that takes a command and retries it up to 3 times with a 5-second delay between attempts.
4. Research: what's the difference between `source script.sh` and `./script.sh` (running in the current shell vs a subshell), and why does it matter for scripts that `export` environment variables?

---

## 16. Quiz Questions

1. **What does `set -euo pipefail` do, and why is it considered "strict mode"?**
   <details><summary>Answer</summary>`-e` exits the script immediately if any command returns non-zero; `-u` errors on use of undefined variables (catches typos); `-o pipefail` makes a pipeline's exit status the first non-zero exit code in the pipeline (not just the last command). Together, these prevent scripts from silently continuing after errors.</details>

2. **Why is `rm -rf "$DIR"/*` safer than `rm -rf $DIR/*`?**
   <details><summary>Answer</summary>If `$DIR` is unset or empty and unquoted, `$DIR/*` could expand unexpectedly (e.g., to `/*` if there's a leading slash issue), potentially deleting the entire filesystem. Quoting `"$DIR"` prevents word-splitting issues, and combined with `set -u`, an unset `$DIR` would cause the script to error out before reaching the `rm` command at all.</details>

3. **What's the difference between `[ ]` and `[[ ]]` in bash?**
   <details><summary>Answer</summary>`[ ]` is the POSIX `test` command, available in all shells (`/bin/sh`), but more error-prone with unquoted variables and doesn't support regex (`=~`) or pattern matching. `[[ ]]` is a bash (and zsh/ksh) builtin keyword with safer parsing (no word-splitting on unquoted variables inside it), supports `=~` for regex, and `&&`/`||` directly inside the brackets.</details>

4. **In a Docker entrypoint script, why is `exec node server.js` (with `exec`) preferred over just `node server.js`?**
   <details><summary>Answer</summary>`exec` replaces the current shell process with the new program, rather than running it as a child process. This means the Node.js process becomes PID 1 directly (rather than the shell remaining PID 1 with node as a child) — ensuring signals like `SIGTERM` from `docker stop`/Kubernetes are delivered directly to the Node.js process, not "absorbed" by an intermediate shell that may not forward them.</details>

5. **What does `"${PORT:-3000}"` mean?**
   <details><summary>Answer</summary>It expands to the value of `$PORT` if it's set and non-empty, otherwise defaults to `3000`. This is the standard pattern for providing default configuration values in scripts.</details>

---

## 17. Interview Questions

1. **Q: You're writing a Docker entrypoint script for a Node.js app that depends on Postgres and Redis being available before it starts. How would you structure this script, and why?**
   **A:** I'd write a bash script with `set -euo pipefail`, that: (1) loops checking `nc -z $DB_HOST $DB_PORT` and `nc -z $REDIS_HOST $REDIS_PORT` (or uses tool-specific readiness checks like `pg_isready`) with a max retry count and sleep interval, failing with a clear error if the dependencies never become ready (avoiding infinite hangs in CI/CD or container orchestration); (2) once dependencies are ready, run any necessary migrations (`npm run migrate`); (3) finally, use `exec node server.js` to replace the shell process with the Node.js process, so it becomes PID 1 and receives signals (SIGTERM) directly for graceful shutdown. I'd make host/port values configurable via environment variables with sensible defaults.

2. **Q: A teammate's deployment script ran `rm -rf $RELEASE_DIR/*` and accidentally deleted files outside the intended directory because `$RELEASE_DIR` was empty. How would you prevent this class of bug?**
   **A:** Several layers of defense: (1) `set -u` at the top of the script — would cause the script to fail immediately with "unbound variable" if `$RELEASE_DIR` is never set, before reaching the dangerous command. (2) Always quote variables: `rm -rf "${RELEASE_DIR:?RELEASE_DIR must be set}"/*` — the `:?` syntax causes bash to error with a custom message if the variable is unset or empty, which is even more explicit than `-u` alone. (3) Validate critical path variables explicitly with a check like `[ -n "$RELEASE_DIR" ] && [ -d "$RELEASE_DIR" ]` before any destructive operation. (4) Consider using `shellcheck` in CI to catch unquoted variables and other common issues automatically.

3. **Q: Explain the difference in behavior between `command1 && command2` and `command1; command2`.**
   **A:** `command1 && command2` runs `command2` ONLY IF `command1` succeeds (exit code 0). `command1; command2` runs `command2` regardless of whether `command1` succeeded — they're sequential but independent. This matters in deployment scripts: `git pull && npm install && npm run build` ensures each step only proceeds if the previous succeeded, whereas using `;` would attempt `npm install` even if `git pull` failed (potentially building stale/broken code).

4. **Q: How would you debug a bash script that's failing in CI but works fine when you run it manually on your laptop?**
   **A:** Common causes and debugging steps: (1) Run with `bash -x script.sh` (or add `set -x` near the top) to see exactly which command is failing and with what expanded variable values — CI logs can capture this. (2) Check for environment differences — CI runners may not have the same PATH, installed tools, or environment variables (especially `HOME`, locale settings) as a local dev machine. (3) Check the shell being used — CI might invoke the script with `sh` instead of `bash` if the shebang isn't being respected or the script is sourced rather than executed, causing bash-specific syntax (`[[ ]]`, arrays) to fail. (4) Check for assumptions about working directory — CI often runs from a different directory than expected; use absolute paths or `cd` explicitly with error checking.

5. **Q: What's the purpose of a `trap ... EXIT` handler, and give a production example of when you'd use one.**
   **A:** `trap 'COMMAND' EXIT` registers a command to run automatically when the script exits, REGARDLESS of whether it exits normally, due to an error (with `set -e`), or via a signal (Ctrl+C) — making it ideal for cleanup that must always happen. A production example: a script that creates a temporary lock file to prevent concurrent runs (`touch /tmp/deploy.lock`) would use `trap 'rm -f /tmp/deploy.lock' EXIT` to guarantee the lock file is removed even if the deployment fails partway through — preventing the lock from being stuck forever and blocking future deployment attempts.

---

## 18. Advanced Topics

- **Arrays and associative arrays**: `declare -A config=([env]=prod [region]=us-east-1)`.
- **Process substitution**: `diff <(command1) <(command2)`.
- **Here-documents and here-strings**: `cat <<EOF ... EOF`, `grep pattern <<< "$string"`.
- **String manipulation**: `${VAR%pattern}` (remove suffix), `${VAR#pattern}` (remove prefix), `${VAR//search/replace}`.
- **`shellcheck`**: Static analysis tool — should be part of any CI pipeline that lints shell scripts.
- **Writing idempotent scripts**: scripts safe to run multiple times without unintended side effects (important for configuration management).

---

## 19. Summary

- Bash scripts are the automation backbone of DevOps: Docker entrypoints, CI/CD steps, deployment and maintenance scripts.
- `set -euo pipefail`, proper quoting, and explicit error handling separate "scripts that work on my laptop" from production-grade automation.
- Exit codes (`$?`, `exit N`) are the universal pass/fail signal that CI/CD systems and orchestration tools rely on.
- `exec` in entrypoint scripts ensures proper signal handling (PID 1) for graceful shutdown.
- `trap` enables reliable cleanup regardless of how/why a script exits.

**Connects To:**
- **Docker** → Entrypoint scripts, wait-for-dependency patterns, `exec` for PID 1 (Module 16).
- **Kubernetes** → Init containers, readiness probe scripts (Module 17).
- **CI/CD** → Pipeline steps are bash; exit codes determine pipeline success/failure (Module 19).
- **Production Ops** → Deployment, backup, and maintenance automation (Module 20).

**Previous module:** [Module 08 — Package Management](../module-08-package-management/README.md) | **Next module:** [Module 10 — systemd and Services](../module-10-systemd-and-services/README.md)
