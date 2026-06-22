# Module 08: Package Management

> **Module focus:** How Linux distributions install, update, and remove software — `apt`/`dpkg` (Debian/Ubuntu), `yum`/`dnf`/`rpm` (RHEL/Amazon Linux) — and how this directly shapes Docker image design.

---

## 1. Introduction

Package managers handle installing software and its dependencies. As a DevOps engineer, you'll use them constantly: provisioning servers, writing Dockerfiles (`RUN apt-get install -y ...`), and troubleshooting "command not found" errors. This module covers Debian-based (`apt`/`dpkg` — Ubuntu, used in most examples) and Red Hat-based (`yum`/`dnf`/`rpm` — Amazon Linux, CentOS/RHEL/Rocky) systems, plus how package management decisions directly affect Docker image size and security.

---

## 2. Why This Topic Matters

- Every Dockerfile starts with a base image and almost always has a `RUN apt-get update && apt-get install -y ...` or `apk add` line — getting this wrong causes huge images, broken builds, or security vulnerabilities.
- **"Why is my Docker image 1.2GB when the app is 50MB?"** — usually package management hygiene (not cleaning apt cache, installing build tools that aren't needed at runtime).
- Different base images use different package managers: `ubuntu`/`debian` → `apt`; `amazonlinux`/`centos`/`rockylinux` → `yum`/`dnf`; `alpine` → `apk`.
- Provisioning EC2 instances, setting up CI runners, and installing dependencies (Node.js, Docker itself, monitoring agents) all go through package managers.

---

## 3. Theory

### 3.1 Package Manager Layers

```mermaid
flowchart TB
    A["High-level package manager<br/>(apt, yum, dnf)<br/>resolves dependencies,<br/>downloads from repos"]
    B["Low-level package tool<br/>(dpkg, rpm)<br/>installs/removes individual<br/>.deb / .rpm files"]
    C["Package files<br/>(.deb / .rpm)<br/>contain binaries, configs,<br/>metadata, scripts"]
    D["System filesystem<br/>(/usr/bin, /etc, /lib, etc.)"]
    A --> B --> C --> D
```

- **`dpkg`/`rpm`**: Low-level tools that install individual package files but DON'T resolve dependencies automatically.
- **`apt`/`yum`/`dnf`**: High-level tools that manage repositories, resolve and install dependencies automatically, and handle upgrades.

### 3.2 Repositories and Package Metadata

Package managers maintain a local cache of available packages from configured **repositories** (remote servers hosting package files + metadata). `apt update` / `yum makecache` refreshes this metadata (it does NOT install/upgrade anything by itself — a common point of confusion).

```mermaid
sequenceDiagram
    participant User
    participant APT as apt
    participant Cache as Local cache<br/>(/var/lib/apt/lists)
    participant Repo as Remote repository<br/>(e.g., archive.ubuntu.com)

    User->>APT: apt update
    APT->>Repo: Fetch package index
    Repo-->>APT: Package list + versions + checksums
    APT->>Cache: Store metadata locally

    User->>APT: apt install nginx
    APT->>Cache: Resolve nginx + dependencies
    APT->>Repo: Download .deb files
    Repo-->>APT: nginx.deb, libssl.deb, ...
    APT->>APT: dpkg -i (install each .deb)
```

---

## 4. Internal Working

### 4.1 What Happens During `apt-get install`

1. `apt` reads `/etc/apt/sources.list` and `/etc/apt/sources.list.d/*` for repository URLs.
2. Resolves the dependency tree for the requested package (and reports if conflicts exist).
3. Downloads `.deb` files to `/var/cache/apt/archives/`.
4. Calls `dpkg -i` to unpack and install each `.deb` (extracting files to their target locations, running pre/post-install scripts).
5. Updates `/var/lib/dpkg/status` (the local database of installed packages).

### 4.2 Why Docker Images Layer Package Installs Carefully

```mermaid
flowchart TB
    subgraph Bad["BAD: Separate RUN layers"]
        B1["RUN apt-get update"] --> B2["RUN apt-get install -y curl"]
        B2 --> B3["RUN apt-get install -y vim"]
        B3 --> NOTE1["Each layer caches the OLD<br/>package index from layer 1 -<br/>layer 2 may install stale/wrong<br/>versions if rebuilt later"]
    end
    subgraph Good["GOOD: Single RUN layer"]
        G1["RUN apt-get update && \\<br/>apt-get install -y --no-install-recommends \\<br/>curl vim && \\<br/>rm -rf /var/lib/apt/lists/*"]
        G1 --> NOTE2["Single layer, cache cleaned,<br/>smaller image, consistent"]
    end
```

This is one of the most common Dockerfile review comments — and directly stems from understanding `apt`'s cache/layer model.

---

## 5. Visual Diagrams

### 5.1 Debian vs Red Hat Package Ecosystem Comparison

```mermaid
flowchart LR
    subgraph Debian["Debian/Ubuntu Family"]
        APT["apt / apt-get"] --> DPKG["dpkg"] --> DEB[".deb files"]
    end
    subgraph RedHat["Red Hat Family (RHEL/CentOS/Amazon Linux)"]
        DNF["dnf / yum"] --> RPM["rpm"] --> RPMFILE[".rpm files"]
    end
    subgraph Alpine["Alpine (common in Docker)"]
        APK["apk"] --> APKFILE[".apk files<br/>(musl libc, much smaller)"]
    end
```

---

## 6. Detailed Explanations

### 6.1 The `apt update` vs `apt upgrade` Distinction (Critical!)

```bash
sudo apt update    # Refresh package index/metadata - does NOT install/upgrade anything
sudo apt upgrade   # Upgrade all installed packages to latest available versions (per refreshed index)
sudo apt full-upgrade   # Like upgrade, but can remove packages if needed to resolve dependencies
```

A `Dockerfile` should ALWAYS combine `update` and `install` in the SAME `RUN` command — never split across layers, and never run `apt upgrade` in a Dockerfile (it makes builds non-reproducible).

### 6.2 Searching, Installing, Removing

```bash
apt search nginx              # search for a package
apt show nginx                # show details (version, dependencies, description)
sudo apt install nginx        # install
sudo apt remove nginx         # remove (keeps config files)
sudo apt purge nginx          # remove including config files
sudo apt autoremove            # remove orphaned dependencies no longer needed
dpkg -l | grep nginx           # list installed packages matching pattern
dpkg -L nginx                  # list files installed by a package
dpkg -S /usr/sbin/nginx        # find which package owns a file
```

### 6.3 Red Hat / Amazon Linux Equivalents

```bash
sudo yum install nginx         # or: sudo dnf install nginx (dnf is the modern replacement for yum)
sudo yum remove nginx
yum search nginx
yum info nginx
rpm -qa | grep nginx           # list installed packages
rpm -ql nginx                  # list files in a package
rpm -qf /usr/sbin/nginx        # find package owning a file
```

| Debian/Ubuntu | Red Hat/Amazon Linux | Purpose |
|---|---|---|
| `apt update` | `yum makecache` / `dnf makecache` | Refresh package index |
| `apt install PKG` | `yum install PKG` / `dnf install PKG` | Install package |
| `apt remove PKG` | `yum remove PKG` | Remove package |
| `dpkg -l` | `rpm -qa` | List installed packages |
| `dpkg -L PKG` | `rpm -ql PKG` | List files in package |
| `apt-cache search` | `yum search` | Search for packages |

---

## 7. Command Syntax

```bash
apt update
apt upgrade
apt install [-y] PACKAGE
apt remove PACKAGE
apt purge PACKAGE
apt autoremove
apt search QUERY
apt show PACKAGE
dpkg -i FILE.deb
dpkg -l [PATTERN]
dpkg -L PACKAGE
dpkg -S FILE
yum/dnf install PACKAGE
rpm -qa
rpm -ql PACKAGE
```

---

## 8. Command Breakdown

### `apt` / `apt-get`

| What it does | High-level Debian/Ubuntu package manager — handles dependencies and repositories |
|---|---|
| **Syntax** | `apt [update\|upgrade\|install\|remove\|purge\|autoremove\|search\|show] [OPTIONS] [PACKAGE]` |
| **Options** | `-y` (assume yes — required for non-interactive scripts/Dockerfiles); `--no-install-recommends` (skip optional "recommended" packages — smaller installs) |
| **Examples** | `sudo apt update && sudo apt install -y --no-install-recommends curl ca-certificates`; `apt list --installed \| grep nginx` |
| **Production use case** | Every server provisioning script and most Dockerfiles based on Debian/Ubuntu start with an `apt update && apt install` line |
| **Troubleshooting** | "Unable to locate package" → run `apt update` first (stale/missing index); "E: Could not get lock /var/lib/dpkg/lock" → another apt/dpkg process is running (or crashed and left a stale lock — check with `ps aux \| grep apt` before removing the lock file) |

### `dpkg`

| What it does | Low-level Debian package tool — installs/queries individual `.deb` files, no dependency resolution |
|---|---|
| **Syntax** | `dpkg [-i\|-r\|-l\|-L\|-S] [PACKAGE\|FILE]` |
| **Options** | `-i FILE.deb` install a local .deb file; `-l` list installed packages; `-L PKG` list files installed by package; `-S FILE` find which package owns a file |
| **Examples** | `sudo dpkg -i ./custom-app_1.0_amd64.deb`; `dpkg -S /etc/nginx/nginx.conf` (shows: `nginx-common: /etc/nginx/nginx.conf`) |
| **Production use case** | Installing a custom internal `.deb` package built by your CI pipeline (e.g., a compiled internal tool) |
| **Troubleshooting** | `dpkg -i` failing with dependency errors — run `sudo apt-get install -f` afterward to automatically fetch and fix missing dependencies |

### `yum` / `dnf`

| What it does | High-level Red Hat-family package manager (Amazon Linux, CentOS, RHEL, Rocky) |
|---|---|
| **Syntax** | `yum/dnf [install\|remove\|update\|search\|info] [OPTIONS] [PACKAGE]` |
| **Options** | `-y` assume yes; `--enablerepo=REPO` enable an additional repository |
| **Examples** | `sudo dnf install -y nginx`; `sudo amazon-linux-extras install nginx1` (Amazon Linux 2 specific extras mechanism) |
| **Production use case** | Provisioning Amazon Linux 2 / RHEL EC2 instances — `dnf` is the modern tool (`yum` still works as an alias on most systems) |
| **Troubleshooting** | "No package X available" on Amazon Linux often means it's in an "extras" repo — check `amazon-linux-extras list` |

### `rpm`

| What it does | Low-level Red Hat package tool (analogous to `dpkg`) |
|---|---|
| **Syntax** | `rpm [-qa\|-ql\|-qf\|-i] [PACKAGE\|FILE]` |
| **Options** | `-qa` query all installed; `-ql PKG` list files; `-qf FILE` find owning package; `-i FILE.rpm` install |
| **Examples** | `rpm -qa \| grep openssl`; `rpm -qf /usr/bin/python3` |
| **Production use case** | Auditing installed package versions for security compliance (`rpm -qa --queryformat '%{NAME} %{VERSION}\n'`) |

---

## 9. Real-World Examples

```bash
# Typical Dockerfile pattern for Ubuntu/Debian-based images
# RUN apt-get update && apt-get install -y --no-install-recommends \
#       curl \
#       ca-certificates \
#       gnupg \
#     && rm -rf /var/lib/apt/lists/*

# Install Node.js on Ubuntu via NodeSource repository (common production pattern)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Audit installed packages for a specific tool
dpkg -l | grep -i docker
which docker
dpkg -S $(which docker)

# Find disk space used by apt cache, and clean it
du -sh /var/cache/apt/archives/
sudo apt-get clean

# On Amazon Linux 2: install Docker
sudo yum update -y
sudo yum install -y docker
sudo systemctl enable --now docker
```

---

## 10. Production Use Cases

1. **Dockerfile optimization**: Combining `apt-get update && apt-get install -y X && rm -rf /var/lib/apt/lists/*` in a SINGLE `RUN` layer to minimize image size and avoid stale-cache bugs.
2. **Multi-stage Docker builds**: Using `apt-get install build-essential` in a "builder" stage (for compiling native Node.js modules) but NOT including those build tools in the final runtime image.
3. **Server provisioning automation** (Ansible/Terraform user-data scripts): `apt-get update && apt-get install -y nginx nodejs` as part of EC2 instance bootstrapping.
4. **Security patching**: Running `apt-get update && apt-get upgrade -y` (carefully, with testing) on servers as part of patch management — NOT inside Docker images (rebuild from updated base image instead).
5. **Pinning versions for reproducibility**: `apt-get install -y nginx=1.18.0-0ubuntu1` to ensure consistent versions across environments.

---

## 11. Common Mistakes

1. **Running `apt-get update` in a separate `RUN` layer from `apt-get install`** — Docker's layer caching can serve a stale index, causing "package not found" or installing unexpectedly old versions on rebuild.
2. **Not cleaning `/var/lib/apt/lists/*`** after install in Dockerfiles — adds tens of MBs to every image layer unnecessarily.
3. **Running `apt upgrade` inside a Dockerfile** — non-reproducible builds (different results depending on when you build).
4. **Forgetting `-y`** in scripts/Dockerfiles — the command hangs waiting for interactive confirmation (catastrophic in CI).
5. **Installing unnecessary packages** (`build-essential`, full `git`, docs) in production runtime images — bloats image size and increases attack surface; use multi-stage builds.
6. **Mixing package managers** (e.g., installing Node.js via both `apt` and `nvm`/manual download) — leads to PATH conflicts and version confusion.

---

## 12. Best Practices

- Combine `update` + `install` + cache cleanup in a single Dockerfile `RUN` layer.
- Use `--no-install-recommends` (apt) to avoid pulling in unnecessary "recommended" packages.
- Use multi-stage Docker builds: install build tools only in the builder stage.
- Pin specific package versions for reproducible builds where version drift matters.
- Prefer official vendor repositories (e.g., NodeSource for Node.js) over outdated distro-default versions.
- Regularly audit installed packages (`dpkg -l` / `rpm -qa`) for unused/vulnerable software.

---

## 13. Security Considerations

- **Always verify package sources**: adding third-party repositories (`apt-add-repository`, custom `.list` files) means trusting that repo's signing key — only add trusted sources.
- **Keep base images and packages patched**: most container vulnerability scans (Trivy, Snyk) flag outdated packages in the OS layer of Docker images — rebuild images regularly from updated base images rather than patching running containers.
- **Minimize installed packages**: every package is a potential vulnerability — `--no-install-recommends` and multi-stage builds reduce attack surface.
- **`apt-key`/GPG verification**: package managers verify package signatures against trusted keys — never disable signature verification (`--allow-unauthenticated` flags) in production.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Package Management Basics

**Objective:** Practice searching, installing, and querying packages.

**Steps:**
```bash
sudo apt update
apt search "text editor" | head -10
sudo apt install -y tree
tree --version
dpkg -L tree | head -10
dpkg -S /usr/bin/tree
sudo apt remove -y tree
```

**Expected Output:** `tree` installs successfully, `dpkg -L` shows its installed files, `dpkg -S` confirms which package owns the binary, and removal cleans it up.

---

### Lab 2 (Intermediate): Dockerfile Layer Optimization

**Objective:** Compare image sizes between a "bad" and "good" Dockerfile pattern.

**Steps:**
```bash
mkdir -p ~/labs/apt-demo && cd ~/labs/apt-demo

# BAD Dockerfile
cat > Dockerfile.bad << 'EOF'
FROM ubuntu:22.04
RUN apt-get update
RUN apt-get install -y curl
RUN apt-get install -y vim
EOF

# GOOD Dockerfile
cat > Dockerfile.good << 'EOF'
FROM ubuntu:22.04
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl \
      vim \
    && rm -rf /var/lib/apt/lists/*
EOF

docker build -t apt-bad -f Dockerfile.bad .
docker build -t apt-good -f Dockerfile.good .

docker images | grep apt-
```

**Expected Output:** `apt-good` should be noticeably smaller than `apt-bad` due to the cleaned apt cache. (Difference may be modest with just curl/vim, but scales significantly with more packages.)

**Troubleshooting:** If Docker isn't available in your environment, this lab can be done conceptually by computing `du -sh /var/lib/apt/lists/` before and after `rm -rf` on a real Ubuntu host.

---

### Lab 3 (Advanced): Audit and Minimize a Server's Installed Packages

**Objective:** Identify unnecessary packages on a system (security/size audit).

**Steps:**
```bash
# List all manually-installed packages (not pulled in as dependencies)
apt-mark showmanual | sort

# Find packages that are no longer needed
apt-get autoremove --dry-run

# Check disk usage of package cache
du -sh /var/cache/apt/archives/

# For each manually installed package, show description (helps decide what's needed)
for pkg in $(apt-mark showmanual); do
  echo "=== $pkg ==="
  apt-cache show "$pkg" 2>/dev/null | grep -m1 "^Description"
done | head -40
```

**Expected Output:** A list of manually-installed packages with descriptions, plus any orphaned dependencies identified by `autoremove --dry-run` (which does NOT remove anything — safe to run).

**Troubleshooting:** Always use `--dry-run` first before running `apt-get autoremove` for real — it can occasionally flag packages still needed indirectly.

---

## 15. Mini Assignments

1. Write the Dockerfile `RUN` line to install `curl`, `git`, and `jq` on an Ubuntu base image, following best practices (single layer, no recommends, cache cleanup).
2. Explain the difference between `apt remove` and `apt purge`.
3. On an Amazon Linux 2 system, what command would you use to install Docker, and how does it differ from the Ubuntu equivalent?
4. Research: what is `apt-mark hold`, and when might you use it in production?

---

## 16. Quiz Questions

1. **What's the difference between `apt update` and `apt upgrade`?**
   <details><summary>Answer</summary>`apt update` refreshes the local package index/metadata from repositories — it doesn't install or change anything. `apt upgrade` actually upgrades installed packages to the latest versions available per that (already-refreshed) index.</details>

2. **Why should `apt-get update` and `apt-get install` always be in the same Dockerfile `RUN` instruction?**
   <details><summary>Answer</summary>Docker caches each `RUN` layer independently. If `update` is in a separate (cached) layer from `install`, a rebuild may reuse the old cached `update` layer with a stale package index, potentially failing to find packages or installing outdated/inconsistent versions. Combining them in one layer ensures the index is always fresh relative to the install.</details>

3. **What's the relationship between `apt` and `dpkg`?**
   <details><summary>Answer</summary>`apt` is a high-level tool that manages repositories and resolves dependencies, then calls `dpkg` (the low-level tool) to actually unpack and install the individual `.deb` package files.</details>

4. **What is the Red Hat/Amazon Linux equivalent of `dpkg -L nginx`?**
   <details><summary>Answer</summary>`rpm -ql nginx` — lists all files installed by the `nginx` package.</details>

5. **Why do production Dockerfiles often use multi-stage builds with respect to package management?**
   <details><summary>Answer</summary>To install build-time dependencies (compilers, build-essential, dev headers needed for compiling native Node.js modules, etc.) in an intermediate "builder" stage, then copy only the compiled artifacts into a clean final stage — keeping the production image free of build tools, smaller, and with less attack surface.</details>

---

## 17. Interview Questions

1. **Q: You're reviewing a Dockerfile and see `RUN apt-get update` and `RUN apt-get install -y nodejs` on separate lines. What's wrong with this, and how would you fix it?**
   **A:** This splits the package index refresh and the install into separate cached layers. If the Dockerfile is rebuilt later (e.g., adding another package in a new `RUN apt-get install` line), Docker may reuse the cached `apt-get update` layer from much earlier, resulting in an outdated package index — potentially causing "package not found" errors for newer packages, or installing older versions than expected. The fix is to combine them: `RUN apt-get update && apt-get install -y nodejs && rm -rf /var/lib/apt/lists/*` — ensuring the index is always fresh at install time, in a single layer, with cache cleanup to reduce image size.

2. **Q: How would you reduce the size of a Docker image that currently uses `python:3.11` as its base and installs several build tools via apt?**
   **A:** Several approaches, often combined: (1) Use a multi-stage build — install build tools (`gcc`, `build-essential`, dev headers) in a "builder" stage, compile/install Python packages there, then copy only the resulting virtualenv/site-packages into a clean final stage without build tools. (2) Use a slimmer base image (`python:3.11-slim`) which excludes many unnecessary packages by default. (3) Use `--no-install-recommends` and clean `/var/lib/apt/lists/*` after installs. (4) Consider Alpine-based images (`python:3.11-alpine`) for even smaller size, while being aware of musl libc compatibility considerations for some Python packages with C extensions.

3. **Q: What's the difference between `apt-get install build-essential` and what you'd typically want in a production runtime image?**
   **A:** `build-essential` includes compilers (gcc, g++), make, and related tools needed to COMPILE software — required when installing packages with native extensions (e.g., some npm packages with C++ bindings, or compiling from source). A production runtime image typically doesn't need to compile anything at runtime — it just needs the compiled binaries/libraries to RUN. Including `build-essential` in the final image unnecessarily increases size (often by hundreds of MB) and attack surface. The standard pattern is to install `build-essential` only in a multi-stage build's intermediate "builder" stage, then copy just the build artifacts (e.g., `node_modules`, compiled binaries) to the final stage.

4. **Q: How would you find out which package provides a specific binary or config file on a Linux system, and why is this useful?**
   **A:** On Debian/Ubuntu: `dpkg -S /path/to/file`; on Red Hat-family: `rpm -qf /path/to/file`. This is useful for: identifying what to remove if a tool is unwanted, determining which package to update/patch when a CVE is reported for a specific binary/library, and understanding dependencies before removing a package (to avoid breaking other software that depends on the same package).

5. **Q: Your CI pipeline's Docker build started failing with "Unable to locate package X" after working fine yesterday. The Dockerfile hasn't changed. What might be happening, and how would you investigate?**
   **A:** Possible causes: (1) Docker build cache is using a stale `apt-get update` layer (if `update` and `install` were split across layers — though if the Dockerfile didn't change, the cache would normally be consistent... unless a `--no-cache` build is now pulling fresh and the package was removed/renamed upstream). (2) The package was actually removed, renamed, or moved to a different repository/release upstream (Debian/Ubuntu repos do change over time). (3) A transient repository mirror issue. To investigate: run the build with `--no-cache` to rule out caching; check if the package still exists by searching the distro's package archive website for that release; check if a repository URL in `sources.list` has changed or is unreachable; consider pinning to a specific base image digest (not just `:latest` or even a version tag, which can have its underlying packages updated) for more reproducible builds.

---

## 18. Advanced Topics

- **`apt-mark hold`/`unhold`**: Pin specific packages to prevent accidental upgrades during `apt upgrade`.
- **Custom APT repositories**: Setting up an internal package repository for distributing internal tools/configs.
- **`debootstrap`**: Building minimal Debian root filesystems from scratch (relevant to understanding how base Docker images are constructed).
- **Alpine's `apk`**: `apk add --no-cache PACKAGE` — the `--no-cache` flag avoids needing a separate cache-clean step, a pattern very common in Alpine-based Dockerfiles.
- **Software Bill of Materials (SBOM)**: Tools like `syft` generate SBOMs from installed packages — increasingly required for supply-chain security compliance.

---

## 19. Summary

- `apt`/`yum`/`dnf` are high-level package managers (handle dependencies, repositories); `dpkg`/`rpm` are low-level tools (install individual package files).
- `update` refreshes metadata; `install`/`upgrade` actually change installed software — never confuse the two.
- Dockerfile package management hygiene (single-layer update+install+cleanup, `--no-install-recommends`, multi-stage builds) directly determines image size and security posture.
- Different base images use different package managers — know which applies to your chosen distro (`apt` for Debian/Ubuntu, `yum`/`dnf` for RHEL/Amazon Linux, `apk` for Alpine).

**Connects To:**
- **Docker** → Image size optimization, multi-stage builds, base image selection (Module 16).
- **AWS** → Provisioning EC2 instances (Amazon Linux uses `yum`/`dnf`), installing CloudWatch agent, Docker, etc. (Module 18).
- **CI/CD** → Build agent setup, dependency installation steps in pipelines (Module 19).
- **Security** → Vulnerability scanning of OS packages in container images (Module 13).

**Previous module:** [Module 07 — Networking](../module-07-networking/README.md) | **Next module:** [Module 09 — Shell Scripting](../module-09-shell-scripting/README.md)
