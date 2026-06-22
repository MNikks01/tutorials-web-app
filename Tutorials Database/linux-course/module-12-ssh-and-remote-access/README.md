# Module 12: SSH and Remote Access

> **Module focus:** SSH internals, key-based authentication, `scp`/`rsync` for file transfer, SSH tunneling/port forwarding, and accessing AWS EC2 instances securely.

---

## 1. Introduction

SSH (Secure Shell) is how you access every remote Linux server — EC2 instances, Docker hosts, Kubernetes nodes (rarely directly, but bastion hosts), CI/CD runners. Understanding SSH key-based authentication, configuration (`~/.ssh/config`), and tunneling is essential daily-driver knowledge for any DevOps engineer.

---

## 2. Why This Topic Matters

- **Every EC2 instance you provision** is accessed via SSH (using a `.pem` key pair).
- **CI/CD deploy steps** often SSH into servers to pull new code or restart services.
- **`scp`/`rsync`** are how you transfer build artifacts, config files, backups to/from servers.
- **SSH tunneling** lets you securely access a database/internal service that isn't publicly exposed (e.g., `ssh -L 5432:localhost:5432 bastion-host`).
- **`~/.ssh/config`** turns `ssh -i ~/.ssh/mykey.pem ubuntu@ec2-1-2-3-4.compute.amazonaws.com` into `ssh myserver`.

---

## 3. Theory

### 3.1 SSH Key Pairs and Asymmetric Cryptography

```mermaid
flowchart LR
    A["Private Key<br/>(~/.ssh/id_ed25519)<br/>NEVER share - keep secret"] -.->|"mathematically<br/>related"| B["Public Key<br/>(~/.ssh/id_ed25519.pub)<br/>Safe to share -<br/>placed on servers"]

    C["Server has your<br/>PUBLIC key in<br/>~/.ssh/authorized_keys"] --> D["Server challenges client<br/>to prove it has the<br/>matching PRIVATE key"]
    D --> E["Client signs challenge<br/>with private key"]
    E --> F["Server verifies signature<br/>with public key"]
    F --> G["Authenticated -<br/>no password needed"]
```

**Critical concept**: the public key goes ON THE SERVER (`~/.ssh/authorized_keys`); the private key STAYS ON YOUR MACHINE. This is the opposite of what the names might suggest to beginners — you're not "logging in with your public key," you're proving you HOLD the private key.

### 3.2 SSH Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant Server

    Client->>Server: TCP connect to port 22
    Server->>Client: Server's host key (for verification)
    Client->>Client: Check known_hosts -<br/>"have I seen this server before?"
    alt First connection
        Client->>Client: Prompt: "trust this host?"
    end
    Client->>Server: Offer public key
    Server->>Server: Check ~/.ssh/authorized_keys<br/>for matching public key
    Server->>Client: Send challenge (random data)
    Client->>Client: Sign challenge with PRIVATE key
    Client->>Server: Send signature
    Server->>Server: Verify signature with PUBLIC key
    Server->>Client: Authentication successful
    Note over Client,Server: Encrypted session established
```

---

## 4. Internal Working

### 4.1 Key File Permissions — Why SSH Refuses "Insecure" Keys

```mermaid
flowchart TD
    A["ssh -i mykey.pem user@host"] --> B{"Check file permissions<br/>of mykey.pem"}
    B -->|"644 or world-readable"| C["REFUSE:<br/>'Permissions too open'<br/>(security: other local users<br/>could read your private key)"]
    B -->|"600 (owner read/write only)"| D["Proceed with authentication"]
```

```bash
chmod 400 mykey.pem   # or 600 - read-only for owner is the standard for .pem files
```

This is THE most common "why can't I SSH into my new EC2 instance" issue for beginners — downloaded `.pem` files often have overly permissive default permissions.

### 4.2 `~/.ssh/config` — Connection Aliases and Defaults

```
# ~/.ssh/config
Host myserver
    HostName 54.123.45.67
    User ubuntu
    IdentityFile ~/.ssh/my-ec2-key.pem
    Port 22

Host bastion
    HostName bastion.example.com
    User deploy
    IdentityFile ~/.ssh/bastion-key

Host internal-db
    HostName 10.0.1.20
    User deploy
    ProxyJump bastion          # connect via bastion host first (jump host)
    IdentityFile ~/.ssh/internal-key
