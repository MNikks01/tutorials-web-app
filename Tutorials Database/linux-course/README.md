# Linux for DevOps & Cloud Engineers — A Complete Course for MERN Developers

> **Author's note for Nikhil:** This course is built specifically for someone who already thinks like a software engineer (React, Node.js, Express, MongoDB, Git, basic Docker) but has **zero professional Linux administration background**. We will not waste time on desktop Linux trivia or "how to install a GUI theme." Every topic is taught through the lens of: *"How does this help me run, debug, secure, and scale backend systems on Linux — on bare servers, in Docker, in Kubernetes, and in AWS/Azure/GCP?"*

---

## 1. Who This Course Is For

- Backend/full-stack engineers (MERN stack) transitioning into **DevOps Engineer** or **Cloud Engineer** roles.
- People comfortable writing JavaScript/TypeScript, using `git`, and running `docker run` / `docker build`, but who freeze when handed SSH access to a production Ubuntu server.
- Anyone who wants to understand **what actually happens under the hood** when:
  - `npm start` runs as a `systemd` service on a server
  - `docker run` starts a container (namespaces, cgroups, overlayfs)
  - `kubectl` schedules a pod onto a node
  - An EC2 instance boots, gets an IP, and serves traffic through Nginx

---

## 2. Learning Philosophy

Traditional Linux courses teach Linux as if you're going to be a **system administrator** managing a fleet of desktops or print servers. This course teaches Linux as the **operating system that everything in modern infrastructure runs on top of**:

```
                     ┌─────────────────────────────────────────┐
                     │              Your Application             │
                     │   (Node.js / Express / React build)       │
                     └─────────────────────────────────────────┘
                                       │
        ┌──────────────────────────────────────────────────────────┐
        │                     LINUX (the foundation)                 │
        │  processes · filesystem · users · permissions · networking │
        │  systemd · cgroups · namespaces · syscalls · the kernel    │
        └──────────────────────────────────────────────────────────┘
                │                 │                  │            │
          ┌─────────┐       ┌──────────┐      ┌────────────┐  ┌────────┐
          │  Docker │       │ Kubernetes│      │  AWS/EC2/   │  │ CI/CD  │
          │ (uses   │       │ (orchestr-│      │  Azure/GCP  │  │Jenkins │
          │ Linux   │       │ ates Linux│      │ (Linux VMs) │  │ GitHub │
          │ kernel  │       │ containers)│      │            │  │Actions │
          │ features)│      │           │      │            │  │        │
          └─────────┘       └──────────┘      └────────────┘  └────────┘
```

Every module follows the same 19-section structure so you always know what to expect, and every module ends with a **"Connects To"** thread linking the topic to Docker, Kubernetes, AWS, and CI/CD.

---

## 3. Repository Structure

```
linux-course/
├── README.md                          ← you are here
├── roadmap/                            ← 6-8 week study plan
├── module-01-linux-fundamentals/
├── module-02-filesystem/
├── module-03-file-operations/
├── module-04-permissions/
├── module-05-users-and-groups/
├── module-06-process-management/
├── module-07-networking/
├── module-08-package-management/
├── module-09-shell-scripting/
├── module-10-systemd-and-services/
├── module-11-logs-and-monitoring/
├── module-12-ssh-and-remote-access/
├── module-13-linux-security/
├── module-14-storage-and-disks/
├── module-15-linux-for-nodejs/
├── module-16-linux-for-docker/
├── module-17-linux-for-kubernetes/
├── module-18-linux-for-aws/
├── module-19-linux-for-cicd/
├── module-20-production-server-management/
├── projects/                           ← 10 hands-on, end-to-end projects
├── interview-preparation/              ← Linux/DevOps/Docker/K8s/AWS Q&A
└── cheatsheets/                        ← quick reference sheets
```

Each module folder contains:

```
module-XX-topic/
└── README.md   ← the full lesson (all 19 sections)
```

---

## 4. The 19-Section Module Format

Every module is structured identically so you can build a study rhythm:

1. **Introduction** – what the topic is, in plain language
2. **Why This Topic Matters** – why a DevOps/Cloud engineer needs it
3. **Theory** – the conceptual model
4. **Internal Working** – what the kernel/OS is actually doing
5. **Visual Diagrams (Mermaid)** – architecture/flow diagrams
6. **Detailed Explanations** – deep dives on the mechanics
7. **Command Syntax** – exact syntax for every relevant command
8. **Command Breakdown** – flag-by-flag explanations
9. **Real-World Examples** – realistic terminal sessions
10. **Production Use Cases** – how this is used at real companies
11. **Common Mistakes** – pitfalls and how to avoid them
12. **Best Practices** – production-grade conventions
13. **Security Considerations** – hardening and risk
14. **Hands-on Labs** – Beginner / Intermediate / Advanced labs with objectives, steps, expected output, troubleshooting
15. **Mini Assignments** – short exercises to reinforce learning
16. **Quiz Questions** – self-check with answers
17. **Interview Questions** – module-specific interview prep
18. **Advanced Topics** – stretch material for deeper understanding
19. **Summary** – recap + "Connects To" links to Docker/K8s/AWS/CI-CD

---

## 5. Prerequisites & Setup

