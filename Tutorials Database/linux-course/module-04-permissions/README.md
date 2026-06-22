# Module 04: Permissions

> **Module focus:** The Linux permission model (owner/group/other, read/write/execute), `chmod`/`chown`/`umask`, ACLs, and how this maps directly to Docker container users and Kubernetes Security Contexts.

---

## 1. Introduction

Every file and directory on Linux has an **owner (user)**, a **group**, and a set of **permission bits** controlling who can read, write, or execute it. This simple model is the foundation of Linux security — and it's the #1 source of "Permission denied" errors that trip up developers moving from local development to servers and containers.

---

## 2. Why This Topic Matters

- **".env file is world-readable" is a real, common security finding** in production audits.
- **Docker container processes run as a specific UID** — if your Dockerfile doesn't set a non-root user, your app runs as `root` inside the container, which is a security anti-pattern.
- **Kubernetes Security Contexts** (`runAsUser`, `runAsNonRoot`, `fsGroup`, `readOnlyRootFilesystem`) are direct mappings of these Linux permission concepts to pod specs.
- **SSH key permissions** (`~/.ssh` must be `700`, private keys `600`) — SSH will *refuse to work* with overly permissive key files, a near-universal first SSH error for newcomers.
- **`EACCES: permission denied`** is one of the most common Node.js production errors (binding to port 80/443, writing to log directories, reading mounted volumes).

---

## 3. Theory

### 3.1 The Permission Triad

Every file/directory has three permission sets, each with three bits:

```
-rwxr-xr--
│└┬┘└┬┘└┬┘
│ │  │  └─ Other (everyone else): r-- (read only)
│ │  └──── Group: r-x (read + execute)
│ └─────── Owner: rwx (read + write + execute)
└───────── File type (- = file, d = directory, l = symlink)
```

| Permission | File Meaning | Directory Meaning |
|---|---|---|
| **r** (read, 4) | View file contents | List directory contents (`ls`) |
| **w** (write, 2) | Modify file contents | Create/delete/rename files inside |
| **x** (execute, 1) | Run as a program/script | "Traverse" — `cd` into it, access files inside by exact name |

**Critical insight**: To access `/a/b/c.txt`, you need **execute (x)** permission on `/a` AND `/a/b` (to traverse), plus appropriate permission on `c.txt` itself for the operation. This is why a file can be `777` but still inaccessible if a parent directory lacks `x` for your user.

### 3.2 Numeric (Octal) Notation

Each permission set is a sum: r=4, w=2, x=1.

| Octal | Permissions | Meaning |
|---|---|---|
| 7 | rwx | read+write+execute |
| 6 | rw- | read+write |
| 5 | r-x | read+execute |
| 4 | r-- | read only |
| 0 | --- | no permissions |

`chmod 644 file` → owner: rw- (6), group: r-- (4), other: r-- (4) — typical for config/data files.
`chmod 755 script.sh` → owner: rwx (7), group: r-x (5), other: r-x (5) — typical for executables/directories.
`chmod 600 ~/.ssh/id_rsa` → owner: rw- only — required for SSH private keys.

---

## 4. Internal Working

### 4.1 How the Kernel Checks Permissions

```mermaid
flowchart TD
    A["Process (UID=1000, GID=1000)<br/>tries to open /opt/app/.env"] --> B{"Is process UID == file owner UID?"}
    B -->|Yes| C["Apply OWNER permission bits"]
    B -->|No| D{"Is process GID (or supplementary group)<br/>== file group GID?"}
    D -->|Yes| E["Apply GROUP permission bits"]
    D -->|No| F["Apply OTHER permission bits"]
    C --> G{"Requested operation allowed by bits?"}
    E --> G
    F --> G
    G -->|Yes| H["Syscall succeeds"]
    G -->|No| I["EACCES: Permission denied"]
```

**Special case: root (UID 0)** bypasses almost all permission checks entirely (subject to capabilities/SELinux). This is why running processes as root is dangerous — a compromised root process can read/write anything.