```

```mermaid
flowchart LR
    A["ssh myserver"] --> B["~/.ssh/config lookup"]
    B --> C["Resolves to:<br/>ssh -i ~/.ssh/my-ec2-key.pem<br/>ubuntu@54.123.45.67"]
```

### 4.3 SSH Tunneling / Port Forwarding

```mermaid
flowchart TB
    subgraph Local["Your Laptop"]
        APP["psql / pgAdmin<br/>connects to localhost:5432"]
    end
    subgraph Tunnel["SSH Tunnel<br/>(ssh -L 5432:db-internal:5432 bastion)"]
        SSH["Encrypted SSH connection<br/>to bastion host"]
    end
    subgraph AWS["AWS VPC (private subnets)"]
        BASTION["Bastion host<br/>(public subnet)"]
        DB["RDS Database<br/>db-internal:5432<br/>(private subnet, no public IP)"]
    end
    APP --> SSH
    SSH --> BASTION
    BASTION --> DB
```

`-L LOCAL_PORT:DESTINATION_HOST:DESTINATION_PORT` — "Local port forwarding": traffic to `localhost:5432` on your machine is tunneled through SSH to `db-internal:5432` as seen FROM the bastion host. This lets you connect a local database GUI to a database that has no public access, using the bastion as a secure relay.

---

## 5. Visual Diagrams

### 5.1 `scp` vs `rsync` Decision

```mermaid
flowchart TD
    A["Need to transfer files<br/>to/from a remote server"] --> B{"One-time, small,<br/>simple transfer?"}
    B -->|Yes| C["scp - simple, like cp but over SSH"]
    B -->|No| D{"Repeated syncs,<br/>large directories,<br/>need to skip unchanged files?"}
    D -->|Yes| E["rsync - delta transfer,<br/>resumable, much more efficient"]
```

### 5.2 Jump Host / Bastion Architecture

```mermaid
flowchart LR
    YOU["Your Laptop"] -->|"SSH (public IP)"| BASTION["Bastion Host<br/>(public subnet,<br/>hardened, audited)"]
    BASTION -->|"SSH (private IP)"| APP1["App Server 1<br/>(private subnet)"]
    BASTION -->|"SSH (private IP)"| APP2["App Server 2<br/>(private subnet)"]
    BASTION -->|"SSH (private IP)"| DB["Database<br/>(private subnet)"]
```

---

## 6. Detailed Explanations

### 6.1 Generating SSH Key Pairs

```bash
ssh-keygen -t ed25519 -C "nikhil@laptop"     # modern, recommended algorithm
# or for older systems: ssh-keygen -t rsa -b 4096 -C "nikhil@laptop"

# Output:
# ~/.ssh/id_ed25519       (private key - chmod 600, NEVER share)
# ~/.ssh/id_ed25519.pub   (public key - safe to share/distribute)
```

### 6.2 Copying Your Public Key to a Server

```bash
ssh-copy-id -i ~/.ssh/id_ed25519.pub user@server      # automated
# OR manually:
cat ~/.ssh/id_ed25519.pub | ssh user@server "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

### 6.3 Connecting to AWS EC2

```bash
chmod 400 my-ec2-key.pem
ssh -i my-ec2-key.pem ubuntu@ec2-54-123-45-67.compute-1.amazonaws.com
# Default usernames: ubuntu (Ubuntu AMIs), ec2-user (Amazon Linux), admin (Debian)
```

### 6.4 `scp` Examples

```bash
scp file.txt user@server:/remote/path/             # local to remote
scp user@server:/remote/file.txt ./local/          # remote to local
scp -r ./mydir user@server:/remote/path/            # recursive (directories)
scp -i mykey.pem -P 2222 file.txt user@server:/path/  # custom key and port (-P uppercase for scp!)
```

### 6.5 `rsync` Examples

```bash
rsync -avz ./build/ user@server:/var/www/myapp/     # -a archive (preserves perms/times), -v verbose, -z compress
rsync -avz --delete ./build/ user@server:/var/www/myapp/   # --delete removes files on dest not in source (mirror)
rsync -avz --progress ./large-dataset/ user@server:/data/  # show progress
rsync -avz -e "ssh -i mykey.pem -p 2222" ./build/ user@server:/path/  # custom SSH options
```

