# Cheatsheet: Bash Scripting

## Script Basics (Module 09)

```bash
#!/bin/bash
set -euo pipefail
# -e: exit on any error
# -u: error on undefined variables
# -o pipefail: pipeline fails if ANY command in it fails

chmod +x script.sh
./script.sh
```

## Variables

```bash
NAME="value"            # no spaces around =
echo "$NAME"               # use quotes to prevent word splitting
echo "${NAME}_suffix"        # braces for clarity when concatenating

# Command substitution
RESULT=$(command)
RESULT=`command`           # older syntax, avoid

# Arithmetic
COUNT=$((1 + 2))
((COUNT++))

# Default values
echo "${VAR:-default}"     # use "default" if VAR is unset/empty
echo "${VAR:=default}"       # same, but ALSO assigns VAR=default
```

## Conditionals

```bash
if [ "$VAR" == "value" ]; then
  echo "match"
elif [ -z "$VAR" ]; then
  echo "empty"
else
  echo "no match"
fi

# [[ ]] is preferred (bash-specific, more features, safer)
if [[ "$VAR" == "value" && -f "/path/file" ]]; then
  echo "both true"
fi

# Common test operators
[ -f file ]      # file exists and is a regular file
[ -d dir ]         # directory exists
[ -e path ]          # path exists (any type)
[ -r file ]            # readable
[ -w file ]              # writable
[ -x file ]                # executable
[ -z "$VAR" ]                 # string is empty
[ -n "$VAR" ]                   # string is non-empty
[ "$A" -eq "$B" ]                 # numeric equal
[ "$A" -lt "$B" ]                   # numeric less than
```

## Loops

```bash
for i in 1 2 3; do
  echo "$i"
done

for file in /var/log/*.log; do
  echo "$file"
done

for i in {1..10}; do
  echo "$i"
done

while [ "$COUNT" -lt 10 ]; do
  COUNT=$((COUNT + 1))
done

# Read a file line by line
while IFS= read -r line; do
  echo "$line"
done < file.txt
```

## Functions

```bash
my_function() {
  local var="local-only"   # local scopes the variable to the function
  echo "Argument 1: $1"
  return 0
}

my_function "arg1"
echo "Exit code: $?"
```

## String Manipulation

```bash
STR="Hello World"
echo "${#STR}"              # length: 11
echo "${STR^^}"                # uppercase: HELLO WORLD
echo "${STR,,}"                  # lowercase: hello world
echo "${STR/World/Bash}"            # replace first match: Hello Bash
echo "${STR//o/0}"                    # replace all: Hell0 W0rld
echo "${STR:0:5}"                       # substring: Hello
echo "${STR#Hello }"                      # remove prefix: World
```

## Arrays

```bash
ARR=("one" "two" "three")
echo "${ARR[0]}"           # one
echo "${ARR[@]}"             # all elements
echo "${#ARR[@]}"               # length: 3

for item in "${ARR[@]}"; do
  echo "$item"
done
```

## Error Handling & Logging

```bash
log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

command || { log "Command failed"; exit 1; }

trap 'log "Error on line $LINENO"' ERR
trap 'cleanup' EXIT   # run cleanup function on script exit (any reason)
```

## Common Patterns (Module 09, 19, 20)

```bash
# Check if running as root
if [ "$EUID" -ne 0 ]; then
  echo "Please run as root"
  exit 1
fi

# Check if a command exists
if ! command -v docker &> /dev/null; then
  echo "docker is required"
  exit 1
fi

# Parse simple flags
while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) ENV="$2"; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

# Retry with backoff
for i in {1..5}; do
  curl -sf http://localhost/health && break
  echo "Attempt $i failed, retrying..."
  sleep $((i * 2))
done
```
