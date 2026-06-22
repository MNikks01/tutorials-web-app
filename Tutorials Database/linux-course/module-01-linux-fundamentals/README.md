# Module 01: Linux Fundamentals & Architecture

> **Module focus:** What Linux actually *is*, how it's structured internally, why the DevOps/Cloud world runs almost entirely on it, and the foundational navigation commands you'll use every single day.

---

## 1. Introduction

Linux is a **free, open-source, Unix-like operating system kernel** first released by Linus Torvalds in 1991. Today, "Linux" usually refers to a full operating system (kernel + GNU userland tools + package manager + init system) packaged as a **distribution** (distro) — Ubuntu, Debian, CentOS/RHEL, Amazon Linux, Alpine, etc.

As a MERN developer, you've already been *using* Linux without realizing it:

- Every Docker container you've run (`node:18-alpine`, `mongo`, etc.) is a Linux userland running on the **host's Linux kernel**.
- GitHub Actions runners, Vercel's build containers, AWS Lambda, Heroku dynos — all Linux.
- `npm`, `node`, `git` were all originally built for, and run natively on, Linux/Unix systems.

This module builds the mental model for everything else in this course: the layered architecture of Linux, how distros differ, how the shell works, and the basic commands for moving around a filesystem.

---

## 2. Why This Topic Matters

As a DevOps/Cloud Engineer, you will:

- **SSH into Linux servers** to deploy, debug, and configure applications — there is no GUI.
- **Write Dockerfiles** that start `FROM ubuntu:22.04` or `FROM node:20-alpine` — both are Linux distributions, and the choice affects size, security, and available tools.
- **Read Kubernetes node and pod internals** — every pod is a set of Linux processes with their own namespaces.
- **Debug "why does it work on my machine but not in prod"** — often the answer is a difference between your OS (macOS/Windows) and the Linux environment in production.
- **Pass interviews** — "Explain the Linux boot process" or "What's the difference between a kernel and a shell?" are extremely common questions.

If you don't understand the architecture, every other module (permissions, processes, networking, Docker, Kubernetes) will feel like memorizing commands instead of understanding a system.

---

## 3. Theory

### 3.1 What is an Operating System?

An OS is software that sits between hardware and applications, providing:

- **Process management** — running and scheduling programs
- **Memory management** — allocating RAM to processes safely
- **File systems** — organizing data on disk
- **Device drivers** — talking to hardware (disk, network card, GPU)
- **Networking** — TCP/IP stack
- **Security** — users, permissions, isolation

### 3.2 Unix Philosophy

Linux inherits the **Unix philosophy**, which directly explains why CLI tools behave the way they do:

1. **Everything is a file** — devices, processes (`/proc`), sockets, pipes are all represented as files.
2. **Small, single-purpose programs** — `grep` only searches text; `sort` only sorts. You combine them with pipes.
3. **Programs should work together** — text streams are the universal interface (`stdin`, `stdout`, `stderr`).
4. **Avoid captive user interfaces** — automatable, scriptable tools (critical for CI/CD).

This is why Docker, Kubernetes, and CI/CD pipelines are built around small composable Linux tools chained together with shell scripts.

### 3.3 Linux Distributions (Distros)

A distro = Linux kernel + core utilities + package manager + default configuration. The ones you'll meet in DevOps:

| Distro | Package Manager | Common Use |
|---|---|---|
| **Ubuntu** | `apt`/`dpkg` | Most common dev/server distro, EC2 default option |
| **Debian** | `apt`/`dpkg` | Stable base for many Docker images |
| **Amazon Linux 2/2023** | `yum`/`dnf` | AWS EC2 default, optimized for AWS |
| **CentOS Stream / RHEL / Rocky/Alma** | `yum`/`dnf` | Enterprise servers |
| **Alpine Linux** | `apk` | Tiny Docker images (`node:20-alpine`) — ~5MB base |
| **Amazon Linux (containers), Distroless** | minimal/none | Hyper-minimal container images |

