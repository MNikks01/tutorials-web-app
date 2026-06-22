# Module 03: File Operations & Text Processing

> **Module focus:** Searching, filtering, and transforming text and files — the core toolkit for log analysis, debugging, and writing automation scripts. This is arguably the **highest-ROI module** for day-to-day DevOps work.

---

## 1. Introduction

DevOps work is, in large part, **text processing**: parsing logs, filtering config files, extracting metrics, transforming JSON/CSV in pipelines. Linux's small, composable text tools — `find`, `grep`, `awk`, `sed`, plus pipes and redirection — let you answer questions like "show me all 500 errors from the last hour across 12 log files" in a single line, without writing a Node.js script.

---

## 2. Why This Topic Matters

- **Incident response**: "Find every request that returned a 502 in the last 10 minutes across all Nginx logs" — done with `grep`/`awk` in seconds, vs writing/deploying a script.
- **CI/CD pipelines**: Extracting version numbers, replacing placeholders in config templates (`sed`), filtering build output for errors (`grep`).
- **Configuration management**: Editing config files in place via scripts (`sed -i`) — e.g., updating an Nginx `server_name` or a `.env` value during deployment.
- **Log aggregation**: Even with tools like ELK/Datadog, you'll often SSH in and need to quickly `grep`/`tail -f` a log when dashboards are down or for ad-hoc debugging.

---

## 3. Theory

### 3.1 Streams: stdin, stdout, stderr

Every process has three default file descriptors:

| FD | Name | Default Destination |
|---|---|---|
| 0 | `stdin` (standard input) | Keyboard / piped input |
| 1 | `stdout` (standard output) | Terminal |
| 2 | `stderr` (standard error) | Terminal |

```bash
command > file        # redirect stdout to file (overwrite)
command >> file       # redirect stdout to file (append)
command 2> file       # redirect stderr to file
command 2>&1          # redirect stderr to wherever stdout currently goes
command &> file       # redirect both stdout and stderr (bash shorthand)
command < file        # use file as stdin
command1 | command2   # pipe: stdout of command1 becomes stdin of command2
```

### 3.2 The Pipeline Philosophy

```bash
cat access.log | grep "ERROR" | awk '{print $1}' | sort | uniq -c | sort -rn | head -10
```

Each tool does ONE thing; the pipe (`|`) chains them. This is the same model used by:
- Kubernetes `kubectl logs pod | grep ...`
- CI scripts: `npm test 2>&1 | tee test-output.log`
- Log shipping: `tail -f app.log | jq '.level == "error"'`

---

## 4. Internal Working

### 4.1 How Pipes Work in the Kernel

```mermaid
flowchart LR
    P1["Process A<br/>(e.g. cat)"] -- "writes to fd 1 (stdout)" --> PIPE["Kernel Pipe Buffer<br/>(in-memory ring buffer)"]
    PIPE -- "Process B reads from fd 0 (stdin)" --> P2["Process B<br/>(e.g. grep)"]
```

A pipe is a kernel-managed in-memory buffer (typically 64KB on Linux). When `cat access.log | grep ERROR` runs:
1. The shell calls `pipe()` to create the buffer, then `fork()`s twice.
2. `cat`'s stdout (fd 1) is redirected (`dup2`) to the pipe's write end.
3. `grep`'s stdin (fd 0) is redirected to the pipe's read end.
4. Both processes run **concurrently** — `grep` can start processing before `cat` finishes, which is why piping huge files doesn't require holding everything in memory.

### 4.2 Regular Expressions — The Common Thread