### 4.2 Special Permission Bits: SUID, SGID, Sticky Bit

| Bit | Octal prefix | Symbol | Effect on Files | Effect on Directories |
|---|---|---|---|---|
| **SUID** | 4000 | `s` in owner's `x` position | Process runs with the **file owner's** privileges (e.g., `/usr/bin/passwd` runs as root even when you execute it) | (rarely used) |
| **SGID** | 2000 | `s` in group's `x` position | Process runs with the **file's group** privileges | New files inherit the **directory's group** (useful for shared team directories) |
| **Sticky** | 1000 | `t` in other's `x` position | (rarely used on files) | Only the file owner (or root) can delete/rename files within, even if others have write access — used on `/tmp` |

```bash
chmod 4755 /usr/bin/special   # SUID
chmod 2775 /shared/team-dir   # SGID on a shared directory
chmod 1777 /tmp                # sticky bit (default on /tmp)
```

### 4.3 `umask` — Default Permission Subtraction

When a process creates a file, the OS starts with a default (666 for files, 777 for directories) and **subtracts** the `umask`:

```
Default file perms:  666 (rw-rw-rw-)
umask:               022
Result:              666 & ~022 = 644 (rw-r--r--)

Default dir perms:   777 (rwxrwxrwx)
umask:               022
Result:              777 & ~022 = 755 (rwxr-xr-x)
```

```mermaid
flowchart LR
    A["Default: 666 (files) / 777 (dirs)"] -->|"AND NOT umask"| B["Resulting permissions"]
    UMASK["umask 022"] -.-> B
```

A common production issue: a deploy script run via `cron` inherits `umask 022` (files → 644), but if it's run interactively with `umask 002` (group-writable, files → 664), file permissions become inconsistent between manual and automated deploys.

---

## 5. Visual Diagrams

### 5.1 Container User Mapping

```mermaid
flowchart TB
    subgraph Host["Host Machine"]
        HU["UID 1000: nikhil"]
    end
    subgraph Container["Docker Container"]
        CU["UID 1000 inside container<br/>(might be named 'node' or 'app')"]
    end
    HU == "same UID number" ==> CU
    CU -- "writes to bind-mounted volume" --> FILE["/host/data/file.txt<br/>owned by UID 1000"]
```

**Key insight:** UIDs are just numbers. The "name" (`nikhil`, `node`, `appuser`) is just a label from `/etc/passwd` — what matters for permission checks is the **numeric UID**. A container process running as UID 1000 writing to a bind-mounted host volume will create files owned by whichever user has UID 1000 on the **host** (or just show as UID 1000 if no matching name exists).

### 5.2 Kubernetes Security Context Mapping

```mermaid
flowchart LR
    subgraph K8sSpec["Pod securityContext"]
        A["runAsUser: 1000"]
        B["runAsGroup: 3000"]
        C["fsGroup: 2000"]
        D["runAsNonRoot: true"]
        E["readOnlyRootFilesystem: true"]
        F["capabilities.drop: [ALL]"]
    end
    subgraph Linux["Linux Equivalent"]
        A2["Process UID = 1000"]
        B2["Process GID = 3000"]
        C2["Mounted volumes chowned to GID 2000"]
        D2["Refuse to start if UID == 0"]
        E2["Mount / as read-only (mount -o ro)"]
        F2["drop Linux capabilities (CAP_NET_RAW, etc.)"]
    end
    A --> A2
    B --> B2
    C --> C2
    D --> D2
    E --> E2
    F --> F2
```

---

## 6. Detailed Explanations

### 6.1 Symbolic vs Numeric `chmod`

```bash
chmod u+x script.sh        # add execute for owner (user)
chmod g-w file.txt          # remove write for group
chmod o=r file.txt           # set "other" to read-only exactly
chmod a+x script.sh          # add execute for all (a = u+g+o)
chmod -R 755 /opt/app/bin     # recursive
chmod 644 file.txt            # numeric, sets exactly
```