**Why this matters:** When you write `FROM ubuntu:22.04` vs `FROM alpine:3.19` in a Dockerfile, you're choosing a different package manager, different default shell (`bash` vs `ash`/`sh`), different libc (`glibc` vs `musl`), and a wildly different image size (78MB vs 7MB).

---

## 4. Internal Working

### 4.1 The Layered Architecture

```mermaid
flowchart TB
    subgraph Hardware["Hardware Layer"]
        CPU[CPU]
        RAM[Memory]
        DISK[Disk]
        NIC[Network Card]
    end

    subgraph Kernel["Linux Kernel (Ring 0 - Privileged)"]
        PM[Process Scheduler]
        MM[Memory Manager]
        VFS[Virtual File System]
        NET[Network Stack]
        DRV[Device Drivers]
    end

    subgraph SyscallLayer["System Call Interface"]
        SYS[syscalls: open, read, write, fork, execve, socket...]
    end

    subgraph UserSpace["User Space (Ring 3 - Unprivileged)"]
        LIBC[glibc / musl - C Standard Library]
        SHELL[Shell: bash/zsh/sh]
        UTILS[Coreutils: ls, cp, grep, ps...]
        APPS[Your Apps: Node.js, Docker, Nginx]
    end

    Hardware <--> Kernel
    Kernel <--> SyscallLayer
    SyscallLayer <--> LIBC
    LIBC <--> SHELL
    LIBC <--> UTILS
    LIBC <--> APPS
```

### 4.2 Kernel Space vs User Space

This is **the** foundational concept:

- **Kernel space (Ring 0)**: The kernel runs here with full hardware access. It manages memory, schedules CPU time, talks to devices. Bugs here can crash the whole machine.
- **User space (Ring 3)**: Everything else — your shell, `node`, `npm`, Docker daemon (mostly), your applications. These processes **cannot directly touch hardware** — they must ask the kernel via **system calls**.

When your Node.js app does `fs.readFile('data.json')`:

```
Node.js (user space)
  → libuv (Node's async I/O library)
    → glibc wrapper
      → open() syscall  ──────► KERNEL SPACE
      → read() syscall          (VFS → filesystem driver → disk driver)
      → close() syscall
    ← data returned to user space
  ← Promise resolves in your app
```

This is why containers can be "lightweight VMs": **all containers on a host share the same kernel** — they don't boot their own kernel, they just get isolated *views* of user space (via namespaces) and resource limits (via cgroups). We'll cover this fully in Module 16.

### 4.3 What Happens When You Type a Command

```mermaid
sequenceDiagram
    participant You
    participant Terminal
    participant Shell as Shell (bash)
    participant Kernel
    participant Process as New Process (e.g. ls)

    You->>Terminal: types "ls -la" + Enter
    Terminal->>Shell: sends input
    Shell->>Shell: parses command, expands variables/globs
    Shell->>Kernel: fork() syscall - creates child process
    Kernel-->>Shell: returns child PID
    Shell->>Kernel: execve() - replaces child image with /bin/ls
    Kernel->>Process: loads ls binary, starts execution
    Process->>Kernel: read() syscalls to list directory (via VFS)
    Kernel-->>Process: directory entries
    Process->>Terminal: writes output to stdout
    Process->>Kernel: exit() syscall
    Kernel-->>Shell: child exited, returns exit code
    Shell->>Terminal: shows new prompt
```

---

## 5. Visual Diagrams

### 5.1 Linux vs Container vs VM

