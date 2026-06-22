# Module 13: Linux Security

> **Module focus:** Server hardening fundamentals — firewalls (`ufw`/`iptables`), SSH hardening, `fail2ban`, automatic updates, SELinux/AppArmor basics, and how these concepts extend to container security.

---

## 1. Introduction

A default Linux server installation is not production-ready from a security standpoint. This module covers the essential hardening steps every server should have: firewall configuration, SSH hardening (building on Module 12), intrusion prevention (`fail2ban`), automatic security updates, and an introduction to mandatory access control systems (SELinux/AppArmor) — plus how these map to container and cloud security models.

---

## 2. Why This Topic Matters

- **Internet-facing servers are scanned and attacked within minutes of going live** — unhardened SSH/services are quickly compromised by automated bots.
- **"Why does our security audit flag this server?"** — most findings map to the basics covered here: open unnecessary ports, root SSH login enabled, no firewall, outdated packages.
- **Container security builds on these concepts**: Linux capabilities, namespaces, read-only filesystems, non-root users — all extensions of host-level security principles.
- **Compliance requirements** (SOC2, PCI-DSS, HIPAA) often mandate specific hardening measures covered here.
- Bridges to AWS Security Groups (Module 18) — conceptually similar to `iptables`/`ufw` but at the cloud infrastructure layer.

---

## 3. Theory

### 3.1 Defense in Depth — Layered Security Model

```mermaid
flowchart TB
    A["Layer 1: Network<br/>(Security Groups, firewalls,<br/>VPC, private subnets)"]
    B["Layer 2: Host<br/>(ufw/iptables, fail2ban,<br/>SSH hardening, updates)"]
    C["Layer 3: OS Access Control<br/>(users/groups, sudo,<br/>SELinux/AppArmor)"]
    D["Layer 4: Application<br/>(input validation, auth,<br/>secrets management)"]
    E["Layer 5: Container/Runtime<br/>(non-root, read-only FS,<br/>capabilities, seccomp)"]

    A --> B --> C --> D
    D -.-> E
    B -.-> E
```

No single layer is sufficient — a misconfigured firewall shouldn't mean "game over" if SSH is also hardened and `fail2ban` is running.

### 3.2 Firewalls: `iptables`, `nftables`, and `ufw`

`iptables` (and its modern successor `nftables`) is the kernel-level packet filtering framework. `ufw` (Uncomplicated Firewall, Ubuntu) and `firewalld` (RHEL) are user-friendly front-ends that generate `iptables`/`nftables` rules.

```mermaid
flowchart LR
    A["ufw allow 22/tcp<br/>ufw allow 80/tcp<br/>ufw enable"] --> B["Generates iptables/nftables<br/>rules under the hood"]
    B --> C["Kernel netfilter<br/>(packet filtering)"]
    C --> D{"Packet matches<br/>ALLOW rule?"}
    D -->|Yes| E["Packet accepted"]
    D -->|No| F["Packet dropped<br/>(default deny policy)"]
```

### 3.3 Principle of Least Privilege

Every account, process, and service should have the MINIMUM permissions necessary:
- Applications run as non-root users (Module 04/05).
- SSH access restricted to specific users/keys (Module 12).
- Sudo access scoped to specific commands (Module 05).
- Firewall rules allow only necessary ports from necessary sources.
- Database users have only the privileges their application needs (not superuser).

---

## 4. Internal Working

### 4.1 `fail2ban` Mechanism

```mermaid
sequenceDiagram
    participant Attacker
    participant SSH as sshd
    participant AuthLog as /var/log/auth.log
    participant Fail2ban
    participant Firewall as iptables/ufw

    loop Brute force attempts
        Attacker->>SSH: Failed login attempt
        SSH->>AuthLog: Log "Failed password for ..."
    end
    Fail2ban->>AuthLog: Continuously monitor (tail-like)
    Fail2ban->>Fail2ban: Count failures from<br/>attacker's IP within time window
    Fail2ban->>Firewall: Exceeds threshold (e.g., 5 in 10 min)<br/>-> Add ban rule
    Firewall->>Attacker: Connections now DROPPED<br/>for ban duration
```

