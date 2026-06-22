# Module 05: Users and Groups

> **Module focus:** User/group management, `/etc/passwd` & `/etc/shadow`, `sudo`, service accounts, and how this maps to container users, Kubernetes RBAC, and AWS IAM.

---

## 1. Introduction

Linux is a **multi-user system at its core** — even a single-user cloud VM has dozens of system users (`www-data`, `systemd-journal`, `sshd`, `nobody`, etc.) running different services in isolation. Understanding users and groups is essential for: setting up deploy accounts, configuring `sudo` access correctly, running services securely, and understanding container/Kubernetes user models.

---

## 2. Why This Topic Matters

- **Every server needs a non-root deploy user** — running everything as `root` is a major security risk and a common interview red flag.
- **`sudo` misconfiguration** is a leading cause of both security breaches (overly broad sudo) and operational friction (too restrictive).
- **Service accounts** (`www-data`, `node`, `postgres`) run with minimal privileges — Docker/Kubernetes follow the same pattern.
- **CI/CD systems** often run as a dedicated service account with SSH key-based, passwordless access to deploy servers.
- **AWS IAM users/roles** are conceptually similar (identity + permission set) even though implemented completely differently — interviewers often probe whether you understand the *parallel*.

---

## 3. Theory

### 3.1 Users and UIDs

Every user has a numeric **UID (User ID)**. Ranges (Debian/Ubuntu convention):

| UID Range | Purpose |
|---|---|
| 0 | `root` — superuser, bypasses permission checks |
| 1-999 | System/service accounts (created by packages: `www-data`, `sshd`, `mysql`) |
| 1000+ | Regular human users (first user created during install gets 1000) |

### 3.2 Groups and GIDs

Groups allow permission sharing among multiple users. Each user has:
- A **primary group** (in `/etc/passwd`, used for new file creation)
- Zero or more **supplementary groups** (in `/etc/group`, e.g., `docker`, `sudo`)

```bash
groups            # show your groups
id                 # show UID, GID, and all group memberships
```

### 3.3 Key Files

| File | Contents | Permissions |
|---|---|---|
| `/etc/passwd` | User account info: username, UID, GID, home dir, shell | World-readable (`644`) |
| `/etc/shadow` | Encrypted passwords, password aging | Root-only (`640`/`600`) |
| `/etc/group` | Group definitions and memberships | World-readable |
| `/etc/sudoers` | Who can run commands as root/other users | `440`, edit only via `visudo` |

```bash
# /etc/passwd format:
# username:x:UID:GID:GECOS(comment):home_dir:shell
deploy:x:1001:1001:Deploy User:/home/deploy:/bin/bash

# /etc/group format:
# groupname:x:GID:member_users
docker:x:999:deploy,nikhil
```

The `x` in `/etc/passwd` means the password hash is stored in `/etc/shadow` (shadow passwords) — historically `/etc/passwd` stored hashes directly, but since it's world-readable, hashes were moved to `/etc/shadow`.

---

## 4. Internal Working

### 4.1 How `sudo` Works

```mermaid
sequenceDiagram
    participant U as User (nikhil)
    participant Sudo as sudo binary (SUID root)
    participant Sudoers as /etc/sudoers
    participant Kernel
    participant Cmd as Target Command (e.g. systemctl)

    U->>Sudo: sudo systemctl restart nginx
    Sudo->>U: prompt for password (if not cached)
    U->>Sudo: enters password
    Sudo->>Sudoers: check if nikhil is allowed to run this command as root
    Sudoers-->>Sudo: ALLOW (nikhil ALL=(ALL) ALL)
    Sudo->>Kernel: setuid(0) - elevate to root
    Kernel-->>Sudo: now running as UID 0
    Sudo->>Cmd: execve("systemctl restart nginx")
    Cmd->>Kernel: runs with root privileges
```

`sudo` itself is a **SUID-root binary** — it always runs with root privileges, then checks `/etc/sudoers` (or `/etc/sudoers.d/*`) to decide whether to grant the requesting user's command, then `setuid(0)` before executing the target command. This is why `/etc/sudoers` syntax errors can lock you out of `sudo` entirely (always edit with `visudo`, which validates syntax).

### 4.2 Authentication Flow (PAM)

Linux uses **PAM (Pluggable Authentication Modules)** for login/sudo/su authentication — a flexible framework allowing password checks, account lockout policies, MFA, LDAP/AD integration, etc., without changing each application.

