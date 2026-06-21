# 08 — Wireframes (low-fidelity)

ASCII layouts for core screens. Calm, minimal, reading-first. Visual spec:
[12 — Design System](./12-design-system.md).

## 8.1 Landing page

```
┌────────────────────────────────────────────────────────────┐
│ Logo   Docs  Guides  AI Tools  Blog  Pricing      [Search] [Sign in] ☾ │
├────────────────────────────────────────────────────────────┤
│   HERO                                                      │
│   Learn anything. Read like a book.                         │
│   [Browse Docs]  [Explore AI Tools]                         │
├────────────────────────────────────────────────────────────┤
│   Featured Docs   [Docker][K8s][React][Next.js][AWS] →      │
├────────────────────────────────────────────────────────────┤
│   Popular Guides  ▸ Install Docker  ▸ Setup Claude Code ... │
├────────────────────────────────────────────────────────────┤
│   AI Tools Directory  [Chatbots][Coding][Agents][MCP] →     │
├────────────────────────────────────────────────────────────┤
│   Recent Blog Posts  [card][card][card]                     │
├────────────────────────────────────────────────────────────┤
│   Categories grid                                           │
├────────────────────────────────────────────────────────────┤
│   Pricing  [Free] [Pro $/mo]                                │
├────────────────────────────────────────────────────────────┤
│   Newsletter  [email_____________] [Subscribe]              │
├────────────────────────────────────────────────────────────┤
│   Footer: product · resources · legal · social · llms.txt   │
└────────────────────────────────────────────────────────────┘
```

## 8.2 Documentation reading page (3-pane)

```
┌──────────────┬─────────────────────────────────┬───────────┐
│ SIDEBAR      │ Breadcrumb: Docs / Docker / Setup│ ON THIS   │
│ Docker       │ ───────────────────────────────  │ PAGE      │
│  ▸ Intro     │ # Installing Docker              │  Intro    │
│  ▾ Setup     │ Body text… reading width ~72ch   │  Linux    │
│    • Linux ◄ │ ┌ code ─────────────[copy]┐      │  macOS    │
│    • macOS   │ │ $ apt-get install docker │      │  Verify   │
│  ▸ CLI       │ └──────────────────────────┘     │           │
│ [▓▓▓▓░ 62%]  │ <Callout> note … </Callout>      │ (TOC)     │
│              │ ─────────────────────────────    │           │
│ Search ⌘K    │ [← Prev: Intro] [Next: CLI →]    │           │
└──────────────┴─────────────────────────────────┴───────────┘
  top: reading-progress bar
```

## 8.3 AI Tools directory

```
┌────────────────────────────────────────────────────────────┐
│ Filters: [All|Chatbots|Coding|Agents|MCP...] [Free|Paid]    │
│ Sort: Newest ▾                              [Search tools]  │
├──────────────┬──────────────┬──────────────┬───────────────┤
│ [logo] Name  │ [logo] Name  │ [logo] Name  │ ...           │
│ category·$$  │ category·Free │ category·$$  │               │
│ short desc   │ short desc    │ short desc   │               │
│ Latest model │ Latest model  │ Latest model │               │
└──────────────┴──────────────┴──────────────┴───────────────┘
```

## 8.4 Blog post

```
┌────────────────────────────────────────────────────────────┐
│ Category · date · reading time                              │
│ # Post title                                                │
│ cover image                                                 │
│ body (≤72ch)  …  <Callout> <Tabs> code …                    │
│ tags: [ai][devops]      reactions: 👍 ❤️ 🚀                  │
│ ── Comments ──────────────────────────────────────          │
│ Related posts: [card][card][card]                           │
└────────────────────────────────────────────────────────────┘
```

## 8.5 Admin dashboard

```
┌──────────┬─────────────────────────────────────────────────┐
│ NAV      │ Overview: views · signups · conversion · MRR     │
│ Dashboard│ ┌─ Content table ──────────────────────────────┐ │
│ Docs     │ │ Title      Type   Status    Updated   [edit] │ │
│ Guides   │ │ Docker     Doc    PUBLISHED  2d  [⋯]         │ │
│ AI Tools  │ │ Setup MCP  Guide  IN_REVIEW  1h  [⋯]         │ │
│ Blog     │ └──────────────────────────────────────────────┘ │
│ Users    │ [+ New]   filters   search                       │
│ Analytics│                                                  │
└──────────┴─────────────────────────────────────────────────┘
```

## 8.6 Account / profile

```
Tabs: [Profile] [Bookmarks] [History] [Downloads] [Billing]
Profile: name, email, avatar, theme, connected accounts
Billing: plan, status, renew date, [Manage in Stripe portal]
```

> All screens: keyboard-navigable, AA contrast, light+dark, responsive (sidebar collapses to
> drawer on mobile). Wireframes are structure-only; fidelity comes from the design system.