**The critical trailing-slash distinction**: `rsync -avz ./build/ dest/` syncs the CONTENTS of `build/` into `dest/`. `rsync -avz ./build dest/` creates `dest/build/` — a very common source of confusion.

---

## 7. Command Syntax

```bash
ssh [-i KEYFILE] [-p PORT] [-L LOCAL:HOST:REMOTE] user@host
ssh-keygen -t TYPE [-b BITS] [-C COMMENT]
ssh-copy-id [-i KEYFILE.pub] user@host
scp [-i KEYFILE] [-P PORT] [-r] SOURCE DEST
rsync [-avz] [--delete] [-e SSH_COMMAND] SOURCE DEST
```

---

## 8. Command Breakdown

### `ssh`

| What it does | Securely connect to and execute commands on a remote host |
|---|---|
| **Syntax** | `ssh [OPTIONS] [user@]host [command]` |
| **Options** | `-i FILE` identity (private key) file; `-p PORT` (lowercase for ssh); `-L`/`-R`/`-D` port forwarding; `-v` verbose (debugging connection issues); `-J jumphost` (ProxyJump) |
| **Examples** | `ssh -i key.pem ubuntu@1.2.3.4`; `ssh user@host "df -h"` (run a single command remotely and exit); `ssh -J bastion deploy@10.0.1.5` (via jump host) |
| **Production use case** | Remote command execution in deploy scripts: `ssh deploy@prod-server "cd /var/www/app && git pull && systemctl restart myapp"` |
| **Troubleshooting** | "Permission denied (publickey)" → wrong key, wrong username, or key not in server's `authorized_keys`; "Connection timed out" → security group/firewall blocking port 22, or wrong IP; `ssh -v` shows exactly which keys were tried and why each was rejected |

### `ssh-keygen`

| What it does | Generate SSH key pairs |
|---|---|
| **Syntax** | `ssh-keygen -t TYPE [-b BITS] [-C COMMENT] [-f OUTPUT_FILE]` |
| **Options** | `-t ed25519` (modern, recommended) or `-t rsa -b 4096`; `-C` comment (often email, helps identify keys); `-f` output filename |
| **Examples** | `ssh-keygen -t ed25519 -C "deploy@ci-runner" -f ~/.ssh/ci_deploy_key` |
| **Production use case** | Generating dedicated deploy keys for CI/CD systems (separate from personal keys, scoped to specific repos/servers) |

### `ssh-copy-id`

| What it does | Copy your public key to a remote server's `authorized_keys` |
|---|---|
| **Syntax** | `ssh-copy-id [-i KEY.pub] user@host` |
| **Examples** | `ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@server` |
| **Production use case** | Setting up passwordless access for a new team member or service account (Module 05) |

### `scp`

| What it does | Securely copy files between hosts over SSH |
|---|---|
| **Syntax** | `scp [-i KEY] [-P PORT] [-r] SOURCE DEST` (note: `-P` uppercase for port, unlike `ssh`) |
| **Options** | `-r` recursive; `-i` identity file; `-P` port |
| **Examples** | `scp -i key.pem app.tar.gz ubuntu@server:/tmp/`; `scp -i key.pem ubuntu@server:/var/log/app.log ./` |
| **Production use case** | One-off transfer of a build artifact or config file to a server |
| **Troubleshooting** | `scp` is technically deprecated in favor of SFTP-based transfer in newer OpenSSH (some flags behave differently) — `rsync` over SSH is generally preferred for anything beyond trivial single-file copies |

### `rsync`

| What it does | Efficient file synchronization (local or over SSH) — only transfers changed portions of files |
|---|---|
| **Syntax** | `rsync [OPTIONS] SOURCE DEST` |
| **Options** | `-a` archive (recursive, preserves permissions/timestamps/symlinks); `-v` verbose; `-z` compress during transfer; `--delete` remove files in DEST not in SOURCE (mirroring); `--dry-run` preview without making changes; `-e` specify remote shell command |
| **Examples** | `rsync -avz --dry-run ./build/ user@server:/var/www/app/` (preview first!); `rsync -avz -e "ssh -i key.pem" ./dist/ user@server:/app/dist/` |
| **Production use case** | Deployment scripts syncing build output to servers; backup scripts syncing data to a backup server, often combined with `--delete` for mirroring |
| **Troubleshooting** | Trailing slash on source matters enormously (see above) — always `--dry-run` first when using `--delete` to avoid accidentally deleting important files on the destination |