```mermaid
flowchart LR
    subgraph VM["Virtual Machine Model"]
        direction TB
        H1[Host OS]
        HV[Hypervisor]
        G1[Guest OS 1<br/>Full Kernel]
        G2[Guest OS 2<br/>Full Kernel]
        A1[App A]
        A2[App B]
        H1 --> HV --> G1 --> A1
        HV --> G2 --> A2
    end

    subgraph CT["Container Model"]
        direction TB
        H2[Host OS + Shared Kernel]
        D[Container Runtime]
        C1[Container 1<br/>namespace+cgroup]
        C2[Container 2<br/>namespace+cgroup]
        B1[App A]
        B2[App B]
        H2 --> D --> C1 --> B1
        D --> C2 --> B2
    end
```

### 5.2 The Boot-to-Shell Flow (preview of Module 10)

```mermaid
flowchart LR
    A[Power On] --> B[BIOS/UEFI]
    B --> C[Bootloader - GRUB]
    C --> D[Kernel loads into memory]
    D --> E[Kernel mounts root filesystem]
    E --> F[init process starts - PID 1<br/>systemd]
    F --> G[systemd starts targets/services]
    G --> H[Login prompt / SSH daemon ready]
```

---

## 6. Detailed Explanations

### 6.1 The Shell

The **shell** is a program that reads commands you type and asks the kernel to execute them. Common shells:

- **bash** (Bourne Again Shell) — default on most Linux distros, what you'll use 90% of the time
- **sh** (POSIX shell) — minimal, used in Alpine containers (`#!/bin/sh`)
- **zsh** — default on macOS since Catalina, popular for interactive use
- **dash** — `/bin/sh` on Ubuntu/Debian, faster but fewer features than bash

**Why this matters for Docker:** Alpine-based images often don't have `bash` installed — only `sh`. If your shell script uses bash-only features (arrays, `[[ ]]`, `source`) and you run it in an Alpine container with `sh script.sh`, it will fail. Always check `#!/bin/bash` vs `#!/bin/sh` shebangs.

### 6.2 The Filesystem as "Everything is a File"

```bash
/proc/1/status        # information about process with PID 1 - it's a "file"
/dev/sda               # your disk - it's a "file"
/dev/null              # a black hole - it's a "file"
/dev/tcp/host/port     # bash can even open TCP connections as "files"
```

This abstraction is why tools like `cat`, `echo`, and redirection (`>`, `<`) work uniformly across wildly different resources.

### 6.3 The Terminal vs Shell vs Console vs TTY

- **Terminal/Terminal Emulator**: The application window (e.g., iTerm2, GNOME Terminal, or your SSH client) that displays text and sends keystrokes.
- **TTY**: A kernel abstraction representing a terminal device (`/dev/tty1`, `/dev/pts/0`).
- **Shell**: The program (bash) running inside the terminal that interprets your commands.
- **Console**: Historically the physical hardware terminal attached to a server.

When you `ssh user@server`, you get a **pseudo-terminal (pty)** with a shell running on the remote machine.

---

## 7. Command Syntax

This module covers the foundational navigation and file-creation commands. (Note: `cp`, `mv`, `rm` are covered in depth here AND revisited in Module 03 with advanced flags.)

### `pwd` — Print Working Directory
```bash
pwd [OPTION]
```

### `ls` — List Directory Contents
```bash
ls [OPTION]... [FILE]...
```

### `cd` — Change Directory
```bash
cd [DIRECTORY]
```

### `mkdir` — Make Directory
```bash
mkdir [OPTION]... DIRECTORY...
```

### `touch` — Create Empty File / Update Timestamp
```bash
touch [OPTION]... FILE...
```

### `rm` — Remove Files/Directories
```bash
rm [OPTION]... FILE...
```

### `cp` — Copy Files/Directories
```bash
cp [OPTION]... SOURCE DEST
cp [OPTION]... SOURCE... DIRECTORY
```

### `mv` — Move/Rename Files/Directories
```bash
mv [OPTION]... SOURCE DEST
```

---

## 8. Command Breakdown

### `pwd`