Symbolic mode is good for *relative* changes (add/remove one permission without affecting others); numeric mode sets the *exact* final state.

### 6.2 Ownership: `chown` and `chgrp`

```bash
chown deploy:deploy /opt/app          # change owner AND group
chown deploy /opt/app                  # change owner only
chgrp developers /opt/app/shared       # change group only
chown -R deploy:deploy /opt/app        # recursive
```

Only **root** can change a file's owner to another user. Any user can change a file's group to a group **they belong to** (if they own the file).

### 6.3 Why `.env` Files and SSH Keys Need Strict Permissions

```bash
chmod 600 .env                 # owner read/write only - no one else can read secrets
chmod 600 ~/.ssh/id_rsa          # SSH refuses to use keys readable by group/other
chmod 700 ~/.ssh                 # directory itself must not be group/other accessible
```

If `~/.ssh/id_rsa` has permissions like `644`, `ssh` will refuse with:
```
Permissions 0644 for 'id_rsa' are too open.
```
This is a **security feature** — SSH private keys readable by other users on a shared system would be a critical vulnerability.

---

## 7. Command Syntax

```bash
chmod [OPTIONS] MODE FILE...
chown [OPTIONS] [OWNER][:[GROUP]] FILE...
chgrp [OPTIONS] GROUP FILE...
umask [MODE]
getfacl FILE
setfacl [OPTIONS] FILE
```

---

## 8. Command Breakdown

### `chmod`

| What it does | Changes file/directory permission bits |
|---|---|
| **Syntax** | `chmod [-R] MODE FILE...` (MODE = octal like `755` or symbolic like `u+x`) |
| **Options** | `-R` recursive; `-v` verbose; `--reference=FILE` copy mode from another file |
| **Examples** | `chmod 755 deploy.sh`; `chmod -R 644 /etc/nginx/conf.d/*.conf`; `chmod u+x run.sh`; `chmod go-rwx .env` |
| **Production use case** | Deploy scripts `chmod +x` newly extracted scripts (extracted/copied files lose execute bit); securing secret files (`chmod 600`) |
| **Troubleshooting** | "Permission denied" running `chmod` itself → you don't own the file and aren't root; `chmod -R 777` "fixes" permission errors but is a **major security anti-pattern** — find the *correct* minimal permission instead |

### `chown`