`fail2ban` doesn't replace good SSH hardening — it's a complementary layer that automatically blocks IPs exhibiting brute-force patterns.

### 4.2 SELinux/AppArmor — Mandatory Access Control (MAC)

Traditional Linux permissions (Module 04) are **Discretionary Access Control (DAC)** — the file owner decides who can access it. **Mandatory Access Control (MAC)** systems like SELinux (RHEL/CentOS/Amazon Linux) and AppArmor (Ubuntu/Debian) add an additional layer: even if DAC permissions would allow access, MAC policies can DENY it based on security contexts/profiles.

```mermaid
flowchart TD
    A["Process wants to<br/>access /var/www/html/file"] --> B{"DAC check:<br/>Unix permissions<br/>(rwx, owner/group)"}
    B -->|Denied| DENY["Access Denied"]
    B -->|Allowed| C{"MAC check:<br/>SELinux/AppArmor policy<br/>- is this process type<br/>allowed to access<br/>this file's context?"}
    C -->|Denied| DENY
    C -->|Allowed| ALLOW["Access Granted"]
```

Example: even if `nginx` (running as `www-data`, which DAC permissions would allow) tries to read `/etc/shadow` (which it has no DAC permission for anyway), SELinux/AppArmor provides an ADDITIONAL layer — e.g., even if a misconfigured DAC permission accidentally allowed nginx to read arbitrary files, an SELinux policy confining nginx to only `httpd_sys_content_t`-labeled files would still block it. This is "defense in depth" within the OS itself.

### 4.3 Linux Capabilities — Splitting Up Root's Power

Traditionally, a process either runs as root (all-powerful) or as a regular user (limited). **Capabilities** split root's privileges into ~40 discrete units — a process can be granted JUST the capability it needs.

```mermaid
flowchart LR
    ROOT["root (UID 0)<br/>= ALL capabilities"]
    ROOT --> CAP1["CAP_NET_BIND_SERVICE<br/>(bind ports < 1024)"]
    ROOT --> CAP2["CAP_SYS_ADMIN<br/>(broad system admin - avoid!)"]
    ROOT --> CAP3["CAP_CHOWN<br/>(change file ownership)"]
    ROOT --> CAP4["CAP_NET_RAW<br/>(raw sockets, e.g., ping)"]

    NOTE["Example: nginx needs to bind port 80<br/>(privileged port < 1024) -<br/>grant ONLY CAP_NET_BIND_SERVICE<br/>instead of running as root"]
```

This is directly relevant to Docker: `docker run --cap-drop=ALL --cap-add=NET_BIND_SERVICE` runs a container with NO capabilities except the one it actually needs (Module 16).

---

## 5. Visual Diagrams

### 5.1 SSH Hardening Checklist Flow

```mermaid
flowchart TD
    A["/etc/ssh/sshd_config"] --> B["PermitRootLogin no"]
    A --> C["PasswordAuthentication no"]
    A --> D["AllowUsers deploy admin"]
    A --> E["Port 2222 (optional,<br/>minor obscurity benefit)"]
    A --> F["MaxAuthTries 3"]
    A --> G["ClientAliveInterval 300"]
    B & C & D & E & F & G --> H["sudo systemctl restart sshd"]
    H --> I["Test new connection in<br/>SEPARATE session BEFORE<br/>closing current session!"]
```

**Critical**: always test SSH config changes in a NEW session while keeping your current session open — a misconfiguration that locks you out is recoverable only via console access (e.g., AWS EC2 Instance Connect/Serial Console).

### 5.2 Container Security as Extension of Host Security