`grep`, `sed`, and `awk` all use **regular expressions** (regex) for pattern matching. Understanding regex once pays off across all three tools (and JavaScript's `RegExp`, which you already know from Node.js!).

```mermaid
flowchart TB
    REGEX["Regular Expressions"]
    REGEX --> GREP["grep -E 'pattern'<br/>(filter lines)"]
    REGEX --> SED["sed 's/pattern/replacement/'<br/>(find & replace)"]
    REGEX --> AWK["awk '/pattern/ {action}'<br/>(field processing)"]
```

---

## 5. Visual Diagrams

### 5.1 A Real Log-Analysis Pipeline

```mermaid
flowchart LR
    A["access.log<br/>(raw text)"] --> B["grep '5[0-9][0-9]'<br/>(filter 5xx errors)"]
    B --> C["awk '{print $1}'<br/>(extract IP addresses)"]
    C --> D["sort"]
    D --> E["uniq -c<br/>(count occurrences)"]
    E --> F["sort -rn<br/>(sort by count desc)"]
    F --> G["head -10<br/>(top 10)"]
    G --> H["Top 10 IPs causing 5xx errors"]
```

### 5.2 `find` Decision Flow

```mermaid
flowchart TD
    START["find /path"] --> TYPE{"-type f/d/l?"}
    TYPE --> NAME{"-name pattern?"}
    NAME --> TIME{"-mtime/-newer?"}
    TIME --> SIZE{"-size?"}
    SIZE --> ACTION{"Action?"}
    ACTION -->|"-print (default)"| PRINT["List matching paths"]
    ACTION -->|"-delete"| DELETE["Delete matches"]
    ACTION -->|"-exec cmd {} \;"| EXEC["Run command per match"]
```

---

## 6. Detailed Explanations

### 6.1 Basic vs Extended Regular Expressions

- `grep` by default uses **Basic Regular Expressions (BRE)**: `\(`, `\)`, `\{`, `\+` need escaping.
- `grep -E` (or `egrep`) uses **Extended Regular Expressions (ERE)**: `(`, `)`, `{`, `+`, `|` work unescaped — closer to JavaScript regex.
- `awk` and modern `sed -E` also support extended syntax.

**Recommendation:** Always use `grep -E` for anything beyond trivial literal searches — it matches the regex syntax you already know from JS.

### 6.2 `awk` — Field Processing Mental Model

`awk` treats each line as a record split into fields (`$1`, `$2`, ... `$NF` for the last field), by default split on whitespace.

```bash
echo "GET /api/users 200 45ms" | awk '{print $1, $3}'
# GET 200
```

Think of it as: `for each line: split into fields; if (condition) { action }`.

### 6.3 `sed` — Stream Editor Mental Model

`sed` reads input line-by-line, applies an editing command (most commonly `s/pattern/replacement/flags` for substitution), and outputs the result.

```bash
sed 's/development/production/g' .env.template > .env
```

`sed -i` edits files **in place** — extremely common in CI/CD for templating config files (replacing `__VERSION__`, `__ENV__` placeholders).

---

## 7. Command Syntax

```bash
find [PATH] [EXPRESSION]
grep [OPTIONS] PATTERN [FILE...]
awk [OPTIONS] 'PROGRAM' [FILE...]
sed [OPTIONS] 'SCRIPT' [FILE...]
cat [OPTIONS] [FILE...]
tail [OPTIONS] [FILE...]
head [OPTIONS] [FILE...]
sort [OPTIONS] [FILE...]
uniq [OPTIONS] [FILE...]
wc [OPTIONS] [FILE...]
xargs [OPTIONS] [COMMAND]
cut [OPTIONS] [FILE...]
tr [OPTIONS] SET1 [SET2]
```

---

## 8. Command Breakdown

### `find`

| What it does | Recursively searches for files/directories matching criteria, optionally performing actions on matches |
|---|---|
| **Syntax** | `find [PATH] [EXPRESSION]` |
| **Options** | `-name PATTERN` (case-sensitive glob); `-iname` (case-insensitive); `-type f\|d\|l` (file/dir/symlink); `-mtime -N`/`+N` (modified < / > N days ago); `-size +100M` (larger than 100MB); `-exec CMD {} \;` (run command per match); `-delete`; `-maxdepth N`; `-newer FILE` |
| **Examples** | `find /var/log -name "*.log" -mtime +7 -delete` (delete logs older than 7 days); `find . -type f -name "*.js" -exec grep -l "TODO" {} \;` (find JS files containing TODO); `find / -size +500M -type f 2>/dev/null` (find large files, suppress permission errors) |
| **Production use case** | Log rotation/cleanup cron jobs: `find /var/log/myapp -name "*.log" -mtime +30 -delete`; finding orphaned PID files: `find /var/run -name "*.pid" -mtime +1` |
| **Troubleshooting** | `-exec` with `{} \;` runs the command **once per file** (slow for many files) — use `-exec CMD {} +` (batches arguments, like `xargs`) for performance; always test `-delete` with `-print` first! |

### `grep`

| What it does | Searches for lines matching a pattern |
|---|---|
| **Syntax** | `grep [OPTIONS] PATTERN [FILE...]` |
| **Options** | `-i` case-insensitive; `-v` invert match (lines NOT matching); `-r`/`-R` recursive; `-n` show line numbers; `-c` count matches; `-l` list filenames with matches only; `-E` extended regex; `-A N`/`-B N`/`-C N` show N lines after/before/around match; `-w` whole word; `-o` print only the matched part; `--color=always` |
| **Examples** | `grep -i "error" app.log`; `grep -rn "TODO" src/`; `grep -E "5[0-9]{2}" access.log` (5xx status codes); `grep -A 3 "Exception" error.log` (show exception + 3 lines of stack trace) |
| **Production use case** | `journalctl -u myapp | grep -i error`; `grep -c "200" access.log` for quick success-count; `grep -rl "DEPRECATED_API" src/` before a refactor |
| **Troubleshooting** | Forgetting `-r` when searching directories gives "Is a directory" errors; special regex characters (`.`, `*`, `[`, `(`) in literal searches need escaping or use `grep -F` (fixed string/literal) |

### `awk`

| What it does | Pattern-scanning and field-processing language |
|---|---|
| **Syntax** | `awk [OPTIONS] 'PATTERN {ACTION}' [FILE...]` |
| **Options** | `-F SEP` set field separator (default: whitespace); `-v var=value` pass a variable; built-ins: `$0` (whole line), `$1..$N` (fields), `NF` (number of fields), `NR` (record/line number), `print`, `printf` |
| **Examples** | `awk '{print $1, $7}' access.log` (print IP and request path); `awk -F: '{print $1}' /etc/passwd` (extract usernames, `:` delimited); `awk '$9 == 500 {print $0}' access.log` (lines where status code field = 500); `awk '{sum += $10} END {print sum}' access.log` (sum response sizes) |
| **Production use case** | Computing average response time from access logs; extracting specific columns from `ps`, `df`, `docker ps` output for scripting; generating CSV reports from logs |
| **Troubleshooting** | Field numbers depend on delimiter — always verify with `awk '{print NF}'` first; quoting issues (`'...'` vs `"..."`) when passing shell variables into `awk` programs (`-v` is safer) |

### `sed`

| What it does | Stream editor — performs find/replace and other line-based transformations |
|---|---|
| **Syntax** | `sed [OPTIONS] 'SCRIPT' [FILE...]` |
| **Options** | `-i` edit in place (`-i.bak` keeps a backup); `-e` multiple scripts; `-E`/`-r` extended regex; `s/pattern/replacement/flags` (flags: `g` global, `i` case-insensitive, `N` Nth occurrence); `d` delete matching lines; `p` print (often with `-n`) |
| **Examples** | `sed -i 's/__ENV__/production/g' config.yaml` (template substitution in CI); `sed -n '10,20p' file.txt` (print lines 10-20); `sed '/^#/d' config.conf` (remove comment lines); `sed -i.bak 's/DEBUG/INFO/' .env` (replace + backup) |
| **Production use case** | CI/CD pipelines templating Kubernetes manifests or `.env` files: `sed -i "s/{{IMAGE_TAG}}/${GITHUB_SHA}/g" deployment.yaml`; quick config edits during incidents (`sed -i 's/worker_processes 1/worker_processes auto/' /etc/nginx/nginx.conf`) |
| **Troubleshooting** | `sed -i` behaves differently on macOS (BSD sed requires `-i ''`) vs Linux (GNU sed) — a common cross-platform script bug; always test substitutions without `-i` first, or use `-i.bak` |

### `cat`, `tail`, `head`

| What it does | `cat`: print whole file(s); `tail`: print last N lines; `head`: print first N lines |
|---|---|
| **Syntax** | `cat [FILE...]`; `tail [-n N] [-f] [FILE]`; `head [-n N] [FILE]` |
| **Options** | `cat -n` number lines; `tail -f` follow (live updates, the most-used flag for log watching); `tail -F` follow + handle log rotation; `head -n -5` all but last 5 lines |
| **Examples** | `tail -f /var/log/nginx/access.log`; `tail -n 100 app.log`; `head -20 large.csv` |
| **Production use case** | `tail -f` is the #1 command for live-watching application logs during a deploy or incident; `tail -F` is preferred for long-running watches since it reattaches after `logrotate` renames the file |
| **Troubleshooting** | `tail -f` on a file that gets rotated (renamed, new file created with old name) keeps watching the OLD (now renamed) file's inode — use `tail -F` instead |

### `sort`, `uniq`, `wc`

| What it does | `sort`: sort lines; `uniq`: remove/count adjacent duplicate lines; `wc`: count lines/words/bytes |
|---|---|
| **Syntax** | `sort [OPTIONS] [FILE]`; `uniq [OPTIONS] [FILE]`; `wc [OPTIONS] [FILE]` |
| **Options** | `sort -n` numeric; `sort -r` reverse; `sort -k N` sort by field N; `sort -u` unique; `uniq -c` prefix with count; `uniq -d` only show duplicates; `wc -l` line count; `wc -c` byte count |
| **Examples** | `sort access.log \| uniq -c \| sort -rn` (frequency count, classic pattern); `awk '{print $1}' access.log \| sort -u \| wc -l` (count unique IPs) |
| **Production use case** | `cat error.log | sort | uniq -c | sort -rn | head` — instantly see the most frequent error messages |
| **Troubleshooting** | `uniq` only removes **adjacent** duplicates — always `sort` first |

### `xargs`

| What it does | Builds and executes commands from stdin input, passing it as arguments |
|---|---|
| **Syntax** | `command \| xargs [OPTIONS] [COMMAND]` |
| **Options** | `-n N` max N arguments per command invocation; `-I {}` placeholder for substitution; `-r`/`--no-run-if-empty` don't run if input is empty; `-P N` run N processes in parallel |
| **Examples** | `find . -name "*.log" \| xargs rm`; `find . -name "*.tmp" \| xargs -I {} mv {} /tmp/`; `cat hosts.txt \| xargs -I {} ssh {} 'uptime'` |
| **Production use case** | Bulk operations across many files/hosts: restarting services across a fleet, bulk-deleting old artifacts found by `find` |
| **Troubleshooting** | Always use `-r` to avoid running the command with zero arguments (e.g., `rm` with no files = error, but some commands with no args do something dangerous); filenames with spaces need `find -print0 \| xargs -0` |

### `cut`, `tr`

| What it does | `cut`: extract columns/fields by character position or delimiter; `tr`: translate or delete characters |
|---|---|
| **Syntax** | `cut OPTIONS [FILE]`; `tr [OPTIONS] SET1 [SET2]` |
| **Options** | `cut -d DELIM -f N` (field N by delimiter); `cut -c N-M` (character range); `tr 'a-z' 'A-Z'` (translate); `tr -d '\n'` (delete newlines); `tr -s ' '` (squeeze repeated chars) |
| **Examples** | `cut -d: -f1 /etc/passwd` (usernames); `echo "hello" \| tr 'a-z' 'A-Z'` → `HELLO`; `cat file \| tr -s ' '` (collapse multiple spaces) |
| **Production use case** | Quick column extraction when `awk` feels heavy; `tr -d '\r'` to fix Windows line-endings (`CRLF` → `LF`) in scripts uploaded from Windows |
| **Troubleshooting** | `cut -f` requires exact delimiter matches — multiple consecutive spaces break `-d ' '`; use `tr -s ' ' \| cut -d ' ' -f N` or just use `awk` |

---

## 9. Real-World Examples

```bash
# Find the top 10 IPs hitting your Node.js app's Nginx access log
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10

# Count requests by HTTP status code
awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c | sort -rn

# Find all 5xx errors in the last hour with surrounding context
grep -E ' 5[0-9]{2} ' /var/log/nginx/access.log | tail -50

# Replace placeholders in a Kubernetes manifest during CI/CD
sed -i "s/{{IMAGE_TAG}}/v1.2.3/g; s/{{REPLICAS}}/3/g" k8s/deployment.yaml

# Find and clean up old build artifacts (>7 days, >100MB) - DRY RUN first
find /opt/app/releases -mtime +7 -size +100M -print
find /opt/app/releases -mtime +7 -size +100M -delete

# Live-tail logs while filtering for errors only (great during deploys)
tail -F /var/log/myapp/app.log | grep --line-buffered -i "error\|exception"

# Extract and sum bytes transferred from access log (rough bandwidth estimate)
awk '{sum += $10} END {print sum/1024/1024 " MB"}' /var/log/nginx/access.log
```

---

## 10. Production Use Cases

1. **Incident triage**: Combining `grep`, `awk`, `sort`, `uniq -c` to quickly identify which endpoint/IP/user is causing an issue, before dashboards even update.
2. **CI/CD templating**: `sed -i` to inject build numbers, image tags, and environment-specific values into config files/manifests.
3. **Log rotation/cleanup**: `find -mtime +N -delete` cron jobs prevent disks from filling.
4. **Health-check scripts**: `grep -q "healthy" <(curl -s localhost/health)` patterns in deployment scripts to verify a service is up before proceeding.
5. **Data extraction for reporting**: Parsing CSV exports, server logs, or `docker stats` output with `awk`/`cut` to feed into spreadsheets or dashboards.

---

## 11. Common Mistakes

1. **Using `grep` on binary files** without `-a` — produces "binary file matches" instead of useful output.
2. **`sed -i` without testing first** — can silently corrupt config files; always dry-run without `-i` or use `-i.bak`.
3. **Forgetting `uniq` requires sorted input.**
4. **Using `find -exec rm {} \;`** for thousands of files — extremely slow vs `-exec rm {} +` or piping to `xargs`.
5. **Greedy regex in `sed`/`grep`** matching more than intended (`.*` is greedy) — leading to over-deletion or wrong replacements.
6. **Not quoting variables in pipelines** — `awk -v val=$myvar` without quotes can break on spaces/special characters.

---

## 12. Best Practices

- Build pipelines incrementally — run each stage alone first (`cmd1 | head`, then `cmd1 | cmd2 | head`, etc.) before chaining everything.
- Use `grep -E` over basic `grep` for regex consistency with JS.
- Always test destructive `find`/`sed -i` commands without the destructive flag first (`-print` instead of `-delete`, no `-i` first).
- Prefer `awk` over chains of `cut`/`tr`/`grep` when doing field-based logic — it's more readable and faster.
- Use `tail -F` (capital F) over `tail -f` for log files subject to rotation.
- For very large files, prefer `awk`/`sed`/`grep` (stream processing) over `cat file | ...` — though `cat file | grep` is harmless for reasonably sized files, direct `grep file` avoids an unnecessary process ("Useless Use of Cat").

---

## 13. Security Considerations

- **`grep` for secrets in logs**: Periodically `grep -riE "password|secret|api[_-]?key|token"` across logs to catch accidental secret logging — a common compliance check.
- **`sed -i` on config files containing secrets**: ensure backup files (`-i.bak`) created during edits don't end up world-readable or committed to git.
- **`find ... -exec`**: be extremely careful with `-exec rm -rf {} \;` — a wrong `-path`/`-name` can delete far more than intended. Always `-print` first.
- **Command injection via `xargs`/`-exec`**: filenames can contain malicious characters (`; rm -rf ~`); use `-print0`/`xargs -0` and avoid constructing shell commands from untrusted filenames.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Basic Filtering and Counting

**Objective:** Practice `grep`, `sort`, `uniq`, `wc` on a sample log file.

**Steps:**
```bash
mkdir -p ~/labs/module03 && cd ~/labs/module03
cat > access.log << 'EOF'
192.168.1.1 - - [11/Jun/2026] "GET /api/users HTTP/1.1" 200 512
192.168.1.2 - - [11/Jun/2026] "GET /api/orders HTTP/1.1" 500 128
192.168.1.1 - - [11/Jun/2026] "POST /api/login HTTP/1.1" 200 256
192.168.1.3 - - [11/Jun/2026] "GET /api/users HTTP/1.1" 404 64
192.168.1.1 - - [11/Jun/2026] "GET /api/orders HTTP/1.1" 500 128
EOF

grep "500" access.log
grep -c "200" access.log
awk '{print $1}' access.log | sort | uniq -c | sort -rn
wc -l access.log
```

**Expected Output:** `grep "500"` shows 2 lines; `grep -c "200"` shows `2`; the IP frequency count shows `192.168.1.1` with count 3.

**Troubleshooting:** If `uniq -c` shows duplicates not merged, you forgot to `sort` first.

---

### Lab 2 (Intermediate): `awk` and `sed` for Config Templating

**Objective:** Use `awk` to analyze the log, and `sed` to template a config file.

**Steps:**
```bash
cd ~/labs/module03

# Sum bytes transferred (field 6, last column in our sample)
awk '{sum += $6} END {print "Total bytes:", sum}' access.log

# Count status codes
awk '{print $5}' access.log | sort | uniq -c

# Create a config template
cat > app.conf.template << 'EOF'
PORT=__PORT__
ENV=__ENV__
LOG_LEVEL=__LOG_LEVEL__
EOF

sed -e 's/__PORT__/3000/' -e 's/__ENV__/production/' -e 's/__LOG_LEVEL__/info/' app.conf.template > app.conf
cat app.conf
```

**Expected Output:** `app.conf` contains `PORT=3000`, `ENV=production`, `LOG_LEVEL=info`.

**Troubleshooting:** If field numbers in `awk` don't line up, run `awk '{print NF, $0}' access.log` to see how many fields each line actually has — quoted strings with spaces (like `"GET /api/users HTTP/1.1"`) count as multiple fields by default.

---

### Lab 3 (Advanced): Full Incident-Response Pipeline

**Objective:** Build a one-liner that simulates real incident triage.

**Steps:**
```bash
cd ~/labs/module03

# Generate a larger synthetic log
for i in $(seq 1 200); do
  ip="192.168.1.$((RANDOM % 5 + 1))"
  status=$( [ $((RANDOM % 10)) -lt 2 ] && echo 500 || echo 200 )
  echo "$ip - - [11/Jun/2026] \"GET /api/resource$((RANDOM % 3)) HTTP/1.1\" $status $((RANDOM % 1000))"
done > big_access.log

# 1. How many total errors?
grep -c " 500 " big_access.log

# 2. Which IP causes the most errors?
grep " 500 " big_access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head -1

# 3. Which endpoint has the highest error rate?
grep " 500 " big_access.log | awk -F'"' '{print $2}' | awk '{print $2}' | sort | uniq -c | sort -rn

# 4. Build a one-shot summary report
{
  echo "=== Incident Report ==="
  echo "Total requests: $(wc -l < big_access.log)"
  echo "Total errors:   $(grep -c ' 500 ' big_access.log)"
  echo "Top error IP:"
  grep ' 500 ' big_access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head -1
} > incident_report.txt

cat incident_report.txt
```

**Expected Output:** A generated `incident_report.txt` summarizing total requests, total errors, and the top offending IP. Exact numbers vary due to `$RANDOM`.

**Troubleshooting:** If `awk -F'"'` field splitting looks off, print `$0` and `NF` first to understand how the quotes split the line — debugging awk field splitting interactively is a core skill.

---

## 15. Mini Assignments

1. Write a one-liner to find all `.env` files under `/opt` modified in the last 24 hours.
2. Write a `sed` command that comments out (`#` prefix) all lines containing `DEBUG=true` in a file, in place.
3. Using `awk`, compute the average of the 5th column of a CSV file.
4. Write a pipeline that lists the 5 file extensions that appear most frequently in a directory tree.

---

## 16. Quiz Questions

1. **What's the difference between `2>&1 | cmd` and `| cmd 2>&1`?**
   <details><summary>Answer</summary>Order matters: `cmd1 2>&1 | cmd2` redirects stderr to wherever stdout currently points (the pipe) — both streams go to cmd2. `cmd1 | cmd2 2>&1` redirects cmd2's stderr (not cmd1's) to cmd2's stdout (terminal) — cmd1's stderr still goes to the terminal directly, separate from the pipe.</details>

