# Interview Questions: Core Linux Fundamentals

---

**1. Explain what happens, at a high level, from powering on a Linux machine to a login prompt appearing.**

> BIOS/UEFI performs hardware initialization (POST), then loads the bootloader (GRUB) from disk. GRUB loads the Linux kernel and an initial RAM disk (initramfs) into memory and hands off control. The kernel initializes hardware drivers, mounts the real root filesystem, and starts the first userspace process — PID 1, which on modern systems is `systemd`. systemd reads its targets/units and starts services in dependency order (networking, logging, getty for login prompts, etc.) until reaching the default target (e.g., `multi-user.target` or `graphical.target`), at which point a login prompt is presented. (Module 02, Module 10)

---

**2. What is the difference between a process and a thread? How does Linux represent threads internally?**

> A process is an independent execution context with its own memory address space, file descriptors, and resources. A thread is a unit of execution WITHIN a process that shares the process's memory address space and file descriptors with other threads in the same process, but has its own stack and register state. Internally, Linux represents both processes and threads as `task_struct` entries — threads are essentially processes that share certain resources (memory, file descriptors) with their parent, created via `clone()` with sharing flags (`CLONE_VM`, `CLONE_FILES`, etc.) rather than `fork()`'s full copy. This is why Linux is sometimes described as having "lightweight processes" rather than threads as a fundamentally different kernel construct. (Module 06)

---

**3. Explain the difference between hard links and symbolic links, including what happens when the original file is deleted.**

> A hard link is a second directory entry pointing to the SAME inode (same data on disk) — both names are equally "real," and the data persists as long as ANY hard link to it exists (the inode's link count must reach zero AND no process has it open before space is reclaimed). A symbolic (soft) link is a separate file containing a PATH to another file — if the original file is deleted, the symlink becomes "dangling" (broken), pointing to a path that no longer exists. Hard links cannot span filesystems/partitions (since inode numbers are only unique within a filesystem) and cannot link to directories; symlinks can do both. (Module 02, Module 03)

---

**4. What's the difference between `chmod 755` and `chmod 644`? When would you use each?**

> Both are octal permission notations: each digit represents owner/group/other permissions as the sum of read(4)+write(2)+execute(1). `755` = `rwxr-xr-x` — owner can read/write/execute, group and others can read/execute. This is typical for EXECUTABLE files and DIRECTORIES (execute permission on a directory means "can enter/traverse it"). `644` = `rw-r--r--` — owner can read/write, group and others can only read. This is typical for regular DATA files (config files, documents) that shouldn't be executed. Using `755` on a non-executable file or `644` on a script you intend to run directly are common mistakes (Module 04). For a script, `chmod +x script.sh` (resulting in something like `744` or `755`) is needed to run it as `./script.sh`.

---

**5. Explain virtual memory and why a process can "see" more memory than the machine physically has.**

> Each process has its own VIRTUAL address space — a range of addresses the process uses, which the kernel's memory management unit (MMU) translates to PHYSICAL RAM addresses (or to disk, via swap) using page tables. This indirection allows: (1) processes to be ISOLATED from each other (one process can't directly read another's memory by address), (2) the total virtual address space across all processes to EXCEED physical RAM, because not all virtual pages need to be resident in physical memory simultaneously — unused pages can be swapped to disk or simply not yet allocated (e.g., `malloc()` often reserves virtual address space without immediately backing it with physical pages — "lazy allocation"). When a process accesses a virtual address not currently mapped to physical memory, a "page fault" occurs, and the kernel either maps a new physical page (for legitimate new memory) or loads the page from swap. (Module 02)

---

**6. What is the difference between `SIGTERM` and `SIGKILL`? Why does this matter for application design?**

> `SIGTERM` (signal 15) is a REQUEST for a process to terminate gracefully — the process can catch this signal and run cleanup code (closing database connections, finishing in-flight requests, flushing buffers) before exiting. `SIGKILL` (signal 9) CANNOT be caught, blocked, or ignored — the kernel terminates the process immediately, with NO opportunity for cleanup. This matters for application design (Module 06, Module 15) because: deployment tools, container orchestrators (Docker, Kubernetes), and process managers (PM2, systemd) send `SIGTERM` first and wait a grace period before escalating to `SIGKILL` — applications that DON'T handle `SIGTERM` (e.g., a Node.js app without a `process.on('SIGTERM', ...)` handler) get forcibly killed on every restart/deploy, potentially dropping in-flight requests, leaving database connections in a bad state, or corrupting data being written.

---

**7. Explain the difference between `>`, `>>`, and `2>&1` in shell redirection.**

> `>` redirects STDOUT to a file, OVERWRITING its contents. `>>` redirects STDOUT to a file, APPENDING to existing contents. `2>&1` redirects file descriptor 2 (STDERR) to wherever file descriptor 1 (STDOUT) currently points — commonly used as `command > file.log 2>&1` to capture BOTH stdout and stderr into the same file. The ORDER matters: `command > file.log 2>&1` works (stdout goes to file.log, then stderr is redirected to "wherever stdout now points," i.e., file.log), but `command 2>&1 > file.log` does NOT capture stderr in the file (stderr is redirected to wherever stdout points AT THAT MOMENT — the terminal — and THEN stdout is redirected to the file). (Module 03, Module 09)

---

**8. What does `/etc/passwd` contain, and where are actual password hashes stored? Why this separation?**

> `/etc/passwd` contains user account information: username, UID, GID, home directory, default shell, and a GECOS field (full name/comments) — it does NOT contain password hashes (historically it did, with an `x` placeholder now indicating "see /etc/shadow"). `/etc/shadow` contains the actual password hashes, plus password aging information (last change date, expiration). The separation exists because `/etc/passwd` must be WORLD-READABLE (many programs need to look up usernames/UIDs for file ownership display, etc.), while `/etc/shadow` is readable only by root — keeping password hashes away from world-readable files prevents offline brute-force attacks against the hashes by any local user. (Module 05)

---

**9. What is a zombie process, and how is it different from an orphan process?**

> A ZOMBIE process is one that has FINISHED EXECUTION but still has an entry in the process table because its PARENT hasn't yet called `wait()` to read its exit status — the zombie consumes a process table slot (PID) but no other resources. An ORPHAN process is one whose PARENT has terminated WHILE the child is still running — orphans are automatically "re-parented" to PID 1 (init/systemd), which periodically calls `wait()` on its children, so orphans don't become permanent zombies. Zombies become a PROBLEM when a parent process systematically fails to `wait()` for terminated children — over time, this can exhaust the process table (PID limit). This is directly relevant to Docker (Module 16): a container's PID 1 is often the application process itself, which typically does NOT reap zombie children — using `--init` (tini) provides a minimal init process that properly reaps zombies.

---

**10. Explain the purpose of `/proc` and give two practical examples of information you can find there.**

> `/proc` is a VIRTUAL filesystem (not backed by disk) that exposes kernel and process information as files and directories — reading these "files" triggers the kernel to generate the data on demand. Examples: `/proc/[PID]/status` shows a process's memory usage, state, and parent PID; `/proc/[PID]/environ` shows a process's environment variables (null-byte separated); `/proc/meminfo` shows system-wide memory statistics; `/proc/[PID]/ns/` contains links representing which NAMESPACES a process belongs to (directly relevant to Module 16 — `ls -la /proc/[PID]/ns/` is how you inspect a container's namespace memberships); `/proc/cpuinfo` shows CPU details; `/proc/[PID]/fd/` lists a process's open file descriptors, useful for debugging "too many open files" errors. (Module 02, Module 06, Module 16)