```mermaid
flowchart LR
    subgraph Host["Host Security Concepts"]
        A["Non-root users"]
        B["Linux capabilities"]
        C["Read-only filesystems<br/>(chattr +i, mount ro)"]
        D["Resource limits<br/>(ulimit, cgroups)"]
    end
    subgraph Container["Container Security (Module 16)"]
        E["USER directive<br/>(non-root)"]
        F["--cap-drop=ALL --cap-add=X"]
        G["readOnlyRootFilesystem: true"]
        H["resources.limits"]
    end
    A -.-> E
    B -.-> F
    C -.-> G
    D -.-> H
```

---

## 6. Detailed Explanations

### 6.1 `ufw` (Uncomplicated Firewall) Basics

```bash
sudo ufw status verbose
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp        # SSH - ALWAYS allow this BEFORE enabling, or you'll lock yourself out
sudo ufw allow 80/tcp         # HTTP
sudo ufw allow 443/tcp        # HTTPS
sudo ufw allow from 10.0.0.0/8 to any port 5432  # allow Postgres only from internal network
sudo ufw enable
sudo ufw status numbered
sudo ufw delete RULE_NUMBER
```

### 6.2 SSH Hardening (`/etc/ssh/sshd_config`)

```bash
# /etc/ssh/sshd_config key settings
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
AllowUsers deploy admin
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
X11Forwarding no

# After editing:
sudo sshd -t              # test config syntax BEFORE restarting
sudo systemctl restart sshd
```

### 6.3 `fail2ban` Setup

```bash
sudo apt install -y fail2ban
sudo tee /etc/fail2ban/jail.local > /dev/null << 'EOF'
[sshd]
enabled = true
port = 22
maxretry = 5
findtime = 600
bantime = 3600
EOF
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd     # see banned IPs
sudo fail2ban-client set sshd unbanip 1.2.3.4   # manually unban
```

### 6.4 Automatic Security Updates

```bash
# Ubuntu/Debian
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades

# Check what would be upgraded
sudo unattended-upgrade --dry-run -d
```

---

## 7. Command Syntax

```bash
ufw [allow|deny|delete|status|enable|disable] [RULE]
iptables -L [-n -v]
fail2ban-client [status|set] [JAIL] [ACTION]
sshd -t
chage -l USERNAME
getenforce / setenforce  (SELinux)
aa-status  (AppArmor)
```

---

## 8. Command Breakdown

### `ufw`

| What it does | Simplified firewall management front-end for iptables/nftables |
|---|---|
| **Syntax** | `ufw [COMMAND] [RULE]` |
| **Options** | `allow`/`deny PORT[/PROTOCOL]`; `allow from IP to any port PORT`; `status verbose`; `enable`/`disable` |
| **Examples** | `sudo ufw allow 22/tcp`; `sudo ufw allow from 192.168.1.0/24 to any port 3306`; `sudo ufw status numbered` |
| **Production use case** | Basic host-level firewall on a single server — defense in depth alongside cloud security groups |
| **Troubleshooting** | Locked out after `ufw enable`? If you have console access (EC2 Instance Connect), `sudo ufw allow 22/tcp` then `sudo ufw reload` — ALWAYS allow SSH before enabling |

### `iptables` / `nftables`

