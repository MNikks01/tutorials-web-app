# Learning Roadmap

## Your Starting Point

You already have:

- Strong JS/TS, Node/Express, MongoDB, React, Git
- Linux fundamentals (filesystem, processes, permissions, basic shell)
- Beginner-level Docker, Kubernetes, AWS exposure

Your gap is the **infrastructure and operations layer**: how applications are packaged, isolated, networked, deployed, monitored, and secured at scale. This roadmap closes that gap module by module.

---

## Suggested Timeline (10–12 Weeks, ~8–10 hrs/week)

| Week | Modules | Focus | Outcome |
|------|---------|-------|---------|
| 1 | 01, 02 | Containers vs VMs, Docker basics | Run, stop, inspect containers confidently |
| 2 | 03 | Docker architecture & Linux internals | Explain `docker run nginx` end-to-end |
| 3 | 04, 05 | Images & containers deep dive | Master every image/container command |
| 4 | 06 | Dockerfile mastery | Write production-grade Dockerfiles from scratch |
| 5 | 07, 08 | Volumes & networking | Persist data, design multi-container networking |
| 6 | 09, 11 | Compose + multi-stage builds | Build a Node+Mongo+Redis stack with optimized images |
| 7 | 10, 12 | Registries + production Node.js | Push to ECR/Hub, dockerize Express/REST/GraphQL/TS APIs |
| 8 | 13 | Production MERN | Full MERN stack containerized & composed |
| 9 | 14, 15 | Monitoring, logging, security | Add observability and harden images |
| 10 | 16, 17 | Performance & debugging | Optimize builds, debug production issues |
| 11 | 18, 19 | CI/CD + AWS | GitHub Actions/Jenkins pipelines, ECS/Fargate deploys |
| 12 | 20 + Projects | Kubernetes prep + capstone projects | Ready for a K8s course and DevOps interviews |

---

## Parallel Track: Projects

Don't wait until the end to start projects. Map them to modules as you go:

| Project | Start After Module |
|---------|--------------------|
| Project 1 – Dockerize Node.js Application | Module 06 |
| Project 2 – Dockerize MongoDB | Module 07 |
| Project 3 – MERN Application | Module 09/13 |
| Project 4 – Compose Microservices | Module 09 |
| Project 5 – Production Deployment | Module 11/15 |
| Project 6 – CI/CD Pipeline | Module 18 |
| Project 7 – AWS Deployment | Module 19 |
| Project 8 – Monitoring Stack | Module 14 |
| Project 9 – Logging Stack | Module 14 |
| Project 10 – Production-Ready Infrastructure | Module 20 (capstone) |

---

## Mapping Docker Concepts to What You Already Know

| Docker Concept | MERN/Node Equivalent / Analogy |
|---|---|
| Image | A frozen `npm install` + source code + runtime, ready to execute anywhere |
| Container | A running `node server.js` process, but isolated like its own mini-VM |
| Dockerfile | Like a `package.json` + setup script combined — declarative build recipe |
| Layer caching | Like `node_modules` caching in CI — reordering steps avoids re-running expensive steps |
| Docker Compose | Like running `concurrently` for your API + DB + cache, but with isolation and networking |
| Volumes | Like a persistent disk for your MongoDB data directory, decoupled from the container lifecycle |
| Docker Network | Like a private VPC for your containers — services find each other by name (DNS), like `mongodb://mongo:27017` |
| Registry | Like npm registry, but for container images instead of packages |
| Multi-stage build | Like a build step that compiles TypeScript → JS, then ships only the `dist/` folder |
| Kubernetes | Like PM2 cluster mode + load balancer + auto-restart + auto-scaling, but across many machines |

Keep this table in mind — most modules will circle back to it.

---

## After This Course

- Move on to a dedicated Kubernetes course (Module 20 sets you up perfectly)
- Deepen AWS knowledge: IAM, VPC, EKS, CloudFormation/Terraform
- Learn Infrastructure as Code (Terraform or Pulumi)
- Explore GitOps (ArgoCD, Flux)
- Study observability stacks in depth (Prometheus, Grafana, Loki, OpenTelemetry)