---

## 9. Real-World Examples

```bash
# ~/.ssh/config setup for EC2 access
cat >> ~/.ssh/config << 'EOF'
Host prod-api
    HostName 54.123.45.67
    User ubuntu
    IdentityFile ~/.ssh/prod-key.pem
    StrictHostKeyChecking accept-new
EOF
chmod 600 ~/.ssh/config
ssh prod-api    # now this just works

# Deploy script: sync build, restart service
rsync -avz --delete ./dist/ prod-api:/var/www/myapp/dist/
ssh prod-api "sudo systemctl restart myapp"

# SSH tunnel to access an internal database via bastion
ssh -L 5432:rds-instance.xxxxx.us-east-1.rds.amazonaws.com:5432 -i bastion-key.pem ec2-user@bastion-public-ip
# In another terminal: psql -h localhost -p 5432 -U dbuser -d mydb (connects through the tunnel)

# Run a command on multiple servers (basic fleet management)
for server in web1 web2 web3; do
  echo "=== $server ==="
  ssh "$server" "uptime && df -h / | tail -1"
done

# Generate a dedicated CI/CD deploy key (no passphrase, for automation)
ssh-keygen -t ed25519 -f ./ci_deploy_key -N "" -C "github-actions-deploy"
# Add ci_deploy_key.pub to server's authorized_keys, store ci_deploy_key as a CI secret
```

---

## 10. Production Use Cases

1. **Bastion/jump host architectures**: accessing private-subnet resources (databases, internal services) only via a hardened, audited bastion host using `ProxyJump`/`-J`.
2. **CI/CD deploy keys**: dedicated SSH key pairs (no passphrase, scoped permissions) stored as encrypted CI secrets, used to SSH into deploy targets or pull/push from Git repos.
3. **`rsync`-based deployments**: syncing build artifacts to servers as part of deployment (especially for static sites or simple app deployments without containers).
4. **Database tunneling**: connecting local development tools (pgAdmin, MongoDB Compass) to production/staging databases that aren't publicly accessible, via SSH tunnels.
5. **Fleet management scripts**: looping `ssh` commands across multiple servers for ad-hoc operations (though tools like Ansible are preferred at scale).

---

## 11. Common Mistakes

1. **Wrong permissions on private key files** — `.pem`/key files must be `600` or `400`; SSH refuses to use overly permissive key files.
2. **Using the wrong default username** for cloud images (`ubuntu` vs `ec2-user` vs `admin` vs `root`) — causes "Permission denied (publickey)" even with the correct key.
3. **Committing private keys to Git repositories** — catastrophic security incident; use `.gitignore` and secret managers.
4. **Using password authentication in production** — should be disabled (`PasswordAuthentication no` in `/etc/ssh/sshd_config`) in favor of key-based auth.
5. **Misunderstanding `rsync` trailing slashes** — leading to files ending up in unexpected nested directories.
6. **Using `--delete` with `rsync` without `--dry-run` first** — can unintentionally delete important files on the destination.
7. **Forgetting `StrictHostKeyChecking`** behavior — first connection prompts to trust a host key; in automated scripts, this hangs waiting for input unless handled (`StrictHostKeyChecking accept-new` or pre-populating `known_hosts`).

---

## 12. Best Practices