| What it does | Low-level kernel packet filtering and NAT (what `ufw`/Docker generate rules for) |
|---|---|
| **Syntax** | `iptables -L [-n -v]` (list rules); full rule syntax is complex |
| **Examples** | `sudo iptables -L -n -v` (view all rules with packet counts); `sudo iptables -L DOCKER -n` (see Docker's auto-generated rules) |
| **Production use case** | Understanding WHY a connection is blocked/allowed when `ufw`/Docker rules interact in unexpected ways (a common Docker + ufw gotcha: Docker manipulates iptables directly, sometimes bypassing ufw rules) |
| **Troubleshooting** | "ufw blocks port X but Docker container on port X is still reachable" — Docker inserts its own `iptables` rules that can take precedence over `ufw`; requires specific `ufw`-Docker integration configuration |

### `fail2ban-client`

| What it does | Manage fail2ban jails (monitoring rules) and banned IPs |
|---|---|
| **Syntax** | `fail2ban-client [status\|set\|reload] [JAIL] [ACTION]` |
| **Examples** | `sudo fail2ban-client status sshd` (show banned IPs for the sshd jail); `sudo fail2ban-client set sshd unbanip 1.2.3.4` |
| **Production use case** | Checking why a legitimate IP got banned (misconfigured monitoring tool repeatedly failing SSH auth) and unbanning it |

### `chage`

| What it does | View/manage password aging policies for user accounts |
|---|---|
| **Syntax** | `chage -l USERNAME`; `sudo chage -M 90 USERNAME` |
| **Examples** | `chage -l deploy` (shows password last changed, expiration policy) |
| **Production use case** | Compliance requirements often mandate password rotation policies for accounts that still use passwords (service accounts should use keys instead where possible) |

### `getenforce` / `setenforce` (SELinux — RHEL/Amazon Linux/CentOS)

| What it does | Check/set SELinux enforcement mode |
|---|---|
| **Syntax** | `getenforce`; `sudo setenforce [Enforcing\|Permissive]` |
| **Examples** | `getenforce` → `Enforcing`; `sudo setenforce 0` (temporarily set to Permissive for debugging — NOT a permanent fix) |
| **Production use case** | Diagnosing "Permission denied" errors that DAC permissions don't explain — temporarily setting Permissive mode (in a test environment) and checking `/var/log/audit/audit.log` for AVC denials reveals what SELinux is blocking |
| **Troubleshooting** | Never permanently disable SELinux as a "fix" — instead, use `audit2allow` to generate a policy module that allows the SPECIFIC denied action |

### `aa-status` (AppArmor — Ubuntu/Debian)

| What it does | Show AppArmor profile status |
|---|---|
| **Syntax** | `sudo aa-status` |
| **Examples** | `sudo aa-status` (shows profiles in enforce/complain mode and which processes they apply to) |
| **Production use case** | Docker on Ubuntu uses an AppArmor profile (`docker-default`) by default — `aa-status` shows whether it's loaded and active |

---

## 9. Real-World Examples

```bash
# Full basic server hardening sequence (Ubuntu)
sudo apt update && sudo apt upgrade -y

# Firewall
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw enable

# SSH hardening
sudo sed -i 's/#PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sudo sed -i 's/#PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo sshd -t && sudo systemctl restart sshd

# fail2ban
sudo apt install -y fail2ban
sudo systemctl enable --now fail2ban

# Automatic updates
sudo apt install -y unattended-upgrades
sudo systemctl enable --now unattended-upgrades

# Verify
sudo ufw status verbose
sudo fail2ban-client status
sudo systemctl status unattended-upgrades

# Audit currently listening services (should match firewall rules)
ss -tlnp
```

---

## 10. Production Use Cases

1. **EC2 instance hardening as part of golden AMI creation**: bake SSH hardening, `fail2ban`, `ufw` rules, and automatic updates into a base AMI used for all instances.
2. **Compliance audits (SOC2/PCI-DSS)**: auditors check for exactly these controls — disabled root SSH login, firewall configuration, automatic patching, password policies.
3. **Bastion host hardening**: bastion hosts (Module 12) are high-value targets — they receive the MOST aggressive hardening (MFA, `fail2ban`, restricted `AllowUsers`, extensive logging).
4. **Container security contexts**: Kubernetes `securityContext` (`runAsNonRoot`, `readOnlyRootFilesystem`, `capabilities.drop: [ALL]`) directly implement these host-security principles at the container level (Module 17).
5. **Incident containment**: `fail2ban` and firewall rules provide automated first-response containment for brute-force/scanning activity detected in logs.

---

## 11. Common Mistakes

1. **Enabling `ufw`/firewall without first allowing SSH** — instant lockout (recoverable only via cloud console access).
2. **Disabling SELinux/AppArmor as a "fix"** for permission errors instead of properly configuring policies — removes a security layer permanently.
3. **Leaving `PermitRootLogin yes` and password authentication enabled** — the most common finding in security audits.
4. **Not testing `sshd_config` changes** (`sshd -t`) before restarting — a syntax error can prevent `sshd` from restarting, locking out all SSH access.
5. **Assuming cloud security groups make host firewalls unnecessary** — defense in depth means BOTH layers matter; a misconfigured security group shouldn't be the ONLY thing standing between the internet and your database port.
6. **Ignoring `fail2ban` ban notifications/logs** — repeated bans from internal IPs may indicate a misconfigured monitoring tool (false positives) or a genuinely compromised internal host.

---

## 12. Best Practices

- Apply the "allow SSH first, enable firewall second" rule religiously.
- Always test config changes (`sshd -t`, `nginx -t`) before restarting services, and test in a NEW session before closing the current one.
- Use key-based SSH auth exclusively; disable password authentication and root login.
- Run `fail2ban` on any internet-facing server with SSH exposed.
- Enable automatic security updates for OS packages (test in staging before assuming production auto-updates won't break things).
- Don't disable SELinux/AppArmor — diagnose and fix policy issues instead (`audit2allow`, `aa-logprof`).
- Regularly audit `ss -tlnp` (listening services) against firewall rules — anything listening that isn't intentionally exposed is a finding.
- Apply the principle of least privilege at every layer: network, host, OS accounts, application, container.

---

## 13. Security Considerations

(This entire module IS security considerations — but specific cross-cutting points:)

- **Layered defenses mean no single misconfiguration is catastrophic** — a security group mistake is caught by the host firewall; a host firewall mistake is mitigated by `fail2ban` and SSH hardening; an SSH compromise is limited by non-root accounts and scoped sudo.
- **Logging and monitoring are prerequisites for security** — `fail2ban` depends on `/var/log/auth.log`; incident response depends on centralized logs (Module 11).
- **Patching cadence**: unpatched software is one of the most common breach vectors — automatic updates for OS packages, and a process for rebuilding/redeploying container images regularly to pick up base image security patches.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Configure `ufw`

**Objective:** Set up a basic firewall with default-deny policy.

**Steps:**
```bash
sudo ufw status

# Always allow SSH FIRST
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

sudo ufw default deny incoming
sudo ufw default allow outgoing

sudo ufw enable    # confirm 'y' - SSH is already allowed

sudo ufw status verbose
sudo ufw status numbered

# Test: try connecting to a port that's NOT allowed (e.g., 8080) from another machine
# It should time out / be refused
```

**Expected Output:** `ufw status verbose` shows default deny incoming, allow outgoing, with explicit allow rules for SSH/HTTP/HTTPS. Your current SSH session remains connected.

**Troubleshooting:** If you get disconnected and can't reconnect, use your cloud provider's console/serial access to run `sudo ufw disable` and start over, ensuring SSH is allowed BEFORE enabling.

---

### Lab 2 (Intermediate): SSH Hardening and Verification

**Objective:** Harden SSH configuration safely, with rollback awareness.

**Steps:**
```bash
# Backup current config
sudo cp /etc/ssh/sshd_config /etc/ssh/sshd_config.bak

# Apply hardening
sudo tee -a /etc/ssh/sshd_config > /dev/null << 'EOF'

# --- Hardening additions ---
PermitRootLogin no
PasswordAuthentication no
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
EOF

# CRITICAL: test config syntax before restarting
sudo sshd -t
echo "Config syntax OK: $?"

sudo systemctl restart sshd

# In a NEW terminal/session (don't close this one!):
ssh youruser@yourserver "echo 'New session works'"

# If something went wrong, restore from backup using THIS session:
# sudo cp /etc/ssh/sshd_config.bak /etc/ssh/sshd_config && sudo systemctl restart sshd
```

**Expected Output:** `sshd -t` returns no output (success) before restart. New SSH sessions still connect successfully (using key-based auth). Password authentication attempts now fail.

**Troubleshooting:** If `sshd -t` reports a syntax error, fix it BEFORE restarting — an invalid config can prevent `sshd` from starting at all on next restart/reboot.

---

### Lab 3 (Advanced): `fail2ban` Setup and Testing

**Objective:** Configure `fail2ban` and observe it banning a simulated brute-force attempt.

**Steps:**
```bash
sudo apt install -y fail2ban

sudo tee /etc/fail2ban/jail.local > /dev/null << 'EOF'
[sshd]
enabled = true
port = 22
maxretry = 3
findtime = 120
bantime = 300
EOF

sudo systemctl restart fail2ban
sudo fail2ban-client status
sudo fail2ban-client status sshd

# Simulate failed SSH attempts FROM ANOTHER MACHINE (or localhost for testing)
# From another machine/terminal (using a wrong key or wrong user repeatedly):
for i in {1..4}; do
  ssh -o BatchMode=yes -o ConnectTimeout=2 wronguser@<server-ip> 2>/dev/null
done

# Check fail2ban status - should show the source IP banned after maxretry
sudo fail2ban-client status sshd

# View the ban in iptables
sudo iptables -L -n | grep -i f2b

# Unban for cleanup
sudo fail2ban-client set sshd unbanip <attacker-ip>
```

**Expected Output:** After exceeding `maxretry` (3) failed attempts within `findtime` (120s), the source IP appears in `fail2ban-client status sshd`'s "Banned IP list" and as a DROP rule in `iptables -L`.

**Troubleshooting:** If testing from the SAME machine you're SSH'd into, be careful not to ban your own IP and lock yourself out — test from a different IP/machine, or use a short `bantime` and `unbanip` immediately after observing the ban.

---

## 15. Mini Assignments

1. Write the `ufw` commands to allow SSH only from a specific IP range (`203.0.113.0/24`) while denying it from everywhere else.
2. Explain the difference between DAC (Discretionary Access Control) and MAC (Mandatory Access Control), with one example of each.
3. Research: what is `audit2allow` and how is it used to fix SELinux denials properly (vs disabling SELinux)?
4. Explain how Linux capabilities relate to Docker's `--cap-drop`/`--cap-add` flags, with a concrete example (e.g., a web server binding to port 80).

---

## 16. Quiz Questions

1. **Why must you allow SSH in `ufw` BEFORE running `ufw enable` with a default-deny incoming policy?**
   <details><summary>Answer</summary>Once enabled with default-deny, ALL incoming connections (including your current/future SSH sessions) are blocked unless explicitly allowed. If SSH isn't allowed first, enabling the firewall would immediately cut off your SSH access, with no way to reconnect (short of console/out-of-band access).</details>

2. **What does `fail2ban` actually do, and what does it NOT replace?**
   <details><summary>Answer</summary>It monitors logs (e.g., `/var/log/auth.log`) for patterns indicating brute-force attempts and automatically adds firewall rules to temporarily block offending IPs. It does NOT replace proper SSH hardening (key-based auth, disabling password auth) — it's a complementary, automated response layer for attempts that do occur.</details>

3. **What's the difference between Discretionary Access Control (DAC) and Mandatory Access Control (MAC)?**
   <details><summary>Answer</summary>DAC (traditional Unix permissions) lets the resource OWNER decide access (chmod/chown). MAC (SELinux/AppArmor) enforces system-wide policies that CANNOT be overridden by resource owners — even if DAC permissions would allow an action, MAC policy can still deny it, providing an additional security layer.</details>

4. **Why is permanently disabling SELinux considered bad practice, even if it "fixes" a permission error?**
   <details><summary>EAnswer</summary>Disabling SELinux removes an entire security layer for the whole system, not just the specific issue. The proper approach is to diagnose WHY SELinux is denying the specific action (via audit logs) and create a targeted policy exception (`audit2allow`) that allows just that action — preserving protection against everything else.</details>

5. **What are Linux capabilities, and how do they relate to the principle of least privilege?**
   <details><summary>Answer</summary>Capabilities split root's all-or-nothing privileges into ~40 discrete units (e.g., `CAP_NET_BIND_SERVICE` for binding ports below 1024, `CAP_CHOWN` for changing file ownership). Instead of running a process as full root to grant it ONE privileged operation, you grant only the specific capability needed — directly implementing least privilege. Docker containers can drop all capabilities and add back only what's needed.</details>

---

## 17. Interview Questions

1. **Q: You're setting up a new production server that will run a Node.js API behind nginx. Walk through the security hardening steps you'd take, in order, and why order matters.**
   **A:** Order matters because some steps can lock you out if done incorrectly or out of sequence. (1) First, ensure SSH key-based access works and you have a way to reconnect (test in a new session). (2) Configure the firewall (`ufw`) — allow SSH, HTTP, HTTPS FIRST, then set default-deny incoming, then enable. (3) Harden SSH config (`PermitRootLogin no`, `PasswordAuthentication no`) — test syntax with `sshd -t`, restart, and verify a NEW session works before closing the current one. (4) Install and configure `fail2ban` for SSH brute-force protection. (5) Enable automatic security updates (`unattended-upgrades`). (6) Set up the application with a non-root user, proper file permissions, and a systemd service (Module 10). (7) Configure nginx as a reverse proxy, ensuring it runs as `www-data` (non-root) and only the app's port is accessible internally (not directly exposed). Throughout, I'd verify with `ss -tlnp` that only intended services are listening, and that firewall rules match.

2. **Q: A security audit flags that your servers allow root SSH login and password authentication. What's the risk, and how would you remediate without causing an outage?**
   **A:** Risk: root login + password auth means an attacker who guesses/brute-forces the root password gets immediate, unrestricted access — no privilege escalation needed, and brute-forcing is the most common automated attack against internet-facing SSH. Remediation: first, ensure ALL users who need access have SSH KEY-based authentication configured and TESTED (verify they can connect with keys before disabling passwords). Then update `/etc/ssh/sshd_config`: `PermitRootLogin no` and `PasswordAuthentication no`. Run `sudo sshd -t` to validate syntax, then `systemctl restart sshd`, and IMMEDIATELY test a new SSH session (without closing the current one) to confirm access still works. For any workflows that relied on root SSH (rare, usually scripts), update them to SSH as a regular user with sudo privileges instead. Roll this out to one server first, verify, then apply fleet-wide (e.g., via Ansible) — never to all production servers simultaneously without verification.

3. **Q: Explain how `fail2ban`, host firewalls (`ufw`), and cloud security groups relate to each other. Is having all three redundant?**
   **A:** They operate at different layers and aren't redundant — this is "defense in depth." Cloud security groups (AWS) operate at the VPC/network level, BEFORE traffic even reaches the instance — efficient for blocking entire ranges/ports at scale, but typically coarse-grained (often allow SSH from "anywhere" for convenience, or a VPN range). Host firewalls (`ufw`/`iptables`) operate ON the instance — a second layer that's useful if security group rules are misconfigured (e.g., overly permissive), and can enforce more granular/dynamic rules. `fail2ban` operates at the APPLICATION-LOG level — it doesn't prevent connection attempts outright but reacts to PATTERNS (repeated auth failures) by dynamically adding firewall rules — catching abuse that "allowed" traffic (e.g., SSH from an allowed IP range, but a compromised host within that range attempting brute force) might otherwise get through. Each layer covers gaps the others might miss; redundancy here is intentional, not wasteful.

4. **Q: How does the concept of Linux capabilities apply when writing a Dockerfile for an nginx-based application that needs to bind to port 80?**
   **A:** Normally, binding to ports below 1024 requires `CAP_NET_BIND_SERVICE` (traditionally meaning root). A security best practice is to run the container as a non-root user but still grant just this specific capability: `docker run --cap-drop=ALL --cap-add=NET_BIND_SERVICE ...` (or the Kubernetes `securityContext.capabilities` equivalent). Alternatively, many production setups have nginx (or the app) bind to a port >= 1024 (e.g., 8080) which doesn't require any special capability, and let the orchestrator's load balancer/ingress handle port 80/443 externally — avoiding the need for elevated capabilities in the container entirely. This directly demonstrates least-privilege: instead of running the container as root (all capabilities) "because it needs to bind port 80," you either grant the ONE specific capability needed or avoid needing it altogether.

5. **Q: What's the relationship between SELinux/AppArmor and container runtimes like Docker?**
   **A:** Docker on Ubuntu/Debian applies an AppArmor profile (`docker-default`) to containers by default, restricting what syscalls/file accesses containers can perform beyond what namespaces/cgroups already isolate — an additional MAC layer specifically for container processes. On RHEL/CentOS/Amazon Linux with SELinux, Docker similarly applies SELinux contexts/policies (`container_t` type) to container processes and their files (`container_file_t`), preventing a container process from accessing host files even if a misconfiguration (like an overly broad bind mount) would otherwise expose them via DAC permissions. In both cases, these MAC systems provide a security boundary INDEPENDENT of and IN ADDITION TO container namespace/cgroup isolation — relevant when assessing "container escape" risks, since a container escape that's caught by SELinux/AppArmor policy is contained even if the namespace isolation itself was bypassed.

---

## 18. Advanced Topics

- **`auditd`**: The Linux Audit framework — detailed system call auditing for compliance and forensics.
- **`AppArmor`/`SELinux` profile authoring**: Writing custom policies for applications (`aa-genprof`, `audit2allow`).
- **Seccomp profiles**: Restricting which system calls a process (or container) can make — Docker's default seccomp profile blocks ~44 potentially dangerous syscalls.
- **CIS Benchmarks**: Industry-standard hardening checklists (CIS Ubuntu Linux Benchmark, CIS Docker Benchmark) — automated tools like `lynis`/`docker-bench-security` check compliance.
- **Intrusion Detection Systems (IDS)**: `AIDE`/`Tripwire` for file integrity monitoring, detecting unauthorized changes to system files.

---

## 19. Summary

- Security is layered (defense in depth): network (security groups) → host firewall (`ufw`/`iptables`) → SSH hardening → `fail2ban` → OS access control (users/sudo/MAC) → application → container.
- Always allow SSH before enabling a default-deny firewall; always test config changes (`sshd -t`) and verify in a new session before closing the current one.
- `fail2ban` automates IP banning based on log patterns — a complement to, not a replacement for, key-based SSH auth.
- SELinux/AppArmor (MAC) provide a security layer independent of traditional Unix permissions (DAC) — never permanently disable, fix policies instead.
- Linux capabilities enable least-privilege by granting specific root-like permissions instead of full root — directly used in Docker/Kubernetes security contexts.

**Connects To:**
- **Docker** → `--cap-drop`/`--cap-add`, AppArmor/SELinux profiles, non-root users, seccomp (Module 16).
- **Kubernetes** → `securityContext`, Pod Security Standards, Network Policies (Module 17).
- **AWS** → Security Groups as the network layer of defense in depth (Module 18).
- **Production Ops** → Hardening checklists as part of golden AMI/image creation (Module 20).

**Previous module:** [Module 12 — SSH and Remote Access](../module-12-ssh-and-remote-access/README.md) | **Next module:** [Module 14 — Storage and Disks](../module-14-storage-and-disks/README.md)