| What it does | Prints the absolute path of the current working directory |
|---|---|
| **Syntax** | `pwd [-L \| -P]` |
| **Options** | `-L` (logical, default — shows symlink path); `-P` (physical — resolves symlinks to real path) |
| **Examples** | `pwd` → `/home/ubuntu/app`; `pwd -P` resolves any symlinked directories in the path |
| **Production use case** | Used inside deployment scripts to confirm the script is running from the expected directory before running destructive commands like `rm -rf ./*` |
| **Troubleshooting** | If `pwd` shows a path that "doesn't exist" after a directory was deleted/moved underneath you, `cd .` or start a new shell |

### `ls`

| What it does | Lists files and directories |
|---|---|
| **Syntax** | `ls [OPTIONS] [PATH]` |
| **Options** | `-l` long format (permissions, owner, size, date); `-a` show hidden files (dotfiles); `-h` human-readable sizes (with `-l`); `-t` sort by modification time; `-r` reverse order; `-S` sort by size; `-R` recursive; `-d` show directory itself, not contents; `--color=auto` |
| **Examples** | `ls -la` — full detail including hidden files; `ls -lhS /var/log` — largest log files first; `ls -lt | head -5` — 5 most recently modified files |
| **Production use case** | `ls -lhS /var/log/*.log` to quickly find which log file is filling up the disk; `ls -la /etc/nginx/sites-enabled/` to check active site configs |
| **Troubleshooting** | If `ls` shows `???` for permissions/owner, the filesystem (often a network mount like NFS) is unreachable; if colors don't show in scripts, that's expected — `--color=auto` disables in non-TTY (pipes) |

### `cd`

| What it does | Changes the shell's current working directory |
|---|---|
| **Syntax** | `cd [DIRECTORY]` |
| **Options/Special args** | `cd` (no args) → home directory; `cd -` → previous directory; `cd ..` → parent; `cd ~user` → another user's home (if permitted) |
| **Examples** | `cd /var/www/myapp`; `cd ..` ; `cd -` (toggle back) |
| **Production use case** | In deploy scripts, always `cd /opt/myapp || exit 1` — fail fast if the target directory doesn't exist rather than running subsequent commands in the wrong place |
| **Troubleshooting** | "Permission denied" — you lack execute (traverse) permission on a directory in the path; "No such file or directory" — typo or the path doesn't exist |

### `mkdir`

| What it does | Creates new directories |
|---|---|
| **Syntax** | `mkdir [OPTIONS] DIRECTORY...` |
| **Options** | `-p` create parent directories as needed (no error if exists); `-m MODE` set permissions at creation (e.g., `-m 750`); `-v` verbose |
| **Examples** | `mkdir -p /opt/myapp/releases/20260611`; `mkdir -m 700 ~/.ssh` |
| **Production use case** | Deployment scripts use `mkdir -p` to create release directories (`/opt/app/releases/<timestamp>`) without erroring if the parent already exists |
| **Troubleshooting** | "Permission denied" — need `sudo` or correct ownership of parent dir; "File exists" without `-p` if directory already exists |

### `touch`

| What it does | Creates an empty file if it doesn't exist, or updates its access/modification timestamps if it does |
|---|---|
| **Syntax** | `touch [OPTIONS] FILE...` |
| **Options** | `-a` change access time only; `-m` change modification time only; `-c` don't create file if it doesn't exist; `-t STAMP` set specific timestamp |
| **Examples** | `touch app.log`; `touch -c /tmp/heartbeat` (used by health-check scripts) |
| **Production use case** | Health check / "dead man's switch" scripts `touch` a file periodically; monitoring checks the file's mtime — if it's too old, the process is considered hung. Also used to trigger file-watchers (`nodemon`, webpack) during development |
| **Troubleshooting** | "Permission denied" if the directory isn't writable; touching a file inside a Docker bind-mount can create it with root ownership if container runs as root |

### `rm`

