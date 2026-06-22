# Interview Preparation

This folder contains interview-style Q&A organized by topic, plus scenario-based troubleshooting questions and system design prompts — the kinds of questions asked for DevOps Engineer, Platform Engineer, Cloud Engineer, and SRE roles where Docker is a core skill.

## How to Use This

1. **Don't memorize answers verbatim.** Read each answer, then close the file and explain it out loud in your own words. If you can't, go back to the relevant module and re-do the labs.
2. **Practice the scenario questions hands-on.** For `08-scenario-based-troubleshooting.md`, actually reproduce each scenario in a container before reading the answer — this course's labs (Module 17 especially) gave you the muscle memory.
3. **Use the system design questions as whiteboard practice.** Draw the Mermaid diagrams from scratch, then compare to the suggested answer.
4. **Tie answers back to your projects.** The strongest interview answer is "here's the concept, AND here's where I applied it in my [Project X]" — review the `projects/` folder before interviews and have specific examples ready.

## Files

- [`01-fundamentals-and-architecture.md`](./01-fundamentals-and-architecture.md) — containers vs VMs, namespaces, cgroups, Docker Engine architecture
- [`02-images-dockerfile-and-builds.md`](./02-images-dockerfile-and-builds.md) — layers, caching, multi-stage builds, image optimization
- [`03-networking-volumes-compose.md`](./03-networking-volumes-compose.md) — network drivers, DNS, volume types, Compose
- [`04-security.md`](./04-security.md) — non-root, capabilities, secrets, scanning, supply chain
- [`05-performance-and-debugging.md`](./05-performance-and-debugging.md) — resource limits, OOM, build performance, debugging techniques
- [`06-cicd-and-registries.md`](./06-cicd-and-registries.md) — registries, tagging strategies, pipeline design
- [`07-aws-and-kubernetes.md`](./07-aws-and-kubernetes.md) — ECS concepts, Kubernetes fundamentals, Compose-to-K8s mapping
- [`08-scenario-based-troubleshooting.md`](./08-scenario-based-troubleshooting.md) — "here's a broken system, fix it" style questions
- [`09-system-design-and-architecture.md`](./09-system-design-and-architecture.md) — whiteboard-style architecture questions

## A Note on Seniority

For a candidate with 5+ years of MERN experience moving into DevOps/Platform roles, interviewers will expect you to connect container concepts to **application** concepts you already know deeply. When asked "why does X matter," the strongest answers connect to real application behavior — connection pooling, memory leaks, graceful shutdown, request tracing — not just container mechanics in isolation. This is your competitive advantage over candidates who learned Docker without an application background: use it.
