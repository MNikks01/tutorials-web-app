# Interview Preparation — Senior Backend Engineer

A practical guide for converting this course's knowledge into interview performance, with a focus on the Senior Backend Engineer bar (and the Staff-level questions you'll increasingly see as bars rise).

---

## 1. The Modern Backend Interview Loop (2026)

Most companies run some combination of:

1. **Coding / DSA round** — algorithmic problem solving, usually language-agnostic. Less central than it was for Senior+ roles, but still a gate.
2. **System Design round(s)** — one or two rounds, often the highest-weighted for Senior+. Module 16 + `System-Design-Guide.md` are your primary prep.
3. **Backend-specific technical round** — API design, database design, debugging a real scenario, code review of a snippet.
4. **Behavioral / "Tell me about a time..."** — increasingly evaluates *ownership, ambiguity, and cross-team influence* (the Staff differentiators from the Roadmap).
5. **Bar-raiser / Architecture deep dive** — sometimes a deep dive into a system you've actually built, probing decisions and tradeoffs.

---

## 2. How to Prepare With This Course

- **System Design (Module 16):** Practice each of the 8 worked designs out loud, with a timer (45 min). Then practice 2-3 *new* systems not in this course (e.g., "design a parking garage system," "design a notification system") using the same framework — the framework, not memorized answers, is what transfers.
- **Distributed Systems (Module 15):** Be ready to go deep on any term in Section 1-2 — interviewers love following up "how would you handle X failure" with "okay, but what if the network partitions during that?"
- **Database (Module 06-08):** Be able to design a schema live, explain index choices, and reason about a query plan.
- **API Engineering (Module 04):** Be ready to design an API contract for a new feature, including error handling, pagination, and versioning — this is a very common "live design" exercise.
- **Security (Module 11) and Observability (Module 18):** These show up as "what would you add to make this production-ready" follow-ups across almost every other topic — they're not separate, they're the lens you apply to everything else.

---

## 3. Question Bank by Level

This bank is organized by topic; each module also has its own level-tagged questions. Use this as a cross-cutting drill set.

### Junior-Level (Foundations)
- Explain the difference between `GET` and `POST`, and when a `GET` request might still cause side effects (and why that's bad practice).
- What happens when you type a URL into a browser and press enter? (Module 02 — full request lifecycle)
- What's the difference between SQL and NoSQL? Give an example of when you'd pick each.
- Explain synchronous vs asynchronous code in Node.js with an example.
- What is a race condition? Give a simple example.

### Mid-Level (Ownership of a Feature)
- Design the database schema for a blogging platform (posts, authors, comments, tags).
- How would you implement pagination for an endpoint returning millions of rows?
- Walk through how you'd debug a memory leak in a Node.js service.
- Explain the difference between authentication and authorization, and how you'd implement both for a REST API.
- What's a deadlock, and how would you detect and resolve one in production?

### Senior-Level (System & Service Ownership)
- Design a rate limiter that's fair across API keys with very different traffic volumes.
- How would you migrate a table with 500M rows to add a new column with zero downtime?
- Design a notification system (email/SMS/push) that's reliable even if a downstream provider is down.
- Walk through your approach to a service that's returning 500 errors intermittently in production — what do you check, in what order?
- How do you decide between strong and eventual consistency for a given feature? Give two concrete examples.
- Design the caching strategy for a product catalog page that's read 10,000x more than it's written.
- (Module 16 worked designs) Design Instagram's feed, focusing on the celebrity fan-out problem.

### Staff-Level (Cross-Team & Strategic)
- You're leading the migration of a monolith to microservices for a 40-engineer org. How do you sequence it, and how do you decide service boundaries?
- Design a multi-region active-active system for a feature where conflicting writes can occur from different regions — how do you detect and resolve conflicts, and how do you communicate this tradeoff to product stakeholders?
- How would you design an internal platform (API gateway + service mesh + observability) that 20 teams will build services on top of for the next 3 years?
- Describe a time you made an architecture decision that you later had to reverse. What did you learn, and how did that change how you make decisions now?
- How do you balance technical debt paydown against feature delivery pressure across multiple teams you don't directly manage?

---

## 4. Behavioral Interview Framework (STAR+)

Use **Situation, Task, Action, Result** — and for Senior+, add **Reflection** (what would you do differently, what did you learn).

Prepare 5-6 stories covering:
1. A production incident you resolved (shows debugging + composure under pressure).
2. A time you disagreed with a technical decision and how you handled it (shows judgment + communication).
3. A time you mentored someone (shows Senior+ behaviors).
4. A project that didn't go as planned (shows honesty + growth mindset — avoid "perfect story" syndrome).
5. A time you influenced something outside your direct team (Staff signal).
6. A time you made a tradeoff between speed and quality, and how you decided.

---

## 5. System Design Interview — Step-by-Step Checklist

Use this checklist live during practice (and the real interview):

```
[ ] 1. Restate the problem in your own words; ask 2-3 clarifying questions
[ ] 2. State assumptions about scale (users, QPS, data size) - even rough numbers
[ ] 3. List functional requirements (3-5 core features) - explicitly deprioritize the rest
[ ] 4. List non-functional requirements (latency, availability, consistency)
[ ] 5. Draw high-level architecture (boxes: client, gateway, services, DB, cache, queue)
[ ] 6. Define the core API contract for 1-2 main flows
[ ] 7. Define the data model - which DB, why, key schema
[ ] 8. Pick 1-2 areas to go deep based on what's interesting/hard for THIS system
[ ] 9. Discuss bottlenecks as scale increases 10x/100x and how the design adapts
[ ] 10. Address: security, monitoring, failure modes, cost (briefly, don't skip)
[ ] 11. Summarize tradeoffs made and alternatives considered
```

---

## 6. Common Pitfalls (Interview-Specific)

| Pitfall | Fix |
|---|---|
| Silence while thinking | Narrate your thought process — interviewers evaluate *how* you think, not just the final answer |
| Designing for imaginary scale | Anchor to the numbers stated/estimated in step 2; revisit if the interviewer changes them |
| Never asking questions | Clarifying questions are a *signal*, not a weakness — use them |
| Memorized "perfect" designs | Interviewers probe; a memorized design that can't be adapted to a twist falls apart fast. Practice the *framework*, apply it fresh each time |
| Ignoring the interviewer's hints | If they ask "what about X," that's a strong signal to go there — don't deflect back to your plan |
| Over-engineering early | Start with the simplest design that meets requirements, then evolve it — "here's v1, here's how it'd change at 100x scale" is a strong narrative |

---

## 7. 8-Week Interview Sprint Plan (after completing core modules)

- **Weeks 1-2:** Redo all 8 Module 16 designs from a blank page (no notes), then compare to the module.
- **Weeks 3-4:** 2 new system designs per week (not in this course) using the checklist.
- **Weeks 5-6:** Mock interviews (peer or platform) — 1 system design + 1 behavioral per week, recorded if possible.
- **Week 7:** Database design drills (schema + indexing + query plans) and API design drills.
- **Week 8:** Light review across all modules' "Senior" and "Staff" question banks; rest before interviews.
