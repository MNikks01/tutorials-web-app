# 6-8 Week Study Plan

This plan assumes **8-10 hours/week** (roughly 1.5-2 hours/day, 5-6 days/week). Adjust pace as needed — the goal is depth, not speed.

---

## Week 1 — Linux Foundations

| Day | Topic | Module |
|---|---|---|
| 1 | Linux architecture, kernel vs user space, distros, shell basics | Module 01 |
| 2 | Filesystem hierarchy, inodes, mounts | Module 02 |
| 3 | File operations, `find`/`grep`/text processing | Module 03 |
| 4 | Permissions, `chmod`/`chown`, ACLs | Module 04 |
| 5 | Users, groups, sudo | Module 05 |
| 6 | Review + Beginner labs from Modules 1-5 | — |
| 7 | Rest / catch-up | — |

**Milestone:** Comfortably navigate a Linux filesystem, manage files/permissions/users without referencing docs.

---

## Week 2 — Processes, Networking, Automation

| Day | Topic | Module |
|---|---|---|
| 1 | Process management, signals, `ps`/`top`/`htop` | Module 06 |
| 2 | Networking stack, DNS, `ss`/`curl`/`dig` | Module 07 |
| 3 | Package management (`apt`, `dpkg`) | Module 08 |
| 4-5 | Shell scripting (variables, loops, functions, real scripts) | Module 09 |
| 6 | Review + Intermediate labs | — |
| 7 | Rest / catch-up | — |

**Milestone:** Write a bash script that checks disk usage, restarts a service if down, and logs results.

---

## Week 3 — Services, Observability, Access, Security, Storage

| Day | Topic | Module |
|---|---|---|
| 1 | systemd unit files, `systemctl`, `journalctl` | Module 10 |
| 2 | Logs, log rotation, monitoring basics | Module 11 |
| 3 | SSH keys, tunneling, `scp`/`rsync` | Module 12 |
| 4 | Firewalls, hardening, SELinux/AppArmor basics | Module 13 |
| 5 | Disks, partitions, LVM, volumes | Module 14 |
| 6 | Review + Advanced labs | — |
| 7 | Rest / catch-up | — |

**Milestone:** Create a systemd service for a Node.js app, view its logs with `journalctl`, SSH in via key-based auth only.

---

## Week 4 — Node.js + Docker on Linux

| Day | Topic | Module |
|---|---|---|
| 1-2 | Linux for Node.js (PM2, env vars, reverse proxy basics) | Module 15 |
| 3-4 | Linux for Docker (namespaces, cgroups, overlayfs, Dockerfile internals) | Module 16 |
| 5 | **Project 1** — Host Node.js API on Ubuntu Server | projects/ |
| 6 | **Project 6** — Deploy Application using Docker | projects/ |
| 7 | Rest / catch-up | — |

**Milestone:** Run the same Node.js app two ways — as a systemd service, and as a Docker container — and articulate the differences in isolation/resource control.

---

## Week 5 — Kubernetes + AWS

| Day | Topic | Module |
|---|---|---|
| 1-2 | Linux for Kubernetes (pods, kubelet, CNI, security contexts) | Module 17 |
| 3-4 | Linux for AWS (EC2, IAM, security groups, EBS) | Module 18 |
| 5-6 | **Project 7** — Deploy Application on AWS EC2 | projects/ |
| 7 | Rest / catch-up | — |

**Milestone:** Deploy a containerized app to an EC2 instance and explain how the same app would run differently inside a Kubernetes pod.

---

## Week 6 — CI/CD + Production Operations

| Day | Topic | Module |
|---|---|---|
| 1-2 | Linux for CI/CD (runners, agents, deployment permissions) | Module 19 |
| 3-4 | Production server management (hardening, backups, scaling) | Module 20 |
| 5-6 | **Project 8** — Create CI/CD Pipeline | projects/ |
| 7 | **Project 9** — Linux Monitoring Setup | projects/ |

**Milestone:** A GitHub Actions workflow that SSHs into your server and redeploys your app automatically on push to `main`.

---

## Week 7 — Capstone Projects

| Day | Topic |
|---|---|
| 1-2 | **Project 2** — Deploy a MERN Application on Linux |
| 3 | **Project 3** — Configure Nginx Reverse Proxy |
| 4 | **Project 4** — Deploy SSL with Let's Encrypt |
| 5 | **Project 5** — Create Automated Deployment Script |
| 6-7 | **Project 10** — Production-Ready Linux Server (combine everything) |

---

## Week 8 — Interview Preparation

| Day | Focus |
|---|---|
| 1 | Linux core interview questions |
| 2 | DevOps Linux questions |
| 3 | Docker + Linux questions |
| 4 | Kubernetes + Linux questions |
| 5 | AWS + Linux questions |
| 6 | Scenario-based / troubleshooting questions (mock interview style) |
| 7 | Cheatsheet review, weak-area revision, final self-assessment |

---

## Tips for Success

1. **Type every command yourself.** Don't copy-paste — muscle memory matters in interviews and incidents.
2. **Break things on purpose.** Delete a config, kill a process, fill a disk — then fix it. This is how real DevOps skill is built.
3. **Keep a "war stories" log.** Every time something breaks and you fix it, write down: what broke, how you diagnosed it, how you fixed it. This becomes interview gold.
4. **Always ask "how does this map to Docker/K8s/AWS?"** — every module reinforces this connection deliberately.
5. **Use a real cloud VM**, not just your laptop, from Week 1 onward — local environments hide a lot of real-world friction (networking, permissions, SSH).
