# Engineering Levels Roadmap: Junior → Principal Backend Engineer

This roadmap maps the skills and behaviors expected at each level, the **gap** between consecutive levels, and where in this course each gap is closed. Use it to self-assess and to plan study order.

> Reminder from the research report: titles vary by company. Use **scope (what you own) → impact (who's affected) → ambiguity (how undefined the problem is)** as the real measuring stick, not the label.

---

## Junior Backend Engineer

**Scope:** A single well-specified task inside one codebase area.

**Skills:**
- Writes working CRUD endpoints in a framework (Express, NestJS, etc.)
- Basic SQL/NoSQL queries
- Understands HTTP basics (methods, status codes)
- Can use Git, follow existing code conventions
- Needs review for edge cases, security, and style

**Typical gaps:** Doesn't yet reason about failure modes, concurrency, or "what happens at 10x traffic." Tests are an afterthought.

**Where this course addresses it:** Modules 01–04, 07–08, 23 (Testing basics).

---

## Mid-Level Backend Engineer

**Scope:** Owns a feature end-to-end within a service.

**Skills (added vs. Junior):**
- Writes tests proactively (unit + integration)
- Handles edge cases, input validation, error handling as default behavior
- Debugs independently across the stack (API → DB → infra logs)
- Understands indexing, basic query optimization
- Comfortable with Docker for local dev
- Makes sound local technical decisions without escalation

**Typical gaps:** Designs only for the feature in front of them; doesn't yet think about cross-service contracts, caching strategy, or how their change affects system-wide SLAs.

**Where this course addresses it:** Modules 05–06, 09–10, 12–14, 19, 21, 23.

---

## Senior Backend Engineer

**Scope:** Owns a subsystem or service; design authority within a team.

**Skills (added vs. Mid):**
- Designs solutions to ambiguous problems within team scope
- Default production mindset: monitoring, security, performance considered *during* design, not after
- Deep database design: normalization/denormalization tradeoffs, transactions, replication awareness
- Understands caching patterns, message queues, background jobs
- Mentors mid-level/junior engineers; drives code review quality bar
- Can run a system design discussion for a service (not just consume one)
- OWASP-level security fluency

**Typical gaps:** Reasoning still mostly bounded by their team/service; cross-team dependency management, organizational influence, and very-large-scale (10M+ users) tradeoffs are less practiced.

**Where this course addresses it:** Modules 06, 09–11, 14–19, 23–24, Interview-Preparation.md (Senior question bank), System-Design-Guide.md.

**This is the primary target level for Nikhil's near-term interview goal.**

---

## Staff Backend Engineer

**Scope:** Operates across teams; solves problems no single team can fully own.

**Skills (added vs. Senior):**
- Designs for organizational complexity, not just technical complexity (e.g., service boundaries that match team boundaries — Conway's Law in practice)
- Deep distributed systems fluency: consensus, distributed transactions, Saga pattern, CAP-theorem tradeoffs in real designs
- Drives architecture decisions with documented tradeoffs (ADRs)
- Designs systems for 1M–100M+ user scale: sharding strategy, multi-region, read replicas, distributed caching
- Significant time spent on technical strategy, cross-team coordination, and influence — not just code
- Leads incident response and postmortems; shapes reliability culture
- Often the de-facto technical owner of a domain (e.g., "the payments platform")

**Typical gaps from Senior:** This is the biggest jump in the ladder — it's a shift from "best individual contributor on my team" to "the person other teams' tech leads come to for cross-cutting decisions."

**Where this course addresses it:** Modules 15–18, 20–22, 24–25, Architecture-Patterns.md, Case-Studies.md, Interview-Preparation.md (Staff question bank).

---

## Principal Engineer

**Scope:** Sets long-term technical direction at the org level.

**Skills (added vs. Staff):**
- Resolves the highest-ambiguity, highest-impact problems in the company
- Deep strategic alignment between technical direction and business priorities
- Shapes engineering culture, standards, and how other Staff/Principals operate
- Often acts as a technical "investor" — deciding where engineering effort across the org should go for the next 1–3 years
- Represents engineering externally (conferences, standards bodies, partnerships) in many orgs

**Where this course addresses it:** Module 25 (Real-World Architectures) and Module 26 (Capstones) are written to develop the *judgment* this level requires — there's no shortcut via "more facts" at this level; it's pattern-matching from many real systems, which is why the case studies matter.

---

## Gap Summary Table

| Transition | Primary new capability | Course focus |
|---|---|---|
| Junior → Mid | Proactive testing, debugging, edge-case ownership | Modules 01–04, 07–08, 23 |
| Mid → Senior | Production mindset by default (security, monitoring, perf, caching, queues) | Modules 06, 09–11, 14, 18–19 |
| Senior → Staff | Cross-team / organizational design, distributed systems depth, scale to 10M+ | Modules 15–17, 20–22, 24–25 |
| Staff → Principal | Org-level technical strategy, judgment from many real systems | Modules 25–26 |

---

## Suggested Path for Nikhil (MERN → Senior Backend in ~6 months)

1. **Weeks 1–2:** Modules 01–03 (CS fundamentals, networking, HTTP) — fill foundational gaps fast since MERN experience already covers a lot of practical ground.
2. **Weeks 3–5:** Module 04 (API Engineering) + Module 06–08 (Databases: deepen Mongo, add PostgreSQL/SQL, add Redis).
3. **Weeks 6–7:** Module 09 (Caching) + Module 14 (Messaging & Queues) + Module 10–11 (Auth & Security).
4. **Weeks 8–10:** Module 15 (Distributed Systems) + Module 16 (System Design) — heaviest investment, matches interview priority.
5. **Weeks 11–12:** Module 17 (Microservices) + Module 24 (Scalability) + Module 25 (Case Studies).
6. **Weeks 13–16:** Module 18–23 (Observability, Performance, Cloud/DevOps, Containers, CI/CD, Testing) — production operations layer.
7. **Weeks 17–24:** Module 26 Capstones (pick 2–3, e.g., Project 2 E-Commerce Backend + Project 5 Payment Gateway + Project 10 Microservices Ecosystem) + continuous Interview-Preparation.md drills.