| What it does | Changes file/directory owner and/or group |
|---|---|
| **Syntax** | `chown [-R] [OWNER][:GROUP] FILE...` |
| **Options** | `-R` recursive; `--from=CURRENT_OWNER` only change if current owner matches |
| **Examples** | `chown -R deploy:deploy /opt/app`; `chown www-data:www-data /var/www/html` |
| **Production use case** | After deploying as `root` or copying files via `scp`, `chown` to the application's runtime user (e.g., `node`, `www-data`, `deploy`) so the app process (running as a non-root user) can read/write its own files |
| **Troubleshooting** | "Operation not permitted" → need `sudo`; on bind-mounted Docker volumes, UID mismatches between host and container cause confusing ownership (files show as numeric UID with no name if `/etc/passwd` doesn't have that UID) |

### `chgrp`

| What it does | Changes group ownership |
|---|---|
| **Syntax** | `chgrp [-R] GROUP FILE...` |
| **Examples** | `chgrp -R developers /srv/shared-data` |
| **Production use case** | Setting up shared directories where multiple service accounts need group-level access (combined with SGID bit so new files inherit the group) |

### `umask`

| What it does | Sets the default permission mask for newly created files/directories in the current shell session |
|---|---|
| **Syntax** | `umask [-S] [MODE]` |
| **Options** | `-S` symbolic output |
| **Examples** | `umask 022` (default on most systems → files 644, dirs 755); `umask 077` (private — files 600, dirs 700, common for security-sensitive scripts) |
| **Production use case** | Setting `umask 027` in a deployment user's `.bashrc`/service definition so newly created files are never group/world-writable by default |
| **Troubleshooting** | `umask` is per-shell/process and not persistent unless set in shell startup files (`.bashrc`, `.profile`) or systemd unit (`UMask=`) |

### `getfacl` / `setfacl` (Access Control Lists)

| What it does | View/set fine-grained permissions beyond owner/group/other |
|---|---|
| **Syntax** | `getfacl FILE`; `setfacl -m u:USER:rwx FILE` |
| **Options** | `-m` modify; `-x` remove entry; `-R` recursive; `-d` set default ACL (inherited by new files in a directory) |
| **Examples** | `setfacl -m u:deploy:rw- /var/log/app.log` (give user `deploy` read/write without changing the file's group); `getfacl /var/log/app.log` |
| **Production use case** | Granting a CI/CD service account access to specific log/deploy directories without changing the primary owner/group, or adding a monitoring user with read-only access to multiple apps' logs |
| **Troubleshooting** | ACLs require filesystem support (`acl` mount option, default on most modern ext4/xfs); `ls -l` shows a `+` after permission bits when ACLs are present — easy to miss |

---

## 9. Real-World Examples

```bash
# Typical Node.js app deployment permission setup
sudo mkdir -p /opt/myapp
sudo chown -R deploy:deploy /opt/myapp
sudo chmod -R 755 /opt/myapp
sudo chmod 600 /opt/myapp/.env          # secrets - owner only
sudo chmod 700 /opt/myapp/scripts/*.sh   # executable scripts

# Verify
ls -la /opt/myapp
# drwxr-xr-x  5 deploy deploy 4096 Jun 11 10:00 .
# -rw-------  1 deploy deploy  256 Jun 11 10:00 .env
# -rwx------  1 deploy deploy  512 Jun 11 10:00 scripts/deploy.sh

# SSH key permissions (run on your local machine / EC2)
chmod 700 ~/.ssh
chmod 600 ~/.ssh/id_rsa
chmod 644 ~/.ssh/id_rsa.pub
chmod 600 ~/.ssh/authorized_keys

# Diagnose "permission denied" on a Node app trying to bind to port 80
sudo setcap 'cap_net_bind_service=+ep' $(which node)
# Alternative (better): run on port 3000+ and use Nginx reverse proxy (Project 3)

# Dockerfile: run as non-root user (best practice)
cat << 'EOF'
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
RUN chown -R appuser:appgroup /app
USER appuser
EXPOSE 3000
CMD ["node", "server.js"]
EOF
```

---

## 10. Production Use Cases

1. **Non-root containers**: Dockerfiles create a dedicated user (`appuser`) and `USER appuser` so the containerized process can't write outside its allowed directories or escalate privileges if compromised.
2. **Kubernetes Pod Security Standards**: `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, and dropping all Linux capabilities (`drop: ["ALL"]`) are now baseline requirements in many clusters (enforced by Pod Security Admission).
3. **Shared CI/CD directories**: SGID bit on `/srv/builds` so all files created by different CI jobs inherit the `ci-runners` group, allowing the deploy user to read them.
4. **Binding to privileged ports (<1024)**: Node.js apps can't bind to port 80/443 as non-root without `setcap` or `CAP_NET_BIND_SERVICE` (Kubernetes) — standard solution is reverse-proxying via Nginx, which can bind to 80/443 as root then drop privileges.
5. **Log file permissions**: Application logs in `/var/log/myapp/` owned by the app user but readable by a `monitoring` group for log-shipping agents (Filebeat, Fluentd) without giving them write access.

---

## 11. Common Mistakes

1. **`chmod -R 777`** "to make it work" — disables all access control, a critical security issue, especially on shared/multi-tenant systems.
2. **Committing `.env` files with `644`** to a server, leaving secrets readable by any local user/process.
3. **Running containers as root** (`USER` not specified in Dockerfile defaults to root) — if the app is compromised, the attacker has root inside the container (and potentially escapes to the host with certain misconfigurations).
4. **Forgetting execute permission on parent directories** — `chmod 600` a file inside a directory with `chmod 700` for a *different* user makes it completely inaccessible, confusing "Permission denied" even though the file itself looks fine.
5. **SSH key permission errors** — copying keys via `scp`/`zip` often resets permissions; always re-`chmod 600` after transfer.
6. **Bind mount UID mismatches** — a container running as UID 1000 writing to a host directory owned by UID 1001 creates files the host user (UID 1001) can't modify without `sudo`.

---

## 12. Best Practices

- **Principle of least privilege**: grant the minimum permission needed (`644` for configs, `600` for secrets, `755` for executables/directories, never `777`).
- **Always create a dedicated non-root user** for application processes (`useradd -r -s /bin/false appuser` for service accounts with no login shell).
- **Use groups for shared access** instead of loosening "other" permissions.
- **Set `umask 027` or `077`** for deployment/service users handling sensitive data.
- **In Dockerfiles**, always end with a non-root `USER` directive (after any setup requiring root, like `apt install`).
- **In Kubernetes**, set `securityContext` at the pod and/or container level: `runAsNonRoot: true`, `runAsUser`, `fsGroup`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`.
- **Audit periodically**: `find / -perm -4000 -type f 2>/dev/null` to list all SUID binaries (potential privilege escalation vectors).

---

## 13. Security Considerations

- **SUID binaries are a top privilege-escalation vector** — `find / -perm -4000` should be run during security audits; unexpected SUID binaries (especially custom scripts!) are red flags.
- **World-writable files/directories** (`find / -perm -0002 -type f`) can allow any local user to modify them — especially dangerous for scripts run by cron/root.
- **Container escape via privileged mode**: `docker run --privileged` or excessive Linux capabilities can allow container processes to affect the host — covered in Module 16/17.
- **`chmod`/`chown` in untrusted scripts**: never run a downloaded script that does `chmod -R 777 /` or similar without reading it first.
- **Kubernetes `fsGroup`**: when set, Kubernetes recursively `chown`s/`chmod`s mounted volumes to that group on pod startup — for very large volumes, this can cause slow pod startup ("fsGroup change policy" was introduced to address this).

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Permission Basics

**Objective:** Practice reading, setting, and interpreting permission bits.

**Steps:**
```bash
mkdir -p ~/labs/module04 && cd ~/labs/module04
touch app.js config.json secret.env script.sh
ls -l

chmod 644 app.js config.json
chmod 600 secret.env
chmod 755 script.sh

ls -l
stat -c '%a %n' *
```

**Expected Output:** `script.sh` shows `-rwxr-xr-x`; `secret.env` shows `-rw-------`; `app.js`/`config.json` show `-rw-r--r--`. `stat -c '%a %n'` confirms `755`, `600`, `644`, `644`.

**Troubleshooting:** If newly created files don't match expected defaults, check `umask` — run `umask` to see your current value.

---

### Lab 2 (Intermediate): Ownership, Groups, and Shared Directories

**Objective:** Simulate a shared deploy directory with SGID.

**Steps:**
```bash
# (run with sudo where needed; if no sudo access, simulate conceptually)
sudo groupadd deployers 2>/dev/null
sudo useradd -m -G deployers alice 2>/dev/null
sudo useradd -m -G deployers bob 2>/dev/null

sudo mkdir -p /srv/shared-app
sudo chown root:deployers /srv/shared-app
sudo chmod 2775 /srv/shared-app   # SGID + rwxrwxr-x

ls -ld /srv/shared-app
# drwxrwsr-x ... root deployers ... /srv/shared-app   <- note the 's'

# As alice, create a file - it should inherit group "deployers"
sudo -u alice touch /srv/shared-app/alice-file.txt
ls -l /srv/shared-app
```

**Expected Output:** `ls -ld` shows `s` in the group execute position (SGID set). The file created by `alice` is owned by group `deployers` (not `alice`'s primary group), demonstrating SGID inheritance.

**Troubleshooting:** If `useradd`/`groupadd` require permissions you don't have (e.g., on a shared training environment), this lab is best done on a personal EC2/VM where you have root access.

---

### Lab 3 (Advanced): Diagnose and Fix a Container Permission Problem

**Objective:** Reproduce and fix a classic Docker bind-mount permission mismatch.

**Steps:**
```bash
mkdir -p ~/labs/module04/data
cd ~/labs/module04

# Run a container as a non-root user (UID 1000) writing to a bind mount
docker run --rm -v "$(pwd)/data:/data" node:20-alpine sh -c "id && touch /data/from-container.txt && ls -la /data"

# Check ownership on the HOST
ls -la data/
# from-container.txt is likely owned by root (since node:alpine default user is root)

# Now run as a specific non-root UID matching your host user
docker run --rm -u $(id -u):$(id -g) -v "$(pwd)/data:/data" node:20-alpine sh -c "id && touch /data/from-nonroot.txt && ls -la /data"

ls -la data/
```

**Expected Output:** The first file (`from-container.txt`) is owned by `root` (or UID 0) on the host because the container ran as root by default. The second file (`from-nonroot.txt`) is owned by your host user because `-u $(id -u):$(id -g)` matched the container process's UID/GID to yours.

**Troubleshooting:** If Docker isn't available, this lab can be done conceptually by reasoning through `id` output and `/etc/passwd` lookups — the key lesson is that **UID numbers, not names, determine ownership**, and mismatches between container and host UIDs are a frequent source of "permission denied" on bind-mounted volumes.

---

## 15. Mini Assignments

1. Calculate the octal representation of `rwxr-x---` and explain what each digit means.
2. Write the `chmod` command (symbolic notation) to add write permission for the group and remove all permissions for others on `report.csv`.
3. Explain why `chmod 777` on an `.env` file is dangerous, in terms of who could read it on a shared server.
4. Research and write down the Kubernetes `securityContext` YAML fields equivalent to `chmod 600`, `chown 1000:1000`, and running as non-root.

---

## 16. Quiz Questions

1. **What does `chmod 750 file` set, in symbolic notation?**
   <details><summary>Answer</summary>`rwxr-x---` — owner: read/write/execute, group: read/execute, other: nothing.</details>

2. **Why does SSH refuse to use a private key with permissions `644`?**
   <details><summary>Answer</summary>`644` allows the group and others to read the private key, which would let other local users impersonate the key's owner — SSH enforces that private keys must not be group/world-readable (typically requires `600` or `400`).</details>

3. **What does the SGID bit do when set on a directory?**
   <details><summary>Answer</summary>New files/directories created inside inherit the parent directory's group ownership, rather than the creating user's primary group — useful for shared team directories.</details>

4. **If a file has permissions `rw-------` but you can't read it even as the owner, what else might be wrong?**
   <details><summary>Answer</summary>You may lack execute (traverse) permission on one of the parent directories in the path, preventing access to the file regardless of its own permissions.</details>

5. **Why is `umask 022` the common default, and what does it produce for new files and directories?**
   <details><summary>Answer</summary>`022` removes write permission for group and other from the default 666/777, producing 644 for files (rw-r--r--) and 755 for directories (rwxr-xr-x) — readable by everyone but writable only by the owner.</details>

---

## 17. Interview Questions

1. **Q: Explain the Linux permission model and how the kernel decides whether a process can access a file.**
   **A:** Each file has an owner (UID), group (GID), and three permission triads (owner/group/other), each with read/write/execute bits. When a process attempts an operation, the kernel checks: if the process's effective UID matches the file's owner, owner permissions apply; else if the process's GID (or supplementary groups) matches the file's group, group permissions apply; otherwise, "other" permissions apply. Root (UID 0) bypasses these checks (subject to capabilities/LSMs like SELinux/AppArmor).

2. **Q: Why is it considered a security best practice to run Docker containers as a non-root user, and how do you implement it?**
   **A:** By default, processes inside a container run as root (UID 0), which is the same root namespace-wise as on the host in older Docker configurations (without user namespace remapping) — if an attacker achieves container breakout via a kernel vulnerability or misconfiguration (e.g., mounted Docker socket, `--privileged`), root inside the container can mean significant host access. Implementation: in the Dockerfile, create a dedicated user/group (`RUN addgroup -S app && adduser -S app -G app`), `chown` necessary directories, and add `USER app` before `CMD`/`ENTRYPOINT`.

3. **Q: What's the difference between `chmod 644` and `chmod 600` for a file, and when would you use each?**
   **A:** `644` (`rw-r--r--`) allows the owner to read/write and everyone else to read — appropriate for non-sensitive config files, static assets, public documentation. `600` (`rw-------`) restricts access to the owner only — required for files containing secrets: `.env` files, private SSH keys, TLS private keys, database credentials.

4. **Q: How would you find all SUID binaries on a system, and why is this relevant to security audits?**
   **A:** `find / -perm -4000 -type f 2>/dev/null`. SUID binaries run with the file owner's privileges (often root) regardless of who executes them. Unexpected or custom SUID binaries are common privilege-escalation vectors — if a SUID-root binary has a vulnerability (e.g., a bug allowing arbitrary file read/write or command execution), any local user can exploit it to gain root.

5. **Q: A pod in Kubernetes fails to start with "Error: container has runAsNonRoot and image will run as root." How do you fix it, and what's happening at the Linux level?**
   **A:** The pod's `securityContext.runAsNonRoot: true` requires the container process to run as a non-zero UID, but the image's default user (often UID 0/root, set via the Dockerfile's default or missing `USER` directive) is root. Fix: either rebuild the image with a `USER` directive setting a non-root UID, or explicitly set `securityContext.runAsUser: <non-zero-UID>` in the pod spec to override the image default — Kubernetes will then start the container process with that UID via the container runtime, which the kernel enforces identically to any other process's UID.

---

## 18. Advanced Topics

- **Linux Capabilities**: Fine-grained privileges that can be granted to non-root processes instead of full root (`CAP_NET_BIND_SERVICE`, `CAP_SYS_ADMIN`, etc.) — `setcap`/`getcap`, and Docker's `--cap-add`/`--cap-drop`.
- **User namespaces**: Map container UID 0 (root) to an unprivileged UID on the host (`--userns-remap` in Docker) — significantly reduces container escape impact.
- **SELinux/AppArmor**: Mandatory Access Control (MAC) systems that enforce policies *beyond* traditional permissions — even root can be restricted (covered in Module 13).
- **`sudo` configuration (`/etc/sudoers`, `visudo`)**: Fine-grained delegation of root privileges to specific users for specific commands — preview for Module 05.
- **Immutable files**: `chattr +i file` — prevents even root from modifying/deleting a file until the attribute is removed (`lsattr` to view).

---

## 19. Summary

- Permissions are owner/group/other × read/write/execute, represented in symbolic (`rwxr-xr-x`) or octal (`755`) notation.
- Directories need **execute** permission to be traversed — a common source of confusing "permission denied" errors.
- `chmod`/`chown`/`chgrp` manage permissions and ownership; `umask` sets defaults for new files.
- Special bits (SUID, SGID, sticky) have specific, powerful (and sometimes dangerous) effects.
- ACLs (`setfacl`/`getfacl`) provide finer-grained access control beyond the basic triad.

**Connects To:**
- **Docker** → Container processes run as a UID; Dockerfile `USER` directive and bind-mount UID matching are direct applications of this module (Module 16).
- **Kubernetes** → `securityContext` (runAsUser, fsGroup, runAsNonRoot, capabilities) is this module expressed as YAML (Module 17).
- **AWS** → IAM is a *different* permission system (policy-based, not UID-based) but EC2 instance file permissions (e.g., `.pem` keys must be `400`/`600`) follow these exact rules (Module 18).
- **Production Ops** → Securing `.env`, SSH keys, and log files correctly is a daily responsibility (Module 20).

**Previous module:** [Module 03 — File Operations](../module-03-file-operations/README.md) | **Next module:** [Module 05 — Users and Groups](../module-05-users-and-groups/README.md)