| What it does | Deletes files and (with `-r`) directories |
|---|---|
| **Syntax** | `rm [OPTIONS] FILE...` |
| **Options** | `-r`/`-R` recursive (needed for directories); `-f` force, ignore nonexistent files, no prompts; `-i` prompt before every removal; `-v` verbose; `--no-preserve-root` (DANGEROUS — allows `rm -rf /`) |
| **Examples** | `rm old-build.zip`; `rm -rf ./dist`; `rm -i *.log` (asks before each) |
| **Production use case** | Cleaning up old release directories in deploy scripts: `rm -rf /opt/app/releases/$(ls -t releases | tail -n +6)` keeps only the 5 most recent releases |
| **Troubleshooting** | **There is no undo / no recycle bin.** `rm -rf /` (without `--no-preserve-root`, modern systems block this) or `rm -rf ./*` from the wrong directory is one of the most common production disasters. Always double-check `pwd` before `rm -rf` |

### `cp`

| What it does | Copies files or directories |
|---|---|
| **Syntax** | `cp [OPTIONS] SOURCE DEST` or `cp [OPTIONS] SOURCE... DIR` |
| **Options** | `-r`/`-R` recursive (for directories); `-p` preserve mode/ownership/timestamps; `-v` verbose; `-i` prompt before overwrite; `-u` only copy if source is newer; `-a` archive mode (= `-dR --preserve=all`, ideal for backups) |
| **Examples** | `cp -r dist/ /var/www/myapp/`; `cp -a /etc/nginx /etc/nginx.bak` |
| **Production use case** | `cp -a` for full config backups before editing (`cp -a /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak.$(date +%F)`) |
| **Troubleshooting** | Copying a directory without `-r` gives "omitting directory"; copying large files across filesystems can be slow — consider `rsync` (Module 12) for resumable transfers |

### `mv`

| What it does | Moves or renames files/directories |
|---|---|
| **Syntax** | `mv [OPTIONS] SOURCE DEST` |
| **Options** | `-i` prompt before overwrite; `-n` never overwrite; `-v` verbose; `-u` move only if source is newer |
| **Examples** | `mv app.js server.js` (rename); `mv build/ /var/www/myapp/` (move) |
| **Production use case** | **Atomic deploys**: build to a temp directory, then `mv tmp_build current` — `mv` within the same filesystem is atomic, so there's no moment where the directory is half-written. This is the basis of zero-downtime symlink-swap deploys (see Project 5) |
| **Troubleshooting** | `mv` across different filesystems/devices is NOT atomic (it copies + deletes) — can fail partway through, leaving both partial source and dest |

---

## 9. Real-World Examples

```bash
# Navigate to a typical Node.js app deployment directory
cd /var/www/myapp
pwd
# /var/www/myapp

# Inspect what's there
ls -la
# drwxr-xr-x  5 deploy deploy 4096 Jun 10 09:00 .
# drwxr-xr-x  3 root   root   4096 Jun  1 12:00 ..
# -rw-r--r--  1 deploy deploy  312 Jun 10 09:00 .env
# drwxr-xr-x  2 deploy deploy 4096 Jun 10 09:00 dist
# -rw-r--r--  1 deploy deploy  890 Jun 10 09:00 package.json
# drwxr-xr-x 80 deploy deploy 4096 Jun 10 09:00 node_modules

# Create a directory structure for a new release (zero-downtime deploy pattern)
mkdir -p releases/$(date +%Y%m%d%H%M%S)

# Copy the new build into it
cp -r ~/build-output/* releases/20260611120000/

# Atomically swap the "current" symlink (covered fully in Project 5)
ln -sfn releases/20260611120000 current

# Clean up old releases, keeping only the last 5
ls -1dt releases/*/ | tail -n +6 | xargs rm -rf
```

---

## 10. Production Use Cases

