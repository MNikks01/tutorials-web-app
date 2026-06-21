# 01 — Product Requirements Document (PRD)

## 1. Summary

**DocsHub** is a documentation & knowledge SaaS — a _product_, not a tutorial site. It hosts
structured documentation, setup guides, an AI-tools directory, and a blog, with a calm,
reading-first experience (GitHub Docs × MDN × Stripe Docs × Notion). Free users read online
and download single pages; paid users download whole categories, PDF bundles, and offline
packages. Admins author and organize all content.

## 2. Problem

Quality technical knowledge is scattered across blogs, vendor docs, and tutorial sites with
inconsistent UX, ads, and poor offline/AI access. Readers want one trustworthy, navigable,
distraction-free place; practitioners want fast setup guides + a current AI-tools directory;
power users want downloads/offline; the business wants sustainable revenue.

## 3. Goals & non-goals

**Goals:** best-in-class reading UX; multi-content-type knowledge base; sustainable freemium
revenue; SEO + AI-search discoverability; efficient admin authoring.
**Non-goals (v1):** interactive code playgrounds/IDE; user-generated public docs/wiki;
community Q&A forum; mobile native apps; multi-language (groundwork only).

## 4. Personas

- **Reader/Learner** — reads docs like a book; values clarity, navigation, trust.
- **Practitioner** — needs setup guides + AI-tools directory quickly; bookmarks, continues.
- **Subscriber** — wants offline/bundle downloads, premium content, no ads.
- **Admin/Editor** — authors, organizes, publishes content efficiently.

## 5. Content types

1. **Documentation** — sets (Docker, Kubernetes, Linux, Claude, Cursor, React, Next.js, AWS,
   Terraform, AI Engineering, …) → categories → chapters → pages.
2. **Setup Guides** — standalone task guides (Install Docker, Setup Claude Code, Setup MCP…).
3. **AI Tools Directory** — name, description, category, website, pricing, free/paid, features,
   latest model, release date. Categories: Chatbots, Coding, Design, Video, Audio, Research,
   Productivity, Agents, MCP, Automation, Search, Writing.
4. **Blog** — technical/opinion/review/AI-generated posts; categories, tags, comments,
   reactions, related posts, newsletter.

## 6. Functional requirements

**Reading:** book-like page + file navigation, categories, chapters, sidebar, breadcrumbs,
TOC, prev/next, search, bookmarks, continue reading, reading progress, copy-code, syntax
highlighting, images, callouts, tabs, collapsibles.
**Accounts:** email + Google + GitHub auth; profile, bookmarks, history, downloads,
subscription management.
**Free tier:** read online, download individual pages, ads, newsletter.
**Paid tier:** download entire doc/category, PDF bundles, offline package, premium content,
no ads.
**Admin:** create/edit/publish/organize docs; categories; tags; blog; AI-tools DB; setup
guides; dashboard; analytics; user management.

## 7. Business model

- **Free:** ad-supported + newsletter (top-of-funnel, SEO/AI traffic).
- **Paid:** monthly subscription → full downloads, offline docs, premium content, ad-free.
- Future: annual plan, team/enterprise, partner API.

## 8. Non-functional requirements

Performance (LCP < 2.5s, CLS < 0.1, INP < 200ms); WCAG 2.1 AA; light + dark; SEO + AI
discoverability; security (OWASP, RBAC, audit); availability ≥ 99.9% target; ≥ 80% test
coverage; scalable stateless tier.

## 9. Success metrics

Reading depth + return rate; search success rate; newsletter signups; organic + AI-referral
traffic; **free→paid conversion**; MRR + churn; content velocity; Core Web Vitals; error rate.

## 10. Assumptions & constraints

Stack fixed (see `.claude/project/tech-stack.md`); AWS hosting; Stripe billing; English-first.

## 11. Out-of-scope risks → see [18 — Roadmap](./18-roadmap.md) Risks section.