- Use `ed25519` keys (modern, secure, fast) over older RSA keys where supported.
- Use `~/.ssh/config` for connection aliases — never type out `-i keyfile -p port user@host` repeatedly.
- Use separate, purpose-specific keys for different systems/services (don't reuse your personal key for CI/CD).
- Disable password authentication and root login over SSH (`PasswordAuthentication no`, `PermitRootLogin no`) on production servers.
- Use bastion hosts/jump hosts for accessing private-subnet resources — never expose databases directly to the internet.
- Always `--dry-run` `rsync` commands with `--delete` before running for real.
- Store private keys securely (never in Git); use secret managers for CI/CD credentials.

---

## 13. Security Considerations

- **`PermitRootLogin no`** and **`PasswordAuthentication no`** in `/etc/ssh/sshd_config` are baseline hardening (covered further in Module 13).
- **`fail2ban`**: monitors `/var/log/auth.log` for repeated failed SSH attempts and temporarily bans offending IPs.
- **Key rotation**: periodically rotate SSH keys, especially for service accounts/CI systems, and revoke access by removing keys from `authorized_keys` when team members leave.
- **`authorized_keys` restrictions**: can prefix keys with restrictions (`command=`, `no-port-forwarding`, `no-X11-forwarding`) to limit what a specific key can do — useful for scoped automation keys.
- **SSH agent forwarding (`-A`)**: convenient but risky — a compromised intermediate server could potentially use your forwarded agent; prefer `ProxyJump` over agent forwarding where possible.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Generate Keys and Configure SSH Access

**Objective:** Generate an SSH key pair and set up `~/.ssh/config`.

**Steps:**
```bash
ssh-keygen -t ed25519 -C "lab-key" -f ~/.ssh/lab_key -N ""
ls -l ~/.ssh/lab_key*
cat ~/.ssh/lab_key.pub

# If you have a remote server/VM available:
ssh-copy-id -i ~/.ssh/lab_key.pub user@your-server

# Configure an alias
cat >> ~/.ssh/config << 'EOF'
Host labserver
    HostName your-server-ip
    User youruser
    IdentityFile ~/.ssh/lab_key
EOF
chmod 600 ~/.ssh/config
ssh labserver "hostname && whoami"
```

**Expected Output:** Key pair files created with correct permissions (`-rw-------` for private key); `ssh labserver` connects without specifying `-i`/`user@host` explicitly.

**Troubleshooting:** If no remote server is available, this lab can be done between two local Docker containers running `sshd`, or two VMs (VirtualBox/WSL2) for practice.

---

### Lab 2 (Intermediate): `rsync` Deployment Workflow

**Objective:** Practice `rsync` for deploying build artifacts, including dry-run safety.

**Steps:**
```bash
mkdir -p ~/labs/rsync-demo/{source,dest}
cd ~/labs/rsync-demo

# Create sample "build output"
mkdir -p source/dist
echo "<html>v1</html>" > source/dist/index.html
echo "body{color:red}" > source/dist/style.css

# Initial sync (local rsync, simulating local-to-remote)
rsync -avz source/dist/ dest/
ls -l dest/

# Update source, simulate a new build
echo "<html>v2</html>" > source/dist/index.html
rm source/dist/style.css
echo "body{color:blue}" > source/dist/app.css

# Dry run with --delete to preview what would change
rsync -avz --delete --dry-run source/dist/ dest/

# Actual sync
rsync -avz --delete source/dist/ dest/
ls -l dest/    # style.css should be gone, app.css present, index.html updated
cat dest/index.html
```

**Expected Output:** `--dry-run` shows planned changes (deleting `style.css`, adding `app.css`, updating `index.html`) without making them. The real run applies these changes — `dest/` now mirrors `source/dist/` exactly.

**Troubleshooting:** If `style.css` isn't deleted, verify `--delete` was included and that the trailing slash on `source/dist/` is present (syncing CONTENTS, not the `dist` directory itself).

---

### Lab 3 (Advanced): SSH Tunneling for Database Access

**Objective:** Set up an SSH tunnel to access a service running on a remote host as if it were local.

**Steps:**
```bash
# On a remote host (or a second local container/VM), start a simple HTTP server
# representing an "internal" service not meant to be publicly exposed:
python3 -m http.server 8888 --bind 127.0.0.1 &
# (This binds to 127.0.0.1, so it's NOT reachable from outside this host)

# From your local machine, create an SSH tunnel:
# -L LOCAL_PORT:TARGET_HOST:TARGET_PORT
ssh -L 9999:localhost:8888 -N -f user@remote-host
# -N: don't execute a remote command (tunnel only)
# -f: run in background

# Now access the "internal" service via the tunnel:
curl http://localhost:9999

# List active tunnels (find the background ssh process)
ps aux | grep "ssh -L"

# Close the tunnel
kill $(pgrep -f "ssh -L 9999")
```

**Expected Output:** `curl http://localhost:9999` successfully retrieves content from the remote host's `127.0.0.1:8888` service — even though that service is not directly reachable from your machine. This is exactly the pattern used to access RDS databases, internal admin panels, etc., via a bastion host.

**Troubleshooting:** If the tunnel doesn't work, verify the remote host actually has something listening on the target port (`ssh user@remote-host "ss -tlnp | grep 8888"`), and that no local process is already using port 9999.

---

## 15. Mini Assignments

1. Explain why the public key goes on the SERVER and the private key stays on the CLIENT — what would go wrong if it were reversed?
2. Write the `~/.ssh/config` entries needed to access an internal server `10.0.1.50` only reachable via a bastion host `bastion.example.com`, using `ProxyJump`.
3. Write an `rsync` command that mirrors a local `./build/` directory to `/var/www/html/` on a remote server, deleting remote files not present locally, with a dry-run first.
4. Research: what does `ssh -A` (agent forwarding) do, and what's a safer alternative for accessing a third host through a second host?

---

## 16. Quiz Questions

1. **Why does SSH refuse to use a private key file with permissions `644`?**
   <details><summary>Answer</summary>`644` means the file is readable by group and others, not just the owner — SSH considers this insecure for a private key (other local users could read it) and refuses to use it until permissions are tightened (typically `600` or `400`).</details>

2. **What's the difference between `ssh -L` and `ssh -R` port forwarding?**
   <details><summary>Answer</summary>`-L` (local forwarding) makes a port on YOUR machine forward to a destination reachable FROM the remote server — used to access remote-only resources locally. `-R` (remote forwarding) makes a port on the REMOTE server forward back to a destination reachable from YOUR machine — used to expose a local service to the remote side (e.g., for webhook testing).</details>

3. **What does the trailing slash on the source path do in `rsync -avz source/ dest/` vs `rsync -avz source dest/`?**
   <details><summary>Answer</summary>With a trailing slash (`source/`), rsync syncs the CONTENTS of `source` into `dest/`. Without it (`source`), rsync creates a `source` directory inside `dest/` (i.e., `dest/source/...`). This is a very common source of deployment script bugs.</details>

4. **What is `ProxyJump` (`-J`) used for?**
   <details><summary>Answer</summary>It allows SSH to connect to a target host via one or more intermediate "jump" hosts (bastion hosts) in a single command, without manually SSH-ing into the bastion first and then SSH-ing again from there. SSH establishes the connection through the jump host transparently.</details>

5. **Why should `PasswordAuthentication` be disabled on production servers?**
   <details><summary>Answer</summary>Password authentication is vulnerable to brute-force attacks and credential stuffing, and passwords can be weak/reused. Key-based authentication requires possession of a private key (much harder to brute-force, e.g., 256-bit ed25519 keys) and keys can be individually issued/revoked per user without shared secrets.</details>

---

## 17. Interview Questions

1. **Q: A new team member can't SSH into a shared development server using their generated key pair. Walk through your troubleshooting steps.**
   **A:** First, verify the public key was correctly added to `~/.ssh/authorized_keys` on the server for the correct user account (check for typos, correct line, correct file permissions — `~/.ssh` should be `700`, `authorized_keys` should be `600`). Second, check the private key's permissions on their machine (`600`/`400`) — SSH silently refuses overly-permissive keys. Third, run `ssh -v` (or `-vvv` for more detail) to see exactly which keys are being offered and why each is rejected — this often reveals if the wrong key is being used (e.g., `~/.ssh/id_rsa` is tried by default before a custom-named key, unless specified with `-i` or in `~/.ssh/config`). Fourth, confirm the username is correct for that server/AMI. Finally, check server-side `sshd` logs (`journalctl -u ssh` or `/var/log/auth.log`) for the specific rejection reason.

2. **Q: Your company's databases are in private subnets with no public IP, accessible only via a bastion host. How would a developer connect their local database GUI tool to query the production database (read-only) for debugging?**
   **A:** Set up an SSH local port forward (tunnel) through the bastion host: `ssh -L 5432:prod-db.internal:5432 -i bastion-key.pem ec2-user@bastion-public-ip`. This makes `localhost:5432` on the developer's machine forward, through the encrypted SSH tunnel to the bastion, to `prod-db.internal:5432` (resolved/reached from the bastion's network position). The developer then configures their database GUI to connect to `localhost:5432` with the production database credentials (which should be read-only/scoped appropriately). I'd also note this should be tightly access-controlled (bastion access logged/audited, time-limited, and the database credentials used should have minimal necessary privileges).