2. **Why does `uniq` require sorted input?**
   <details><summary>Answer</summary>`uniq` only collapses *adjacent* duplicate lines; it has no memory of lines seen earlier. Sorting brings duplicates together.</details>

3. **What does `find /tmp -mtime +7 -name "*.tmp" -delete` do?**
   <details><summary>Answer</summary>Deletes files in `/tmp` matching `*.tmp` that were last modified more than 7 days ago.</details>

4. **In `awk`, what do `NR` and `NF` represent?**
   <details><summary>Answer</summary>`NR` = current record (line) number; `NF` = number of fields in the current record.</details>

5. **Why is `find ... -exec cmd {} +` generally better than `find ... -exec cmd {} \;`?**
   <details><summary>Answer</summary>`{} +` batches multiple matched files into fewer invocations of `cmd` (like `xargs`), which is much faster than spawning a new process per file with `{} \;`.</details>

---

## 17. Interview Questions

1. **Q: How would you find the top 5 IP addresses generating the most traffic from an Nginx access log?**
   **A:** `awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5` — extract the IP (first field), sort so duplicates are adjacent, count with `uniq -c`, sort numerically descending, take the top 5.

2. **Q: You need to replace a database connection string in 50 config files across a deployment. How do you do it safely?**
   **A:** Use `find` + `sed -i` with a backup: `find /etc/myapp -name "*.conf" -exec sed -i.bak 's/old-db-host/new-db-host/g' {} +`. Test the `sed` pattern on one file without `-i` first. After verifying, you can remove the `.bak` files with `find ... -name "*.bak" -delete`.

