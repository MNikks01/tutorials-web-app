# Module 02: Filesystem & Internals

> **Module focus:** The Linux Filesystem Hierarchy Standard (FHS), how filesystems actually store data (inodes, blocks), mount points, and how this maps directly to Docker volumes, overlay filesystems, and Kubernetes persistent storage.

---

## 1. Introduction

Every file you create, every Docker volume you mount, every Kubernetes `PersistentVolume` ultimately resolves down to **inodes and data blocks on a Linux filesystem**. This module demystifies:

- The standard directory layout (`/etc`, `/var`, `/usr`, `/opt`, `/tmp`, etc.) and what belongs where
- What an **inode** actually is, and why "no space left on device" can happen even when `df` shows free space
- **Mount points** — how multiple physical/virtual filesystems combine into one tree
- The **virtual filesystem (VFS)** layer that makes `/proc`, `/sys`, and `overlayfs` (Docker's storage driver) all "just work" with the same commands

---

## 2. Why This Topic Matters

- **Dockerfiles `COPY`/`ADD` instructions** place files into specific FHS locations inside images — knowing the standard layout tells you where your app, configs, and logs *should* live.
- **Docker images are built from layered filesystems (OverlayFS)** — understanding how a union filesystem stacks read-only layers with a writable layer explains image caching, layer size, and the `docker history` output.
- **"No space left on device" with free disk space** is almost always an **inode exhaustion** problem — extremely common with apps that create millions of small files (e.g., npm's `node_modules`, session files, log files).
- **Kubernetes volumes, EBS volumes, and bind mounts** are all about attaching/mounting filesystems into a process's view of the filesystem tree.

---

## 3. Theory

### 3.1 The Filesystem Hierarchy Standard (FHS)

Linux has **one unified tree** rooted at `/` — unlike Windows' `C:\`, `D:\` drive letters, everything (including other disks/partitions) is *mounted* somewhere under `/`.

```
/
├── bin -> usr/bin       # Essential user binaries (ls, cp, bash) - often symlinked to /usr/bin
├── boot                 # Kernel, bootloader (GRUB) files
├── dev                  # Device files (/dev/sda, /dev/null, /dev/tty)
├── etc                  # System-wide configuration files (nginx.conf, passwd, systemd units)
├── home                 # User home directories (/home/ubuntu)
├── lib -> usr/lib        # Shared libraries needed by /bin, /sbin
├── media                 # Mount points for removable media
├── mnt                   # Temporary mount points (manual mounts)
├── opt                   # Optional/third-party software (often where apps are deployed: /opt/myapp)
├── proc                  # Virtual filesystem - kernel/process info (not real files on disk)
├── root                  # Home directory for the root user
├── run                   # Runtime data since last boot (PID files, sockets) - tmpfs
├── sbin -> usr/sbin       # System binaries (requires root: iptables, systemctl)
├── srv                   # Data for services served by this system
├── sys                   # Virtual filesystem - kernel/device info (sysfs)
├── tmp                   # Temporary files, often cleared on reboot - tmpfs
├── usr                   # User-installed software, libraries, docs (the bulk of the system)
└── var                   # Variable data: logs (/var/log), databases, caches, web content (/var/www)
```

### Key Directories for DevOps

| Path | Purpose | DevOps Relevance |
|---|---|---|
| `/etc` | Config files | `nginx.conf`, `/etc/systemd/system/*.service`, `/etc/passwd`, `/etc/hosts`, `/etc/docker/daemon.json` |
| `/var/log` | Logs | App logs, `syslog`, `auth.log`, container logs (`/var/lib/docker/containers/*/*.log`) |
| `/var/www` | Web content | Common location for Nginx-served static files / app builds |
| `/opt` | Third-party apps | Common deploy target for Node.js apps (`/opt/myapp`) |
| `/home/<user>` | User files | SSH keys (`~/.ssh`), personal scripts |
| `/tmp`, `/run` | Ephemeral | `tmpfs` (RAM-backed) — fast but **wiped on reboot**, used for PID files, sockets |
| `/proc`, `/sys` | Kernel interfaces | Process info, cgroup controls (used heavily by Docker/K8s) |
| `/usr/local/bin` | Manually installed binaries | Where you'd put custom CLI tools, `node`/`nvm` installs |

---

## 4. Internal Working

### 4.1 Inodes, Data Blocks, and Directory Entries

A file in Linux is **not** identified by its name internally. It's identified by an **inode** (index node) — a data structure containing all metadata about the file *except its name*:

- File type (regular, directory, symlink, device...)
- Permissions (mode bits)
- Owner (UID) and group (GID)
- Size
- Timestamps (atime, mtime, ctime)
- **Pointers to data blocks** on disk
- Link count

A **directory** is just a special file containing a mapping of `filename → inode number`.

```mermaid
flowchart TB
    subgraph Directory["Directory Entry: /var/www/app.js"]
        DE["filename: app.js → inode: 884213"]
    end
    subgraph Inode["Inode #884213"]
        META["Type: regular file<br/>Mode: 644<br/>Owner: deploy:deploy<br/>Size: 2048 bytes<br/>Timestamps...<br/>Block pointers"]
    end
    subgraph Blocks["Data Blocks on Disk"]
        B1[Block 5001]
        B2[Block 5002]
    end

    DE --> Inode
    META --> B1
    META --> B2
```

### 4.2 Why "No Space Left on Device" Can Happen With Free Disk Space

Every filesystem has a **fixed number of inodes** allocated at creation time (for ext4). If you create millions of tiny files (e.g., a runaway process writing one file per request, or a poorly configured session store), you can **exhaust all inodes** while disk *space* (bytes) is still available.

```bash
df -h     # shows block (space) usage
df -i     # shows inode usage  ← the one people forget!
```

**Real production scenario:** A Node.js app caching responses as individual JSON files in `/tmp/cache/` over months creates millions of files. `df -h` shows 40% used, but `df -i` shows 100% — `npm install` then fails with "No space left on device" because it can't create new files/inodes, even though there's plenty of byte-space.

### 4.3 Hard Links vs Symbolic Links

```mermaid
flowchart LR
    subgraph HardLink["Hard Link"]
        F1["/var/app/current.js"] --> I1["Inode #500"]
        F2["/var/app/backup.js"] --> I1
    end
    subgraph SymLink["Symbolic Link"]
        F3["/var/app/current"] -- "points to path string" --> F4["/var/app/releases/v2"]
        F4 --> I2["Inode #700"]
    end
```

- **Hard link**: Another directory entry pointing to the **same inode**. Both names are equally "real"; deleting one doesn't remove the data until link count reaches 0. Cannot cross filesystems/partitions, cannot link directories (usually).
- **Symbolic link (symlink)**: A small special file containing a *path string* to another file. Can cross filesystems, can link directories, but breaks if the target is removed/moved (dangling symlink). **This is what powers atomic deploy swaps** (`current -> releases/v5`).

### 4.4 Mount Points and the VFS

The **Virtual File System (VFS)** is a kernel abstraction layer that lets totally different filesystem types (ext4, xfs, NFS, overlayfs, tmpfs, proc, sysfs) all be navigated with the same commands (`ls`, `cd`, `cat`).

```mermaid
flowchart TB
    VFS["VFS - Virtual File System (kernel)"]
    VFS --> EXT4["ext4 driver<br/>(/ , /home on real disk)"]
    VFS --> TMPFS["tmpfs driver<br/>(/tmp, /run - RAM-backed)"]
    VFS --> PROC["procfs driver<br/>(/proc - process info)"]
    VFS --> OVERLAY["overlayfs driver<br/>(Docker container root)"]
    VFS --> NFS["nfs driver<br/>(network mounts)"]

    USERSPACE["ls, cat, cp, find..."] --> VFS
```

`mount` attaches a filesystem (device, network share, or virtual fs) onto a directory (the "mount point"), making its contents appear at that path in the unified tree.

```bash
mount | column -t          # show all current mounts
df -hT                      # show mounted filesystems with type and usage
lsblk                       # show block devices and their mount points
```

---

## 5. Visual Diagrams

### 5.1 Docker's OverlayFS — Layered Images

```mermaid
flowchart TB
    subgraph Image["Docker Image Layers (read-only)"]
        L1["Layer 1: ubuntu:22.04 base"]
        L2["Layer 2: RUN apt install nodejs"]
        L3["Layer 3: COPY package*.json"]
        L4["Layer 4: RUN npm install"]
        L5["Layer 5: COPY . ."]
    end
    subgraph Container["Container Filesystem"]
        WRITE["Writable Container Layer<br/>(thin, ephemeral - changes here)"]
    end

    L1 --> L2 --> L3 --> L4 --> L5 --> MERGED["Merged View via OverlayFS"]
    WRITE --> MERGED
    MERGED --> PROC["What the process sees as / "]
```

Each `RUN`, `COPY`, `ADD` line creates a new **immutable layer**. Containers add a thin **writable layer** on top. This is why:
- Images with many small layers can be inefficient (each layer has overhead)
- `docker build` caches unchanged layers — reordering Dockerfile instructions (e.g., `COPY package.json` + `RUN npm install` *before* `COPY . .`) dramatically speeds up rebuilds
- Deleting a file in a later layer doesn't shrink the image — it just adds a "whiteout" marker; the data still exists in the earlier layer

### 5.2 The Linux Directory Tree as a Graph

```mermaid
flowchart TD
    ROOT["/"]
    ROOT --> ETC["/etc"]
    ROOT --> VAR["/var"]
    ROOT --> OPT["/opt"]
    ROOT --> HOME["/home"]
    ROOT --> PROC["/proc"]
    VAR --> LOG["/var/log"]
    VAR --> WWW["/var/www"]
    OPT --> APP["/opt/myapp"]
    HOME --> UBUNTU["/home/ubuntu"]
    UBUNTU --> SSH["/home/ubuntu/.ssh"]
    ETC --> NGINX["/etc/nginx"]
    ETC --> SYSTEMD["/etc/systemd/system"]
```

---

## 6. Detailed Explanations

### 6.1 Absolute vs Relative Paths

- **Absolute**: Starts with `/` — fully qualified from root. `/opt/myapp/server.js`
- **Relative**: Relative to current working directory. `./server.js`, `../config/db.js`

In **scripts run via cron, systemd, or CI/CD**, the working directory is often **not** what you expect — always use absolute paths or explicitly `cd` first.

### 6.2 Special Path Notations

| Notation | Meaning |
|---|---|
| `.` | Current directory |
| `..` | Parent directory |
| `~` | Current user's home directory |
| `~username` | Another user's home directory |
| `-` (with `cd`) | Previous directory |
| `/` | Root of the filesystem |

### 6.3 `/proc` and `/sys` — Filesystems That Aren't Really Files

`/proc` is a **virtual filesystem** generated by the kernel in real-time — it doesn't exist on disk. Reading `/proc/<pid>/status` gives live information about a running process. Tools like `ps`, `top`, `free`, `kill` all read/write `/proc` under the hood.

```bash
cat /proc/cpuinfo        # CPU details
cat /proc/meminfo        # memory details
cat /proc/1/cgroup       # cgroup membership of PID 1 (useful inside containers!)
ls /proc/$$               # info about your current shell process ($$ = current PID)
```

**Inside a container**, `cat /proc/1/cgroup` and `cat /proc/self/mountinfo` are the standard ways to detect "am I running in a container, and what are my resource limits?"

---

## 7. Command Syntax

```bash
df [OPTIONS] [FILE]
du [OPTIONS] [FILE]
mount [OPTIONS] DEVICE DIRECTORY
umount [OPTIONS] DIRECTORY|DEVICE
lsblk [OPTIONS]
stat [OPTIONS] FILE
ln [OPTIONS] TARGET LINK_NAME
readlink [OPTIONS] FILE
file FILE
tree [OPTIONS] [DIRECTORY]
```

---

## 8. Command Breakdown

### `df` — Disk Free

| What it does | Reports filesystem disk space (and inode) usage |
|---|---|
| **Syntax** | `df [OPTIONS] [FILE]` |
| **Options** | `-h` human-readable (GB/MB); `-T` show filesystem type; `-i` show inode usage instead of blocks; `-a` include pseudo filesystems |
| **Examples** | `df -h` — overall disk usage; `df -hT /var` — usage and type for the filesystem containing `/var`; `df -i` — inode usage |
| **Production use case** | Monitoring scripts alert when `df -h /` exceeds 80% — disks filling up is one of the top causes of production outages (logs, core dumps, Docker images accumulating) |
| **Troubleshooting** | "No space left on device" but `df -h` shows space free → check `df -i` for inode exhaustion; deleted-but-open files (a process holding a deleted log file open) can also show as "used" — `lsof | grep deleted` to find them |

### `du` — Disk Usage

| What it does | Estimates file/directory space usage |
|---|---|
| **Syntax** | `du [OPTIONS] [PATH]` |
| **Options** | `-h` human-readable; `-s` summary (total only, don't list subdirs); `-a` show files too, not just dirs; `--max-depth=N` limit recursion depth |
| **Examples** | `du -sh /var/log/*` — size of each item in `/var/log`; `du -h --max-depth=1 /` — size of each top-level directory |
| **Production use case** | `du -sh /var/lib/docker/*` to find which Docker subsystem (images, containers, volumes) is consuming disk; finding the culprit before running `docker system prune` |
| **Troubleshooting** | `du` and `df` disagreeing usually means deleted-but-open files (see above) — restart the holding process or use `lsof` |

### `mount` / `umount`

| What it does | Attaches/detaches a filesystem to/from the directory tree |
|---|---|
| **Syntax** | `mount [-t TYPE] [-o OPTIONS] DEVICE MOUNTPOINT` / `umount MOUNTPOINT` |
| **Options** | `-t` filesystem type (ext4, nfs, tmpfs); `-o` mount options (ro, rw, noexec, nosuid); `-a` mount everything in `/etc/fstab` |
| **Examples** | `mount -t tmpfs -o size=512m tmpfs /mnt/ramdisk`; `mount /dev/xvdf /data` (mounting an attached EBS volume); `umount /data` |
| **Production use case** | Mounting an additional EBS volume on EC2 for application data, separate from the root volume; Docker bind mounts (`-v /host/path:/container/path`) are conceptually the same operation |
| **Troubleshooting** | "device is busy" on `umount` → a process has an open file/cwd on that mount (`fuser -m /data` or `lsof +D /data` to find it); always check `/etc/fstab` syntax carefully — a bad entry can prevent boot |

### `lsblk`

| What it does | Lists block devices (disks, partitions) in a tree, with mount points |
|---|---|
| **Syntax** | `lsblk [OPTIONS]` |
| **Options** | `-f` show filesystem type and UUID; `-o COLUMNS` custom columns |
| **Examples** | `lsblk -f` — see all disks/partitions, their filesystem types, and where they're mounted |
| **Production use case** | After attaching a new EBS volume to EC2, `lsblk` to find its device name (`/dev/xvdf`) before formatting and mounting |
| **Troubleshooting** | New volume not showing → may need to reboot or run `partprobe`; device names can differ (`/dev/xvdf` vs `/dev/nvme1n1` on Nitro instances) |

### `stat`

| What it does | Displays detailed file/inode metadata |
|---|---|
| **Syntax** | `stat [OPTIONS] FILE` |
| **Options** | `-c FORMAT` custom output format; `-f` show filesystem status instead of file status |
| **Examples** | `stat /etc/passwd` — shows inode number, permissions, size, timestamps; `stat -c '%a %n' *` — print octal permissions and filename for all files |
| **Production use case** | Checking if a config file was recently modified (`mtime`) before restarting a service; scripting permission audits |
| **Troubleshooting** | `atime` (access time) updates can cause unexpected disk writes on read-heavy systems — many production filesystems mount with `noatime` for performance |

### `ln`

| What it does | Creates hard or symbolic links |
|---|---|
| **Syntax** | `ln [OPTIONS] TARGET LINK_NAME` |
| **Options** | `-s` create a symbolic link (most common); `-f` force (overwrite existing link); `-n` treat destination symlink as a normal file (don't follow it — critical for atomic swaps) |
| **Examples** | `ln -sfn /opt/app/releases/v5 /opt/app/current` (atomic deploy swap); `ln /var/log/app.log /var/log/app.log.hardlink` (hard link, rare in practice) |
| **Production use case** | `ln -sfn` is THE command for zero-downtime symlink-based deploys — covered in depth in Project 5 |
| **Troubleshooting** | Without `-n`, if `current` is already a symlink to a directory, `ln -sf` creates the new link **inside** that directory instead of replacing it — always use `-sfn` for directory symlinks |

### `readlink`

| What it does | Prints the target of a symbolic link |
|---|---|
| **Syntax** | `readlink [OPTIONS] FILE` |
| **Options** | `-f` resolve the **full** path, following all symlinks recursively |
| **Examples** | `readlink current` → `releases/v5`; `readlink -f current` → `/opt/app/releases/v5` |
| **Production use case** | Deploy scripts check `readlink -f current` to determine the currently-active release before swapping |
| **Troubleshooting** | If `readlink` returns nothing, the file isn't a symlink |

### `file`

| What it does | Determines file type by inspecting content (not just extension) |
|---|---|
| **Syntax** | `file [OPTIONS] FILE` |
| **Examples** | `file ./mystery-binary` → `ELF 64-bit LSB executable, x86-64...`; `file backup.tar.gz` → `gzip compressed data` |
| **Production use case** | Verifying a downloaded artifact is actually what it claims to be (e.g., confirming a `.sh` file isn't actually an ELF binary) before executing |
| **Troubleshooting** | Useful when extensions lie or are missing — common when debugging CI artifact uploads |

### `tree`

| What it does | Displays directory structure as a tree (not installed by default on all distros) |
|---|---|
| **Syntax** | `tree [OPTIONS] [PATH]` |
| **Options** | `-L N` limit depth; `-a` show hidden files; `-I PATTERN` exclude pattern (e.g., `-I node_modules`) |
| **Examples** | `tree -L 2 -I node_modules` — project structure overview, 2 levels deep, excluding `node_modules` |
| **Production use case** | Documenting project structure in READMEs; quickly understanding an unfamiliar server's directory layout |
| **Troubleshooting** | "command not found" → `sudo apt install tree` |

---

## 9. Real-World Examples

```bash
# Investigate disk usage on a production server
df -hT
# Filesystem      Type   Size  Used Avail Use% Mounted on
# /dev/xvda1      ext4    20G   18G  1.1G  95% /
# tmpfs           tmpfs  2.0G     0  2.0G   0% /dev/shm

# Disk is at 95%! Find what's using space under /var
du -sh /var/* 2>/dev/null | sort -rh | head -5
# 12G   /var/lib/docker
# 3.2G  /var/log
# 800M  /var/cache

# Drill into Docker's usage
du -sh /var/lib/docker/* 2>/dev/null | sort -rh
# 9.5G  /var/lib/docker/overlay2
# 2.1G  /var/lib/docker/image

# Check inodes too
df -i /
# Filesystem      Inodes  IUsed   IFree IUse% Mounted on
# /dev/xvda1     1310720 1310720      0  100% /

# Inodes exhausted! Find directories with the most files
for d in /var/* /opt/*; do
  echo -n "$d: "; find "$d" -xdev | wc -l
done | sort -t: -k2 -rn | head -5
```

---

## 10. Production Use Cases

1. **EBS volume attachment workflow** (AWS): `lsblk` → `mkfs.ext4 /dev/xvdf` → `mkdir /data` → `mount /dev/xvdf /data` → add to `/etc/fstab` for persistence across reboots.
2. **Docker layer caching strategy**: Ordering Dockerfile instructions so files that change often (`COPY . .`) come *after* files that change rarely (`COPY package.json` + `RUN npm ci`), maximizing layer cache hits and speeding up CI builds.
3. **Log directory separation**: Mounting `/var/log` on a separate partition/volume so runaway logs can't fill the root filesystem and crash the OS.
4. **Atomic releases**: `/opt/app/releases/<version>/` + `/opt/app/current -> releases/<version>` symlink — used by Capistrano-style and custom deploy scripts (Project 5).
5. **Kubernetes `emptyDir` and `hostPath` volumes**: directly map to tmpfs/bind-mount concepts covered here; `PersistentVolumeClaim` ultimately binds to a real block device (EBS, etc.) mounted into the pod's namespace.

---

## 11. Common Mistakes

1. Confusing `df` (filesystem-level, block usage) with `du` (file/directory-level usage) — they answer different questions and can show different "used" numbers due to open deleted files.
2. Forgetting to check **inodes** (`df -i`) when "no space left" appears despite free bytes.
3. Using `ln -sf` (without `-n`) on directory symlinks, accidentally nesting links.
4. Storing application data (databases, uploads) in `/tmp` — it's often `tmpfs` (RAM) and **wiped on reboot**.
5. Not adding new mounts to `/etc/fstab`, so they disappear after a reboot — a classic "it worked yesterday" production bug.
6. Assuming Docker's writable layer is persistent — data written inside a container (not in a volume) is lost when the container is removed.

---

## 12. Best Practices

- Mount separate volumes for `/var/log`, `/var/lib/docker`, and application data on production servers — isolates failure domains.
- Always add new mounts to `/etc/fstab` with the `nofail` option (so a missing/broken volume doesn't prevent boot).
- Use `noatime` on high-I/O filesystems (databases, logs) to reduce unnecessary writes.
- Periodically audit `/var/lib/docker` with `docker system df` and `docker system prune` (carefully, in non-prod first).
- Use symlinks (`current -> releases/vX`) for atomic, reversible deploys — never overwrite the live directory in place.
- For Kubernetes, prefer `PersistentVolumeClaim`s over `hostPath` for portability and safety.

---

## 13. Security Considerations

- **`/tmp` and `/dev/shm` are world-writable** — mount with `noexec,nosuid,nodev` to prevent attackers from executing payloads dropped there.
- **Symlink attacks**: A malicious symlink in a directory you `rm -rf` or `cp -r` over can cause unintended file deletion/overwrite outside the intended path — be cautious with untrusted archives.
- **`/proc/<pid>/environ`** can leak environment variables (including secrets) of other processes if permissions are misconfigured — another reason not to put secrets in env vars readable cluster-wide.
- **OverlayFS and secrets in image layers**: Even if you `RUN rm /app/secret.key` in a later Dockerfile layer, the secret **still exists** in the earlier layer and can be extracted — never bake secrets into images; use multi-stage builds or runtime secret injection.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Explore the FHS and Inodes

**Objective:** Navigate standard directories and inspect inode information.

**Steps:**
```bash
ls -la /etc /var /opt /proc | head -40
stat /etc/passwd
df -h
df -i
```

**Expected Output:** `stat` shows an inode number, permission bits, owner, and three timestamps (Access, Modify, Change). `df -i` shows total/used/free inodes for each filesystem.

**Troubleshooting:** If `/opt` is empty, that's normal on a fresh system — it's reserved for optional software you install later.

---

### Lab 2 (Intermediate): Hard Links vs Symlinks in Practice

**Objective:** See how hard links and symlinks behave differently.

**Steps:**
```bash
mkdir -p ~/labs/module02 && cd ~/labs/module02
echo "version 1" > original.txt

ln original.txt hardlink.txt
ln -s original.txt symlink.txt

ls -li   # note inode numbers - original.txt and hardlink.txt share one!

echo "version 2" >> original.txt
cat hardlink.txt   # shows both lines - same inode/data
cat symlink.txt    # also shows both lines - follows the path

rm original.txt
cat hardlink.txt   # STILL works - data persists via hard link
cat symlink.txt    # BROKEN - dangling symlink, "No such file or directory"
```

**Expected Output:** `ls -li` shows `original.txt` and `hardlink.txt` with the **same inode number**. After deleting `original.txt`, `hardlink.txt` still has the data, but `symlink.txt` is broken.

**Troubleshooting:** If `ln` fails with "Operation not permitted," ensure you're not trying to hard-link a directory or cross filesystems.

---

### Lab 3 (Advanced): Diagnose an Inode Exhaustion Scenario

**Objective:** Simulate and diagnose "no space left on device" due to inode exhaustion.

**Steps:**
```bash
mkdir -p ~/labs/module02/inode-test && cd ~/labs/module02/inode-test

# Check current inode usage
df -i .

# Create 50,000 tiny files (simulating a runaway logging/cache process)
for i in $(seq 1 50000); do touch "file_$i.tmp"; done

df -i .   # observe inode usage increase

# Find which directory has the most files
find ~/labs/module02 -type f | wc -l

# Cleanup
rm -f file_*.tmp
df -i .
```

**Expected Output:** Inode usage (`IUsed`) increases by ~50,000 after the loop, then drops back after `rm`.

**Troubleshooting:** On some filesystems (especially small Docker overlay test environments), this loop can actually exhaust inodes — if commands start failing with "No space left on device" mid-lab, that's the lesson demonstrating itself; run `rm -f file_*.tmp` to recover.

---

## 15. Mini Assignments

1. Run `mount | column -t` and identify which mounts are `tmpfs` vs real disk filesystems (ext4/xfs).
2. Use `du -sh` to find the 5 largest directories under `/usr`.
3. Create a symlink `~/www -> /var/www` (create `/var/www` first if needed) and verify with `readlink -f ~/www`.
4. Explain why a Docker `COPY . .` instruction placed early in a Dockerfile hurts build cache efficiency.

---

## 16. Quiz Questions

1. **What information does an inode store, and what does it NOT store?**
   <details><summary>Answer</summary>An inode stores metadata: file type, permissions, owner/group, size, timestamps, and pointers to data blocks. It does NOT store the filename — that mapping lives in the directory entry.</details>

2. **Why can `df -h` show free space while you still get "No space left on device"?**
   <details><summary>Answer</summary>The filesystem may have run out of inodes (a fixed count set at filesystem creation), even though byte-space remains. Check with `df -i`.</details>

3. **What's the key difference between a hard link and a symbolic link regarding crossing filesystems?**
   <details><summary>Answer</summary>Hard links cannot cross filesystem boundaries (they reference inode numbers, which are only unique per-filesystem); symbolic links can, since they just store a path string.</details>

4. **What is OverlayFS used for in Docker?**
   <details><summary>Answer</summary>It's the union filesystem that stacks read-only image layers with a writable container layer, presenting them as a single merged filesystem view to the container process.</details>

5. **Why might `/tmp` be a bad place to store application uploads in production?**
   <details><summary>Answer</summary>`/tmp` is often mounted as `tmpfs` (RAM-backed) and is cleared on reboot, and/or subject to automatic cleanup policies (`tmpwatch`/`systemd-tmpfiles`) — data can be lost unexpectedly.</details>

---

## 17. Interview Questions

1. **Q: Explain what happens at the filesystem level when you delete a file that another process still has open.**
   **A:** The directory entry (filename → inode mapping) is removed immediately, so the file disappears from `ls`. However, the inode's link count only reaches zero when *all* references — including open file descriptors — are closed. Until the process closes the file (or exits), the data blocks remain allocated, which is why `df` shows space "used" that `du` can't account for. This is a classic cause of disks filling up silently.

2. **Q: How does Docker's image layering relate to filesystem concepts you've learned?**
   **A:** Docker images are stacks of read-only filesystem layers combined via a union filesystem (typically OverlayFS), each corresponding to a Dockerfile instruction. Containers add a writable layer on top using the same copy-on-write principles. Understanding inodes and mount points explains why deleted files in later layers don't reduce image size (the data is still in earlier read-only layers) and why bind-mounting a host directory bypasses the overlay entirely.

3. **Q: A Kubernetes pod's `emptyDir` volume — what underlying Linux concept does it use?**
   **A:** `emptyDir` is typically backed by either the node's disk filesystem or `tmpfs` (if `medium: Memory` is set) — it's a directory created and mounted into the pod's mount namespace, sharing storage between containers in the same pod, and is deleted when the pod is removed (just like deleting a directory).

4. **Q: How would you diagnose a server reporting 100% disk usage on `/`, and what are the most likely culprits in a Node.js production environment?**
   **A:** Run `df -h` to confirm, then `du -sh /var/* /opt/* 2>/dev/null | sort -rh` to find large directories. Common culprits: `/var/log` (unrotated logs), `/var/lib/docker` (unused images/containers/volumes — `docker system df`), `npm` cache (`~/.npm`), and core dumps. Also check `df -i` for inode exhaustion separately.

5. **Q: What's the difference between a bind mount and a volume in Docker, in terms of the Linux filesystem?**
   **A:** A bind mount maps an existing host directory/file directly into the container's mount namespace at a given path — it's literally the same inode visible from both host and container. A named volume is managed by Docker, stored under `/var/lib/docker/volumes/`, and is decoupled from any specific host path, making it more portable.

---

## 18. Advanced Topics

- **Filesystem types comparison**: ext4 (default, journaling, mature) vs XFS (better for large files, used by some RHEL/CentOS defaults and Docker's older `devicemapper` driver) vs Btrfs/ZFS (snapshots, copy-on-write — used by some container storage drivers).
- **`mount --bind`**: Mount a directory onto another directory (not a device) — the underlying mechanism for Docker bind mounts and `chroot` jails.
- **`chroot` and the precursor to containers**: Changing a process's apparent root directory — the conceptual ancestor of container filesystem isolation.
- **`fallocate` and sparse files**: How large files can show a bigger size in `ls -l` than actual disk blocks used (`du`), relevant for VM disk images and database files.

---

## 19. Summary

- Linux has **one unified directory tree**; the FHS defines standard locations (`/etc`, `/var`, `/opt`, etc.).
- Files are represented by **inodes** (metadata + data block pointers); directory entries map names to inodes.
- `df -i` checks **inode** usage — a separate resource from disk space (`df -h`).
- **Mount points** attach filesystems (real disks, tmpfs, network shares, virtual fs like `/proc`) into the unified tree via the **VFS**.
- **Symlinks** (not hard links) are the basis of atomic, zero-downtime deploy patterns.
- Docker's **OverlayFS** stacks image layers using the same union-filesystem principles.

**Connects To:**
- **Docker** → Image layers = stacked read-only filesystems via OverlayFS; bind mounts = `mount --bind` (Module 16).
- **Kubernetes** → Volumes (`emptyDir`, `hostPath`, `PersistentVolume`) are mount-namespace concepts built on these primitives (Module 17).
- **AWS** → EBS volumes are block devices you partition, format, and mount exactly as shown here (Module 18).
- **CI/CD** → Disk/inode monitoring on build agents prevents "No space left on device" build failures (Module 19).

**Previous module:** [Module 01 — Linux Fundamentals](../module-01-linux-fundamentals/README.md) | **Next module:** [Module 03 — File Operations & Text Processing](../module-03-file-operations/README.md)