3. **Q: Explain the security implications of using `ssh -A` (agent forwarding) when connecting through a bastion host to internal servers.**
   **A:** Agent forwarding makes your LOCAL SSH agent (holding your private keys/decrypted key material in memory) available to the REMOTE host you're connected to, so that host can use your keys to authenticate to FURTHER hosts (like internal servers) without copying your private key there. The risk: if the bastion host is compromised (or a malicious/curious admin has root on it) while your agent is forwarded, they could potentially use your forwarded agent to authenticate AS YOU to other systems, for as long as your session is active — without ever obtaining your actual private key file, but effectively borrowing its capability. A safer alternative is `ProxyJump`/`-J`, where SSH establishes a direct, end-to-end authenticated tunnel through the jump host without exposing your agent to it.

4. **Q: How would you set up a dedicated SSH key for a GitHub Actions workflow to deploy to a production server, following security best practices?**
   **A:** Generate a dedicated key pair specifically for this purpose (`ssh-keygen -t ed25519 -f ci_deploy_key -N ""` — no passphrase since it needs to be used non-interactively). Add the PUBLIC key to the production server's `authorized_keys` for a dedicated, minimally-privileged deploy user (not root) — optionally restrict it further with `authorized_keys` command restrictions (`command="/opt/deploy/run.sh"`) limiting what that key can execute. Store the PRIVATE key as an encrypted secret in GitHub Actions (repository/organization secrets), never committed to the repo. In the workflow, write the secret to a temporary file with `chmod 600`, use it for the SSH/rsync deploy step, and ensure it's not echoed to logs. Periodically rotate this key and immediately revoke (remove from `authorized_keys`) if the CI system or repo access is compromised.