### What you need
- A Linux environment to practice in. Pick **one**:
  - **Recommended:** A free-tier **AWS EC2 Ubuntu 22.04** instance (also doubles as practice for Module 18)
  - A local VM via **VirtualBox/UTM/Multipass** running Ubuntu 22.04 LTS
  - **WSL2** on Windows (good enough for most modules except systemd-heavy ones — WSL2 supports systemd now too)
  - Docker Desktop + `docker run -it ubuntu:22.04 bash` for quick command practice (note: this won't have systemd by default)
- An SSH client (built into macOS/Linux terminal; use Windows Terminal or PuTTY on Windows)
- Basic familiarity with terminal commands (you already have this from Git/Docker usage)

### Recommended setup for this course
```bash
# Launch an Ubuntu 22.04 t2.micro/t3.micro EC2 instance (free tier eligible)
# Then connect:
ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>

# Update the system
sudo apt update && sudo apt upgrade -y

# Install basic tools used throughout the course
sudo apt install -y curl wget git vim htop net-tools dnsutils tree unzip
```

---

## 6. How to Use This Course (6-8 Week Plan)

See [`roadmap/study-plan.md`](./roadmap/study-plan.md) for the full week-by-week breakdown. High level:

| Weeks | Focus |
|---|---|
| Week 1 | Linux fundamentals, filesystem, file operations, permissions, users/groups (Modules 1-5) |
| Week 2 | Process management, networking, package management, shell scripting (Modules 6-9) |
| Week 3 | systemd, logging/monitoring, SSH, security, storage (Modules 10-14) |
| Week 4 | Linux for Node.js + Linux for Docker (Modules 15-16) + Project 1, 2, 6 |
| Week 5 | Linux for Kubernetes + Linux for AWS (Modules 17-18) + Project 7 |
| Week 6 | Linux for CI/CD + Production Server Management (Modules 19-20) + Project 8, 9 |
| Week 7 | Projects 3, 4, 5, 10 (Nginx, SSL, automation scripts, hardened production server) |
| Week 8 | Interview preparation, cheatsheet review, mock scenarios, weak-area revision |

---

## 7. Hands-on Projects

| # | Project | Primary Skills |
|---|---|---|
| 1 | Host a Node.js API on Ubuntu Server | systemd, users, firewall, Nginx |
| 2 | Deploy a MERN Application on Linux | full stack deploy, MongoDB, build pipelines |
| 3 | Configure Nginx Reverse Proxy | networking, Nginx, load balancing basics |
| 4 | Deploy SSL with Let's Encrypt | certbot, TLS, auto-renewal |
| 5 | Create Automated Deployment Script | bash scripting, git hooks, zero-downtime |
| 6 | Deploy Application using Docker | Dockerfile, images, volumes, networking |
| 7 | Deploy Application on AWS EC2 | EC2, security groups, IAM, SSH |
| 8 | Create CI/CD Pipeline | GitHub Actions, self-hosted runners, deploy automation |
| 9 | Linux Monitoring Setup | node_exporter, Prometheus basics, alerts |
| 10 | Production-Ready Linux Server | hardening, backups, monitoring, all combined |

---

## 8. Interview Preparation & Cheatsheets

- [`interview-preparation/`](./interview-preparation/) — categorized interview questions with detailed answers (Linux core, DevOps, Docker, Kubernetes, AWS, scenario-based).
- [`cheatsheets/`](./cheatsheets/) — one-page references for commands, networking, permissions, SSH, bash, process management, Docker+Linux, K8s+Linux.

---

## 9. Conventions Used in This Course

- `$` prefix = run as a normal user
- `#` prefix = run as root (or with `sudo`)
- `<angle-brackets>` = placeholder values you must replace
- All Mermaid diagrams render natively on GitHub — view this repo on GitHub or in any Mermaid-compatible Markdown viewer (VS Code with the Markdown Preview Mermaid extension works great)

---

## 10. Progress Tracker

Copy this into your notes and check off modules as you complete them:

- [ ] Module 01 — Linux Fundamentals & Architecture
- [ ] Module 02 — Filesystem & Internals
- [ ] Module 03 — File Operations & Text Processing
- [ ] Module 04 — Permissions
- [ ] Module 05 — Users and Groups
- [ ] Module 06 — Process Management
- [ ] Module 07 — Networking
- [ ] Module 08 — Package Management
- [ ] Module 09 — Shell Scripting
- [ ] Module 10 — systemd and Services
- [ ] Module 11 — Logs and Monitoring
- [ ] Module 12 — SSH and Remote Access
- [ ] Module 13 — Linux Security
- [ ] Module 14 — Storage and Disks
- [ ] Module 15 — Linux for Node.js
- [ ] Module 16 — Linux for Docker
- [ ] Module 17 — Linux for Kubernetes
- [ ] Module 18 — Linux for AWS
- [ ] Module 19 — Linux for CI/CD
- [ ] Module 20 — Production Server Management
- [ ] Projects 1-10
- [ ] Interview Preparation
- [ ] Cheatsheets reviewed

Good luck, Nikhil — by the end of this, reading a production incident dashboard and SSHing into a server to fix it will feel as natural as debugging a React component.