1. **Build artifact management**: CI/CD pipelines `mkdir -p` versioned release directories, `cp` build artifacts in, then atomically swap symlinks.
2. **Container image layers**: Every `RUN`, `COPY`, `ADD` in a Dockerfile is essentially these same filesystem operations, each creating a new image layer.
3. **Configuration backups**: Before editing `/etc/nginx/nginx.conf` or `/etc/systemd/system/myapp.service`, always `cp` a `.bak` copy — a 2-second habit that saves hours during incidents.
4. **Log rotation prep**: `mv app.log app.log.1` is literally what `logrotate` does under the hood (Module 11).
5. **EC2 AMI customization**: Engineers `ssh` into an instance, `mkdir`/`cp` application files, configure, then create an AMI snapshot for auto-scaling groups.

---

## 11. Common Mistakes

1. **Running `rm -rf` from the wrong directory.** Always `pwd` first, and consider `rm -rfi` for risky operations or use `trash-cli` in dev.
2. **Forgetting `-r` for directories** with `cp`/`rm`, leading to confusing "omitting directory" / "Is a directory" errors.
3. **Confusing relative vs absolute paths** in scripts — a script that works when run from `~/app` fails when run from `/` via cron because relative paths resolve differently. **Always use absolute paths or `cd` explicitly in scripts.**
4. **Assuming `bash` features work in `sh`.** Alpine containers use `/bin/sh` (often `busybox` or `dash`), which doesn't support bash arrays, `[[ ]]`, or `source`.
5. **Not checking disk space before copying large files** (`df -h` first — Module 14) — a failed `cp` mid-way leaves a corrupt partial file.
6. **Using `mv` across filesystems and assuming atomicity** — e.g., moving from `/tmp` (tmpfs) to `/var/www` (disk) is a copy+delete, not instant.

---

## 12. Best Practices

- Use **absolute paths** in any script that might run via cron, systemd, or CI/CD.
- Prefer `mkdir -p` over `mkdir` in automation — idempotency matters.
- Use `cp -a` for backups to preserve permissions/ownership/timestamps.
- Use `mv` (not `cp` + `rm`) for atomic same-filesystem operations like deploy symlink swaps.
- Always verify with `pwd` and `ls` before destructive operations in production shells.
- Alias dangerous commands in your personal `.bashrc` for safety during manual work: `alias rm='rm -i'` (but **never** rely on this in scripts — aliases don't apply in non-interactive shells).

---

## 13. Security Considerations

- **File creation defaults to your `umask`** (Module 04) — files created with `touch`/`cp` inherit permissions based on umask, which can accidentally make config files world-readable (leaking secrets in `.env` files).
- **`cp -a` preserves ownership** — copying root-owned files into a directory you don't control as root can create privilege issues.
- **Never `cd` into and operate on directories from untrusted sources** (e.g., extracted tarballs from the internet) without inspecting them — malicious symlinks can cause `rm -rf` or `cp -r` to escape the intended directory ("symlink attacks").
- **`.env` files**: created with `touch`, often default to `644` (world-readable) — should be `600` and owned by the app user only.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Filesystem Navigation Basics

**Objective:** Get comfortable with `pwd`, `ls`, `cd`, `mkdir`, `touch`.

**Steps:**
```bash
pwd
mkdir -p ~/labs/module01/{src,dist,logs}
cd ~/labs/module01
ls -la
touch src/app.js src/index.js logs/app.log
ls -la src/
cd dist
pwd
cd -
```

**Expected Output:** You should see `src`, `dist`, `logs` directories created; `src/` contains `app.js` and `index.js`; `cd -` returns you to `~/labs/module01`.

**Troubleshooting:** If `mkdir -p ~/labs/module01/{src,dist,logs}` doesn't create three folders, your shell may not support brace expansion (`sh` doesn't) — run `mkdir -p ~/labs/module01/src ~/labs/module01/dist ~/labs/module01/logs` instead.

---

### Lab 2 (Intermediate): Simulating a Versioned Deploy Directory