3. **Q: Explain how Linux pipes enable processing files larger than available RAM.**
   **A:** Pipes are kernel-managed buffers (a few KB to 64KB) connecting one process's stdout to another's stdin. Data flows through in small chunks as it's produced and consumed — processes run concurrently (a "pipeline"), so tools like `grep`, `awk`, `sed` operate in a streaming fashion line-by-line rather than loading the whole file into memory.

4. **Q: What's the difference between `grep -E`, `egrep`, and basic `grep`?**
   **A:** Basic `grep` uses Basic Regular Expressions (BRE) where `+`, `?`, `|`, `(`, `)`, `{`, `}` are literal unless escaped with `\`. `grep -E` (equivalent to the deprecated `egrep`) uses Extended Regular Expressions (ERE) where these are special by default — closer to the regex syntax used in JavaScript/PCRE.

5. **Q: A teammate wrote `find / -name "*.log" -exec rm {} \;` and ran it as root by accident on the wrong directory. What went wrong, and how should this be done safely?**
   **A:** Running `find` from `/` with `-exec rm` as root with no path restriction or confirmation can delete logs (or worse, if the pattern was broader) across the entire filesystem, including system logs needed for auditing/recovery. Safe practice: always specify a narrow starting path, run with `-print` first to review matches, consider `-maxdepth`, and for destructive operations consider moving to a quarantine directory (`-exec mv {} /tmp/quarantine/ \;`) instead of immediate deletion, reviewable before permanent removal.

---

## 18. Advanced Topics

- **`jq`**: Not in core coreutils but essential for DevOps — a `sed`/`awk` equivalent for JSON, critical when piping `kubectl get pods -o json` or API responses.
- **Process substitution**: `diff <(curl -s url1) <(curl -s url2)` — treats command output as a temporary file.
- **`awk` as a programming language**: supports functions, arrays (associative), and control flow — entire reports can be generated in pure `awk`.
- **`sed` advanced scripting**: multi-line pattern space (`N`, `D`, `P`), hold space (`h`, `H`, `g`, `G`, `x`) for complex transformations.
- **Performance**: `grep`/`awk`/`sed` are implemented in C and highly optimized — for large-scale log processing, they often outperform writing a Node.js script for the same task.

---

## 19. Summary

- Linux text tools follow the **Unix pipeline philosophy** — small tools, combined via `|`, operating on text streams (`stdin`/`stdout`/`stderr`).
- `find` locates files by name/type/time/size and can act on them (`-exec`, `-delete`).
- `grep` filters lines by pattern; `awk` processes structured/field-based text; `sed` performs stream editing (especially find/replace).
- `sort | uniq -c | sort -rn` is the canonical "frequency count" pattern — memorize it.
- These tools are how you'll do log analysis, incident triage, and config templating in real production environments — often faster than writing and deploying a script.

**Connects To:**
- **Docker** → `docker logs <container> | grep ERROR`, `docker exec` into containers to run these same tools.
- **Kubernetes** → `kubectl logs <pod> | grep ...`, `kubectl get pods -o json | jq ...`.
- **CI/CD** → `sed -i` for templating manifests/configs with build-time values (Module 19).
- **Production Ops** → This is the toolkit for 90% of "something's wrong, SSH in and figure out why" scenarios (Module 20).

**Previous module:** [Module 02 — Filesystem & Internals](../module-02-filesystem/README.md) | **Next module:** [Module 04 — Permissions](../module-04-permissions/README.md)