```mermaid
flowchart LR
    A["sshd / sudo / login"] --> B["PAM Stack<br/>(/etc/pam.d/*)"]
    B --> C["pam_unix.so<br/>(checks /etc/shadow)"]
    B --> D["pam_google_authenticator<br/>(MFA, optional)"]
    B --> E["pam_ldap.so<br/>(enterprise AD/LDAP, optional)"]
```

---

## 5. Visual Diagrams

### 5.1 User/Group Relationship

```mermaid
flowchart TB
    ROOT["root (UID 0)"]
    subgraph SystemAccounts["System Service Accounts (UID 1-999)"]
        WWW["www-data (nginx)"]
        NODE_SVC["node-app (systemd service user)"]
        SSHD["sshd"]
    end
    subgraph HumanUsers["Human Users (UID 1000+)"]
        NIKHIL["nikhil (UID 1000)"]
        DEPLOY["deploy (UID 1001)"]
    end
    subgraph Groups["Groups"]
        SUDO_GRP["sudo / wheel"]
        DOCKER_GRP["docker"]
        DEVS["developers"]
    end

    NIKHIL -->|member of| SUDO_GRP
    NIKHIL -->|member of| DOCKER_GRP
    DEPLOY -->|member of| DOCKER_GRP
    DEPLOY -->|member of| DEVS
```

### 5.2 Cloud IAM vs Linux Users — Conceptual Parallel

```mermaid
flowchart LR
    subgraph Linux["Linux"]
        L1["User (UID)"]
        L2["Group (GID)"]
        L3["sudoers (permissions)"]
        L4["File permissions (rwx)"]
    end
    subgraph AWS["AWS IAM"]
        A1["IAM User / Role"]
        A2["IAM Group"]
        A3["IAM Policy (JSON)"]
        A4["Resource-based policy"]
    end
    L1 -.conceptually similar to.-> A1
    L2 -.conceptually similar to.-> A2
    L3 -.conceptually similar to.-> A3
    L4 -.conceptually similar to.-> A4
```

**Important nuance:** These are *conceptually* parallel (identity + permission grants) but technically very different — Linux permissions are DAC (discretionary, owner-controlled), IAM is policy-based with explicit allow/deny evaluation. Don't conflate them in an interview, but DO mention you understand both models.

---

## 6. Detailed Explanations

### 6.1 Creating Users for Different Purposes

```bash
# Human user (interactive login, home directory, bash shell)
sudo useradd -m -s /bin/bash -G sudo,docker deploy
sudo passwd deploy

# Service account (no login, no home directory needed)
sudo useradd -r -s /usr/sbin/nologin appsvc
```

| Flag | Meaning |
|---|---|
| `-m` | Create home directory |
| `-s` | Set login shell |
| `-G` | Supplementary groups (comma-separated) |
| `-r` | System account (UID < 1000, no aging) |
| `-d` | Custom home directory path |
| `-u` | Specify UID explicitly (important for matching container UIDs!) |

### 6.2 `su` vs `sudo`

- `su - username` — **switch user** entirely (starts a new login shell as that user); requires the **target user's** password.
- `sudo command` — run a **single command** as another user (default: root); requires the **invoking user's own** password (by default), and is logged (`/var/log/auth.log`).

`sudo` is strongly preferred in production: it's auditable (who ran what, when), granular (can restrict to specific commands), and doesn't require sharing the root password.

### 6.3 `/etc/sudoers` Syntax

```
# User_Alias / Cmnd_Alias for organization
Cmnd_Alias DEPLOY_CMDS = /usr/bin/systemctl restart myapp, /usr/bin/systemctl status myapp

# user  host = (runas_user) commands
deploy  ALL = (root) NOPASSWD: DEPLOY_CMDS
nikhil  ALL=(ALL:ALL) ALL
```

`NOPASSWD` is common for CI/CD service accounts that need to run specific deploy commands without interactive password prompts — but should be scoped to **specific commands**, never `ALL`.

---

## 7. Command Syntax

```bash
useradd [OPTIONS] USERNAME
usermod [OPTIONS] USERNAME
userdel [OPTIONS] USERNAME
groupadd [OPTIONS] GROUPNAME
groupdel GROUPNAME
passwd [USERNAME]
su [-] [USERNAME]
sudo [OPTIONS] COMMAND
visudo
id [USERNAME]
groups [USERNAME]
who
w
last
```