**Objective:** Practice `cp`, `mv`, and atomic symlink swaps — the foundation of zero-downtime deploys.

**Steps:**
```bash
mkdir -p ~/labs/module01/app/releases
cd ~/labs/module01/app

# Simulate "build 1"
mkdir -p releases/v1 && echo "console.log('v1')" > releases/v1/app.js
ln -sfn releases/v1 current
cat current/app.js

# Simulate "build 2" (new deploy)
mkdir -p releases/v2 && echo "console.log('v2')" > releases/v2/app.js
ln -sfn releases/v2 current   # atomic swap
cat current/app.js

# List release history
ls -la releases/
readlink -f current
```

**Expected Output:** `cat current/app.js` shows `v1` then `v2` after the swap; `readlink -f current` shows the absolute path to `releases/v2`.

**Troubleshooting:** If `ln: failed to create symbolic link`, ensure you're not inside the `releases` directory itself (relative path confusion); use `ln -sfn` (force, no-dereference) to safely overwrite an existing symlink.

---

### Lab 3 (Advanced): Build a Cleanup Script for Old Releases

**Objective:** Combine `ls`, `mv`, `rm`, and command substitution to manage release directories.

**Steps:**
```bash
cd ~/labs/module01/app
for i in v3 v4 v5 v6 v7; do
  mkdir -p releases/$i
  echo "build $i" > releases/$i/app.js
  sleep 1
done

ls -lt releases/

# Keep only the 5 most recent releases, delete the rest
ls -1dt releases/*/ | tail -n +6 | xargs -r rm -rf

ls releases/
```

**Expected Output:** Only the 5 newest `releases/vX` directories remain (the oldest, e.g. `v1`, `v2`, gets removed since 7 directories existed and we keep 5).

**Troubleshooting:** `xargs -r` prevents `rm -rf` from running with no arguments (which would happen if `tail -n +6` produces nothing) — **always use `-r`** to avoid accidental `rm -rf` with empty input on some xargs implementations. Test with `echo` instead of `rm -rf` first!

---

## 15. Mini Assignments

1. Write down the full path resolution: if `pwd` is `/var/www/myapp/dist` and you run `cd ../../logs`, what is the new working directory?
2. Create a directory tree representing a typical Node.js project (`src`, `test`, `dist`, `node_modules`, `.env`) using a single `mkdir -p` command with brace expansion.
3. Explain in your own words (3-4 sentences) why containers don't need their own kernel.
4. Write a one-line command that lists the 3 largest files in `/var/log` in human-readable format.

---

## 16. Quiz Questions

1. **What is the difference between kernel space and user space?**
   <details><summary>Answer</summary>Kernel space is where the OS kernel runs with full hardware privileges (Ring 0); user space is where applications run with restricted privileges (Ring 3) and must use system calls to request kernel services.</details>

2. **What does `cd -` do?**
   <details><summary>Answer</summary>Switches to the previous working directory (stored in the `OLDPWD` environment variable).</details>

3. **Why might `mv` fail or behave differently when moving files between `/tmp` and `/var`?**
   <details><summary>Answer</summary>If `/tmp` and `/var` are on different filesystems/mount points, `mv` cannot do an atomic rename — it falls back to copy+delete, which is slower and not atomic.</details>

4. **What flag makes `mkdir` create nested directories without error if they already exist?**
   <details><summary>Answer</summary>`-p`</details>

5. **Why is "everything is a file" significant for tools like Docker?**
   <details><summary>Answer</summary>It allows uniform interfaces — devices, process info (`/proc`), and even network sockets can be interacted with via standard file operations, which containers virtualize/namespace.</details>

---

## 17. Interview Questions

1. **Q: Explain the architecture of Linux from hardware to application.**
   **A:** Hardware → Kernel (process scheduler, memory manager, VFS, network stack, drivers) → System call interface → User space (libc, shell, utilities, applications). The kernel mediates all hardware access; user-space programs request services via syscalls like `open()`, `read()`, `fork()`, `execve()`.