5. **Q: What's the difference between `scp` and `rsync`, and why might `rsync` be preferred for deployment scripts that run repeatedly?**
   **A:** `scp` copies files wholesale every time — even if the destination file already exists and is mostly identical, the entire file is retransferred. `rsync` uses a delta-transfer algorithm: it compares source and destination and transfers only the changed portions of files, making repeated syncs of large directories (like `node_modules` or build output) significantly faster after the first run. `rsync` also supports `--delete` (mirroring, removing destination files not in source), `--dry-run` (preview changes), resuming interrupted transfers, and preserving permissions/timestamps via `-a`. For deployment scripts that sync build artifacts repeatedly, `rsync`'s efficiency and mirroring capabilities make it the standard choice over `scp`.

---

## 18. Advanced Topics

- **SSH certificates** (vs raw key pairs): centrally-issued, time-limited certificates for SSH access — used by tools like HashiCorp Vault/Boundary and AWS Systems Manager Session Manager for short-lived, audited access without long-lived keys.
- **AWS Systems Manager (SSM) Session Manager**: an alternative to SSH for EC2 access that doesn't require open port 22, key management, or bastion hosts — increasingly preferred in AWS environments (Module 18).
- **`ssh-agent`**: caching decrypted private keys in memory for a session, avoiding repeated passphrase prompts.
- **Multiplexing (`ControlMaster`)**: reusing a single SSH connection for multiple sessions, dramatically speeding up repeated `ssh`/`scp`/`rsync` to the same host.
- **`sshd_config` hardening**: `AllowUsers`, `MaxAuthTries`, `ClientAliveInterval`, changing the default port (security through obscurity, minor benefit) — covered further in Module 13.

---

## 19. Summary

- SSH uses asymmetric cryptography: public key on the server (`authorized_keys`), private key stays with the client.
- `~/.ssh/config` eliminates repetitive `-i`/`-p`/`user@host` typing via host aliases.
- `scp` for simple one-off transfers; `rsync -avz` for efficient, repeatable, mirrorable syncs (mind the trailing slash!).
- SSH tunneling (`-L`) provides secure access to internal/private resources via bastion hosts — a pattern used constantly with AWS RDS/private subnets.
- Key permissions (`600`/`400`), disabling password auth, and bastion architectures are core security practices.

**Connects To:**
- **AWS** → EC2 access via key pairs, bastion hosts for private subnet access, SSM Session Manager as a modern alternative (Module 18).
- **CI/CD** → Deploy keys for automated server access (Module 19).
- **Production Ops** → Database tunneling for debugging, fleet management (Module 20).
- **Security** → SSH hardening as part of overall server hardening (Module 13).

**Previous module:** [Module 11 — Logs and Monitoring](../module-11-logs-and-monitoring/README.md) | **Next module:** [Module 13 — Linux Security](../module-13-linux-security/README.md)