---

## 8. Command Breakdown

### `useradd` / `adduser`

| What it does | Creates a new user account |
|---|---|
| **Syntax** | `useradd [OPTIONS] USERNAME` (low-level, Debian/Ubuntu also has the friendlier `adduser`) |
| **Options** | `-m` create home dir; `-s SHELL`; `-G groups`; `-r` system account; `-u UID`; `-d HOME_DIR`; `-c COMMENT` |
| **Examples** | `sudo useradd -m -s /bin/bash -G docker,sudo deploy`; `sudo useradd -r -s /usr/sbin/nologin -d /var/lib/myapp myappsvc` |
| **Production use case** | Creating a dedicated `deploy` user for CI/CD with limited `sudo` rights, separate from personal accounts |
| **Troubleshooting** | "useradd: command not found" on minimal containers — use `adduser` (Alpine's busybox) with different syntax (`adduser -D -s /bin/sh appuser`) |

### `usermod`

| What it does | Modifies an existing user account |
|---|---|
| **Syntax** | `usermod [OPTIONS] USERNAME` |
| **Options** | `-aG group` **append** to supplementary groups (without `-a`, `-G` *replaces* all groups — a common mistake!); `-s` change shell; `-L`/`-U` lock/unlock account; `-d` change home directory |
| **Examples** | `sudo usermod -aG docker nikhil` (add to docker group, keep existing groups); `sudo usermod -L baduser` (lock account) |
| **Production use case** | Adding a user to the `docker` group so they can run `docker` without `sudo` (note: this is equivalent to root access — see security section) |
| **Troubleshooting** | After `usermod -aG`, the user must **log out and back in** (or run `newgrp docker`) for group membership to take effect in their current shell |

### `userdel`

| What it does | Deletes a user account |
|---|---|
| **Syntax** | `userdel [-r] USERNAME` |
| **Options** | `-r` also remove home directory and mail spool |
| **Examples** | `sudo userdel -r olduser` |
| **Production use case** | Offboarding — removing access when an employee leaves; always check for files owned by that UID afterward (`find / -uid 1005`) since `userdel` doesn't reassign ownership |

### `groupadd` / `groupdel`

| What it does | Creates/deletes groups |
|---|---|
| **Syntax** | `groupadd [OPTIONS] GROUPNAME`; `groupdel GROUPNAME` |
| **Examples** | `sudo groupadd deployers`; `sudo groupdel oldteam` |
| **Production use case** | Creating a `monitoring` group with read access to multiple apps' log directories |

### `passwd`

| What it does | Sets/changes a user's password |
|---|---|
| **Syntax** | `passwd [USERNAME]` (no argument = change your own password) |
| **Options** | `-l` lock account; `-u` unlock; `-e` expire immediately (force change at next login); `-S` show status |
| **Examples** | `sudo passwd deploy`; `sudo passwd -l olduser` |
| **Production use case** | Many production servers **disable password auth entirely** for SSH (key-based only) and even `sudo passwd -l` all human accounts to prevent password-based login as a defense-in-depth measure |

### `su`

| What it does | Switches to another user (starts a new shell as them) |
|---|---|
| **Syntax** | `su [-] [USERNAME]` |
| **Options** | `-` (or `-l`) start a login shell (loads target user's environment/profile); without `-`, keeps current environment |
| **Examples** | `su - postgres` (become postgres user with their environment, common for DB admin); `su -c "command" username` |
| **Production use case** | `sudo su - postgres -c "psql"` — common pattern to run DB commands as the database's service user |
| **Troubleshooting** | `su` requires the **target** user's password (unlike `sudo`); `sudo su -` is a common (if slightly redundant) way to get a root shell using your own password |

### `sudo`

| What it does | Executes a command as another user (default: root), based on `/etc/sudoers` rules |
|---|---|
| **Syntax** | `sudo [OPTIONS] COMMAND` |
| **Options** | `-u USER` run as a specific user (not just root); `-i` simulate initial login as target user; `-l` list allowed commands for current user; `-k` invalidate cached credentials |
| **Examples** | `sudo systemctl restart nginx`; `sudo -u postgres psql`; `sudo -l` (see what you're allowed to run) |
| **Production use case** | All administrative actions on production servers should go through `sudo` for audit logging (`/var/log/auth.log` records every `sudo` invocation with the username and command) |
| **Troubleshooting** | "user is not in the sudoers file. This incident will be reported" → user needs to be added to `sudo`/`wheel` group or `/etc/sudoers.d/`; never edit `/etc/sudoers` directly with a regular editor — always `visudo` |

### `visudo`

| What it does | Safely edits `/etc/sudoers` (or files in `/etc/sudoers.d/`) with syntax validation |
|---|---|
| **Syntax** | `sudo visudo` (or `sudo visudo -f /etc/sudoers.d/myapp` for a custom file) |
| **Production use case** | Granting a CI/CD deploy user passwordless access to specific commands: create `/etc/sudoers.d/deploy` containing `deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart myapp, /usr/bin/systemctl restart nginx` |
| **Troubleshooting** | A syntax error directly edited into `/etc/sudoers` (bypassing `visudo`) can break `sudo` for **everyone**, including root — recovery requires single-user mode or root console access. `visudo` prevents saving invalid syntax |

### `id`, `groups`, `who`, `w`, `last`

| What it does | `id`: show UID/GID/groups for a user; `groups`: list group memberships; `who`/`w`: show logged-in users; `last`: show login history |
|---|---|
| **Syntax** | `id [USERNAME]`; `groups [USERNAME]`; `who`; `w`; `last [USERNAME]` |
| **Examples** | `id deploy` → `uid=1001(deploy) gid=1001(deploy) groups=1001(deploy),999(docker)`; `last -5` (last 5 logins); `w` (who's logged in and what they're running) |
| **Production use case** | `id` is the fastest way to debug "why doesn't my container/process have permission to X" — check its UID/GID against the target file's ownership; `last` is used during security incident investigation to check for unauthorized logins |
| **Troubleshooting** | If `id` shows a numeric UID with no name (`uid=1000`), that UID has no entry in `/etc/passwd` — common in containers where the host UID doesn't map to a named user inside |

---

## 9. Real-World Examples

```bash
# Set up a deploy user for a Node.js application server
sudo useradd -m -s /bin/bash -G docker deploy
sudo passwd deploy   # set a strong password (or skip and use SSH keys only)

# Set up SSH key access for the deploy user (passwordless deploys from CI)
sudo mkdir -p /home/deploy/.ssh
sudo cp ~/.ssh/authorized_keys /home/deploy/.ssh/
sudo chown -R deploy:deploy /home/deploy/.ssh
sudo chmod 700 /home/deploy/.ssh
sudo chmod 600 /home/deploy/.ssh/authorized_keys

# Grant deploy user passwordless sudo for specific service management commands only
sudo visudo -f /etc/sudoers.d/deploy
# Add this line:
# deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart myapp, /usr/bin/systemctl status myapp, /usr/bin/systemctl reload nginx

# Check what deploy user can run
sudo -l -U deploy

# Investigate who's logged in and recent login history (incident response)
who
w
last -10
```

---

## 10. Production Use Cases

1. **CI/CD deploy users**: A dedicated `deploy` (or `ci`/`github-runner`) user with SSH key auth and narrowly-scoped passwordless `sudo` for restarting specific services — never the CI's own credentials having full root.
2. **Service isolation**: Each major service (Nginx as `www-data`, PostgreSQL as `postgres`, your Node app as `nodeapp`) runs as its own user — a compromise of one service doesn't automatically grant access to others' files.
3. **The `docker` group risk**: Adding a user to the `docker` group is **equivalent to giving them root** (they can mount the host filesystem via a container) — many security-conscious organizations require `sudo docker` instead, with audit logging.
4. **Audit trails**: `/var/log/auth.log` (Debian/Ubuntu) or `/var/log/secure` (RHEL/CentOS) record every `sudo`, `su`, and SSH login — essential for security investigations and compliance (SOC2, etc.).
5. **AWS EC2 default users**: AMIs come with a default user (`ubuntu` for Ubuntu AMIs, `ec2-user` for Amazon Linux) that has passwordless `sudo` and SSH key-only login — understanding this is essential for Module 18.

---

## 11. Common Mistakes

1. **`usermod -G` without `-a`** — replaces ALL supplementary groups instead of adding one, accidentally removing existing access (e.g., removing someone from `sudo` while trying to add them to `docker`).
2. **Editing `/etc/sudoers` directly** instead of `visudo` — a syntax error can lock out all sudo access.
3. **Adding users to the `docker` group thinking it's "safer than sudo"** — it's not; it's root-equivalent.
4. **Forgetting to log out/in after group changes** — `groups` in the current shell won't reflect new memberships until a new session.
5. **Using `root` for application processes** "because it's easier" — violates least privilege; if the app is compromised, so is the whole system.
6. **Not removing leftover files when deleting users** (`userdel` without `-r`, or files outside the home directory) — orphaned UIDs in `find / -nouser` output.

---

## 12. Best Practices

- Use **named, dedicated service accounts** for each application/service — never share accounts.
- Use **`sudo` with narrowly-scoped `/etc/sudoers.d/` entries** rather than broad `ALL=(ALL) ALL` for automation accounts.
- **Disable SSH password authentication**; use key-based auth only (Module 12).
- **Lock unused/default accounts**: `sudo passwd -l <account>`.
- Regularly audit: `cat /etc/passwd | awk -F: '$3 >= 1000 {print $1}'` (list human users), `getent group sudo` (who has sudo), `find / -nouser -o -nogroup 2>/dev/null` (orphaned files).
- Document the purpose of every non-default user/group in your infrastructure-as-code or runbooks.

---

## 13. Security Considerations

- **The `docker` group = root equivalence**: `docker run -v /:/host -it alpine chroot /host` from inside the `docker` group gives full host root access. Treat `docker` group membership as a sudo grant.
- **`/etc/shadow` permissions**: must remain `640` or `600`, owned by `root:shadow` — if it becomes world-readable, password hashes can be cracked offline.
- **Password aging policies** (`chage` command): enforce rotation for accounts that must use passwords.
- **MFA for `sudo`**: PAM modules (`pam_google_authenticator`) can require a TOTP code for `sudo`, in addition to SSH key auth for login — defense in depth for highly sensitive servers.
- **Audit `NOPASSWD` entries** in `/etc/sudoers.d/` regularly — each one is a potential bypass if that account's SSH key is compromised.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): User and Group Basics

**Objective:** Create users/groups and inspect identity information.

**Steps:**
```bash
sudo groupadd webteam
sudo useradd -m -s /bin/bash -G webteam alice
sudo useradd -m -s /bin/bash -G webteam bob

id alice
groups alice
cat /etc/passwd | grep -E "alice|bob"
cat /etc/group | grep webteam
```

**Expected Output:** `id alice` shows alice's UID, primary GID, and `webteam` in supplementary groups; `/etc/group` shows `webteam:x:<gid>:alice,bob`.

**Troubleshooting:** If `useradd` isn't found, you may be on a minimal container — try `adduser` (BusyBox syntax differs: `adduser -D -G webteam alice`).

---

### Lab 2 (Intermediate): Configure Scoped `sudo` for a Deploy User

**Objective:** Set up a deploy user with passwordless, narrowly-scoped sudo access.

**Steps:**
```bash
sudo useradd -m -s /bin/bash deploy
sudo passwd deploy   # set a password for testing su

# Create a scoped sudoers file
sudo visudo -f /etc/sudoers.d/deploy
```
Add this content in the editor that opens:
```
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl status nginx, /usr/bin/systemctl restart nginx
```
Save and exit, then test:
```bash
sudo -u deploy sudo -l
sudo -u deploy sudo systemctl status nginx
sudo -u deploy sudo systemctl restart sshd   # should be DENIED
```

**Expected Output:** `sudo -l` for deploy shows only the two allowed commands. Restarting `nginx` succeeds without a password prompt; restarting `sshd` is denied ("Sorry, user deploy is not allowed to execute...").

**Troubleshooting:** If `visudo` reports a syntax error, it won't save — re-check the line for typos. If nginx isn't installed, substitute any installed service for testing (e.g., `cron`).

---

### Lab 3 (Advanced): Investigate a Multi-User Permission Scenario

**Objective:** Diagnose a realistic "deploy user can't restart the app" scenario.

**Steps:**
```bash
# Setup: app owned by appuser, deploy user needs to manage it
sudo useradd -r -s /usr/sbin/nologin appuser
sudo mkdir -p /opt/demo-app
sudo chown -R appuser:appuser /opt/demo-app
echo 'console.log("running")' | sudo tee /opt/demo-app/server.js > /dev/null

# Create a fake systemd-style service file for inspection (won't actually run without systemd)
sudo tee /etc/systemd/system/demo-app.service > /dev/null << 'EOF'
[Unit]
Description=Demo App
[Service]
User=appuser
ExecStart=/usr/bin/node /opt/demo-app/server.js
[Install]
WantedBy=multi-user.target
EOF

# As "deploy" user, try to read/edit the app file directly (should fail)
sudo -u deploy cat /opt/demo-app/server.js   # Permission denied (appuser-owned, 644 by default may still allow read)
sudo -u deploy bash -c "echo 'test' >> /opt/demo-app/server.js"   # Permission denied (no write access)

# Diagnose
ls -la /opt/demo-app
id deploy
id appuser

# Fix: add deploy to a shared group with write access (rather than chmod 777!)
sudo groupadd appdevs
sudo usermod -aG appdevs deploy
sudo usermod -aG appdevs appuser
sudo chgrp -R appdevs /opt/demo-app
sudo chmod -R g+w /opt/demo-app

# deploy needs a new shell/session for group changes - simulate with sg
sudo -u deploy sg appdevs -c "echo '// updated' >> /opt/demo-app/server.js"
cat /opt/demo-app/server.js
```

**Expected Output:** Initial write attempt fails with "Permission denied." After creating the shared `appdevs` group, adding both users, and `chgrp -R` + `chmod g+w`, the write succeeds (using `sg appdevs` to apply the new group within the same session without logging out).

**Troubleshooting:** `sg groupname -c "command"` runs a command with an additional group applied in the current session — useful for testing group changes without a full re-login. In real systemd setups, you'd also need `sudo systemctl daemon-reload` after creating/editing unit files (Module 10).

---

## 15. Mini Assignments

1. List all users on your system with UID >= 1000 using `awk` and `/etc/passwd`.
2. Write the `usermod` command to add user `bob` to the `docker` and `sudo` groups WITHOUT removing his existing groups.
3. Explain the security difference between `sudo systemctl restart nginx` and being a member of the `docker` group.
4. Write a `/etc/sudoers.d/` entry granting user `ci-runner` passwordless permission to run `/usr/bin/docker compose up -d` and `/usr/bin/docker compose down`, but nothing else.

---

## 16. Quiz Questions

1. **What's stored in `/etc/shadow` that isn't in `/etc/passwd`, and why was it separated?**
   <details><summary>Answer</summary>Encrypted password hashes and password aging info. It was separated because `/etc/passwd` must remain world-readable (many tools rely on reading usernames/UIDs), but password hashes shouldn't be readable by all users (offline cracking risk).</details>

2. **What's the difference between `usermod -G docker bob` and `usermod -aG docker bob`?**
   <details><summary>Answer</summary>`-G docker` REPLACES bob's entire supplementary group list with just `docker`, removing him from any other groups. `-aG docker` APPENDS `docker` to his existing groups.</details>

3. **Why must `/etc/sudoers` be edited with `visudo`?**
   <details><summary>Answer</summary>`visudo` validates syntax before saving — a broken `/etc/sudoers` file (from direct editing) can disable `sudo` entirely for all users, including root, requiring recovery via single-user mode.</details>

4. **Why is membership in the `docker` group considered equivalent to root access?**
   <details><summary>Answer</summary>Members of the `docker` group can run containers with arbitrary host filesystem mounts and capabilities (e.g., `-v /:/host --privileged`), allowing full read/write access to the host filesystem and effectively root-level control.</details>

5. **What does `su - postgres` do differently from `su postgres` (without the dash)?**
   <details><summary>Answer</summary>`su - postgres` starts a full login shell as `postgres`, loading their environment variables, home directory, and shell profile. `su postgres` (no dash) switches the user ID but retains the current shell's environment, which can cause unexpected `PATH`/`HOME` issues.</details>

---

## 17. Interview Questions

1. **Q: Walk me through how you'd set up server access for a new team member joining the DevOps team.**
   **A:** Create a named user account (`useradd -m -s /bin/bash username`), add them to appropriate groups (e.g., `sudo` for admin tasks, `docker` if needed — noting the security implications), set up their SSH public key in `~/.ssh/authorized_keys` with correct permissions (700/600), disable password login for SSH, and scope their `sudo` access via `/etc/sudoers.d/` to only what's necessary for their role. Document the change for audit purposes.

2. **Q: What's the difference between `su` and `sudo`, and why is `sudo` generally preferred in production environments?**
   **A:** `su` switches to another user's full session, requiring that user's password — typically used for shared accounts like `su - postgres`. `sudo` runs a single command with elevated privileges, requires the *invoking* user's own password (so no shared root password needed), is fully auditable per-user via `/var/log/auth.log`, and can be scoped to specific commands via `/etc/sudoers`. This makes `sudo` better for accountability and least-privilege access in teams.

3. **Q: Your CI/CD pipeline needs to SSH into a production server and restart a systemd service. How would you configure this securely?**
   **A:** Create a dedicated, unprivileged service account (e.g., `ci-deploy`) with no password (lock it: `passwd -l`), set up SSH key-based authentication only (the CI system holds the private key as a secret), and grant a narrowly-scoped `NOPASSWD` sudo rule in `/etc/sudoers.d/ci-deploy` for only the specific `systemctl restart <service>` and `systemctl status <service>` commands needed — never `ALL`. Rotate the SSH key periodically and monitor `/var/log/auth.log` for unexpected usage.

4. **Q: How does the Linux user/group/permission model relate to (but differ from) AWS IAM?**
   **A:** Both involve identities (Linux users vs IAM users/roles) and permission grants (Linux group membership + file permissions vs IAM policies). However, Linux uses Discretionary Access Control — the resource owner decides permissions, and root bypasses checks entirely. AWS IAM is policy-based with explicit allow/deny statements evaluated against actions/resources, with no single "root bypasses everything" concept at the API level (though the AWS account root user has special status). They're separate systems: an EC2 instance's OS-level users are independent of the IAM role attached to that instance (though an IAM role can grant the instance's processes AWS API permissions via the instance metadata service).

5. **Q: A developer says "I just added myself to the `docker` group so I don't need `sudo` anymore for Docker commands — that's more secure, right?"  How do you respond?**
   **A:** Actually, it's the opposite — being in the `docker` group is functionally equivalent to having passwordless root access, because any container can be run with host filesystem mounts and elevated capabilities, allowing full host control. Using `sudo docker ...` is arguably *more* secure because it requires explicit privilege escalation each time and is logged in `/var/log/auth.log`, creating an audit trail, whereas `docker` group membership grants silent, unaudited root-equivalent access.

---

## 18. Advanced Topics

- **`chage`**: Password aging policy management (`chage -l username`, force password expiry).
- **PAM modules deep dive**: `/etc/pam.d/sshd`, `/etc/pam.d/sudo` — how MFA, account lockout (`pam_tally2`/`pam_faillock`), and LDAP integration plug in.
- **LDAP/Active Directory integration**: `sssd` for centralized identity management across a fleet — common in enterprise environments.
- **User namespaces (`/etc/subuid`, `/etc/subgid`)**: How "rootless" Docker/Podman map container root to unprivileged host UIDs.
- **Kubernetes RBAC vs Linux users**: `ServiceAccount`, `Role`, `RoleBinding` are Kubernetes' own identity/permission system, separate from (but sometimes mapped to) the underlying node's Linux users.

---

## 19. Summary

- Linux users (UID) and groups (GID) are defined in `/etc/passwd` and `/etc/group`; password hashes live in `/etc/shadow`.
- `sudo` (preferred) and `su` both enable privilege escalation with different audit/usability trade-offs.
- Always create dedicated, minimally-privileged accounts for services and automation — never run everything as root.
- The `docker` group grants root-equivalent access — treat it accordingly.
- `/etc/sudoers` (edited via `visudo`) lets you grant precise, auditable command-level privileges.

**Connects To:**
- **Docker** → Container processes run as a UID that may or may not map to a named user; the `docker` group security implication is critical (Module 16).
- **Kubernetes** → `ServiceAccount`/RBAC is K8s's own identity layer, conceptually parallel but technically distinct from Linux users (Module 17).
- **AWS** → IAM users/roles vs Linux users — same conceptual shape (identity + permissions), different implementations (Module 18).
- **CI/CD** → Dedicated deploy/service accounts with scoped sudo are the standard pattern for automated deployments (Module 19).

**Previous module:** [Module 04 — Permissions](../module-04-permissions/README.md) | **Next module:** [Module 06 — Process Management](../module-06-process-management/README.md)