2. **Q: What's the difference between a Linux distribution and the Linux kernel?**
   **A:** The kernel is the core OS component managing hardware, processes, and memory — there's only one Linux kernel (with versions). A distribution packages the kernel with userland tools (GNU coreutils), a package manager, init system, and default configuration — e.g., Ubuntu, Alpine, Amazon Linux are all different distributions of "Linux."

3. **Q: Why do Docker containers share the host's kernel, and what does that mean practically?**
   **A:** Containers aren't VMs — they're isolated user-space environments (via namespaces) with resource limits (via cgroups) running on the same kernel as the host. This means a container's binaries must be compatible with the host kernel's syscall interface (generally not an issue), but you **cannot run a Windows container on a Linux host** or run a different kernel version inside a container.

4. **Q: What happens, step by step, when you run `ls` in a terminal?**
   **A:** The shell parses the input, calls `fork()` to create a child process, the child calls `execve()` to load the `/bin/ls` binary, `ls` makes `read()`/`getdents()` syscalls via the VFS to read directory entries from the filesystem, writes results to `stdout`, then `exit()`s; the shell (parent) reaps the child via `wait()` and shows a new prompt.

5. **Q: Why is `/bin/sh` sometimes different behavior than `/bin/bash`, and why does this matter for Docker?**
   **A:** On Debian/Ubuntu, `/bin/sh` is symlinked to `dash`, a minimal POSIX shell, while `/bin/bash` is the full-featured Bash. Alpine images often only ship `/bin/sh` (busybox ash) with no bash at all. Scripts using bash-specific syntax (`[[ ]]`, arrays, `source`) will fail under `sh` — a very common Docker build error: `/bin/sh: [[: not found`.

---

## 18. Advanced Topics

- **System call tracing**: Use `strace -c ls` (if available) to see every syscall a command makes — invaluable for debugging "why is this binary failing in my minimal Docker image" (often missing shared libraries via `open()` failures).
- **The GNU/Linux naming debate**: Why "Linux" technically refers only to the kernel, and the broader OS is "GNU/Linux" — useful trivia, occasionally comes up in discussions about licensing (GPL vs other licenses) for open-source compliance at companies.
- **musl vs glibc**: Alpine uses `musl libc` instead of `glibc`. Some Node.js native modules (`node-gyp` compiled addons) behave differently or fail on Alpine because of this — a frequent source of "works on Debian, breaks on Alpine" Docker bugs.
- **Filesystem Hierarchy Standard (FHS)**: Preview for Module 02 — the standardized meaning of `/etc`, `/var`, `/usr`, `/opt`, etc.

---

## 19. Summary

- Linux is a kernel; a **distribution** bundles it with userland tools and a package manager.
- The kernel runs in **privileged kernel space**; applications run in **user space** and communicate via **system calls**.
- The Unix philosophy (small composable tools, text streams, "everything is a file") underlies how shell pipelines, Docker, and CI/CD all work.
- `pwd`, `ls`, `cd`, `mkdir`, `touch`, `rm`, `cp`, `mv` are the foundational commands for navigating and manipulating the filesystem — and they form the building blocks of deployment scripts.

**Connects To:**
- **Docker** → Containers share the host kernel; image choice (Ubuntu vs Alpine) affects shell, libc, and package manager (Module 16).
- **Kubernetes** → Pods are groups of namespaced Linux processes on a shared-kernel node (Module 17).
- **AWS** → EC2 instances run a chosen Linux distro AMI; the architecture concepts here apply directly to any cloud VM (Module 18).
- **CI/CD** → Build/deploy scripts are sequences of these exact filesystem commands (Module 19, Project 5).

**Next module:** [Module 02 — Filesystem & Internals](../module-02-filesystem/README.md)
