# Docker Mastery for MERN/DevOps Engineers

A complete, production-grade Docker curriculum built for experienced JavaScript/Node/MERN developers who want to become **DevOps Engineers, Platform Engineers, and Cloud Engineers**.

This is **not** a "run `docker run hello-world` and you're done" tutorial. It goes deep into Linux internals, Docker Engine architecture, the OCI ecosystem, networking, storage, security, performance, CI/CD, AWS, and Kubernetes-readiness — while constantly relating concepts back to the Node.js/Express/MongoDB/React stack you already know.

---

## Who This Is For

You are:

- A MERN stack developer with 5+ years of React, 3+ years backend (Node/Express/Mongo)
- Comfortable with JavaScript/TypeScript, Git/GitHub, and Linux fundamentals
- New to Docker, Kubernetes, and AWS
- Aiming for DevOps / Platform / Cloud Engineer roles

This course assumes that background. It will **not** spend time explaining what an API is or how `npm install` works — but it **will** spend a lot of time on namespaces, cgroups, OverlayFS, the container runtime stack, and how all of this maps to the apps you already build.

---

## How This Course Is Structured

```
docker-course/
├── README.md                          ← you are here
├── roadmap/                           ← suggested learning path & timeline
├── module-01-introduction-to-containers/
├── module-02-docker-fundamentals/
├── module-03-docker-architecture/
├── module-04-images/
├── module-05-containers/
├── module-06-dockerfile/
├── module-07-volumes/
├── module-08-networking/
├── module-09-docker-compose/
├── module-10-container-registries/
├── module-11-multi-stage-builds/
├── module-12-production-nodejs/
├── module-13-production-mern/
├── module-14-monitoring-and-logs/
├── module-15-security/
├── module-16-performance/
├── module-17-debugging/
├── module-18-docker-in-cicd/
├── module-19-docker-in-aws/
├── module-20-docker-and-kubernetes/
├── projects/                          ← 10 end-to-end projects
├── interview-preparation/             ← Docker + DevOps interview Q&A
└── cheatsheets/                       ← quick-reference sheets
```

### Every Module Follows the Same Template

1. **Introduction** — what we're covering and why it matters
2. **Why This Topic Exists** — the historical/engineering motivation
3. **Problem It Solves** — the pain points before this existed
4. **Internal Architecture** — what's happening under the hood (Linux kernel, Docker Engine, OCI, etc.)
5. **Visual Diagrams** — Mermaid diagrams for every major flow
6. **Detailed Explanations** — concepts explained from first principles
7. **Step-by-Step Examples** — copy-paste-able commands and code
8. **Real-World Use Cases** — how companies actually use this
9. **Production Use Cases** — what changes when you go to prod
10. **Common Mistakes** — pitfalls that trip up engineers (including senior ones)
11. **Best Practices** — the "do it this way" checklist
12. **Security Considerations** — what to lock down and why
13. **Hands-On Labs** — Beginner / Intermediate / Advanced labs with objectives, steps, expected output, verification, and troubleshooting
14. **Assignments** — exercises to cement the concept
15. **Interview Questions** — module-specific Q&A
16. **Advanced Concepts** — deeper rabbit holes for the curious
17. **Summary** — recap + what's next

---

## Prerequisites

Before starting, make sure you have:

- A Linux, macOS, or Windows (with WSL2) machine
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) or Docker Engine installed
- A terminal you're comfortable in (bash/zsh)
- Git and GitHub account
- A code editor (VS Code recommended)
- Basic familiarity with Linux commands (`ls`, `cd`, `cat`, `grep`, `ps`, `kill`, `chmod`, `chown`)
- An AWS Free Tier account (for Module 19 and AWS-related projects)
- A Docker Hub account (free)

Verify your installation:

```bash
docker --version
docker compose version
docker run hello-world
```

---

## How to Use This Course

1. Go through modules **in order** for modules 1–11 (these build on each other — architecture → images → containers → Dockerfile → volumes → networking → compose).
2. Modules 12–20 can be reordered slightly based on your immediate goals, but the recommended order matches the numbering.
3. **Do every lab.** Reading about namespaces is not the same as running `unshare` and watching a process get its own PID 1.
4. After each module, attempt the assignments **before** checking solutions.
5. Use the `cheatsheets/` folder as your daily-driver reference once you start working hands-on.
6. Use `interview-preparation/` in the final 1–2 weeks before interviews.
7. Build all 10 projects in `projects/` — they are designed to mirror real DevOps tasks you'll be asked to do in interviews and on the job.

---

## What You'll Be Able to Do After This Course

- Explain exactly what happens, at the kernel level, when you run `docker run nginx`
- Write production-grade, multi-stage, security-hardened Dockerfiles for Node.js/TypeScript/MERN apps
- Design Docker networking and volume strategies for multi-service applications
- Build a full Docker Compose stack (Node + MongoDB + Redis) with secrets and environment management
- Scan images for vulnerabilities and apply least-privilege hardening
- Set up CI/CD pipelines (GitHub Actions, Jenkins) that build, test, scan, and deploy containers
- Push images to Amazon ECR and deploy to ECS/Fargate/EC2
- Debug containers in production using `exec`, `logs`, `inspect`, `stats`, and strace-level techniques
- Walk into a Kubernetes course (or job) already understanding the container layer K8s sits on top of

---

## Next Step

Start with [`roadmap/README.md`](./roadmap/README.md) for your suggested study plan, then head into [`module-01-introduction-to-containers/`](./module-01-introduction-to-containers/).
