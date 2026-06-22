# 🎯 AI Tools Decision Matrix

**A task → exact-tool lookup.** No theory — find your task, get the answer.

> Companion to `AI-Tools-Encyclopedia.md` (deep detail) and `AI-Tools-Cheatsheet.md` (1-page summary).
> 🔵 = opinionated pick · verify pricing before buying · current as of mid-2026.

**Legend:** ✅ **Use this** · 🥈 Solid alternative · 💡 Note

---

## ⚡ 30-Second Answers

| If your task is... | Use this | Why |
|--------------------|----------|-----|
| Write/refactor code across files | **Claude Code** | Best agentic multi-file reliability |
| Daily coding in an editor | **Cursor** | Best Tab completion + inline edit |
| Turn a prompt into React UI | **v0** | Outputs React/Tailwind/shadcn |
| Build an AI agent (TS) | **Mastra** | TypeScript-native, fits MERN |
| Build an AI agent (Python) | **LangGraph** | Production standard, controllable |
| Automate a workflow | **n8n** | Power + self-host + AI nodes |
| Research with citations | **Perplexity** | Best cited answer engine |
| Synthesize my own docs | **NotebookLM** | Grounded + audio overview |
| Ship an MVP fast | **Lovable** | Idea → working app |
| Generate an image | **Midjourney** / **Flux** | Art / photoreal+dev |
| Generate a video | **Veo** / **Runway** | Cinematic / control |
| Talking-head/avatar video | **HeyGen** | Realistic avatars + dubbing |
| Voiceover / narration | **ElevenLabs** | Most realistic TTS + cloning |
| Tailor a resume / job hunt | **Claude** + **Perplexity** | Writing + company research |
| Diagnose a Kubernetes issue | **k8sgpt** + **Claude Code** | Cluster triage + fixes |

---

# 1. 💻 Coding

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Large refactor across many files | **Claude Code** | Cursor Agent | Open it in the repo terminal |
| Everyday feature coding | **Cursor** | Windsurf | Tab + inline edit for flow |
| Autocomplete in any IDE (JetBrains/VS/Neovim) | **GitHub Copilot** | Continue | Broadest IDE support |
| Generate UI components | **v0** | Lovable | React/Tailwind/shadcn output |
| Git-native surgical edits (clean commits) | **Aider** | Claude Code | Auto-commits each change |
| Agentic edits inside VS Code (BYO model) | **Cline** | Roo Code | Free + your API key |
| Write/fix tests | **Claude Code** | Cursor | "Write tests then make them pass" |
| Debug a tricky bug | **Claude Code** | Cursor | Paste error + let it run/inspect |
| Understand an unfamiliar codebase | **Cursor** (codebase chat) | Claude Projects | Index then ask |
| Async/parallel delegated tickets | **Codex (cloud)** | Devin | Fire off many tasks |
| Fully autonomous "assign a ticket" | **Devin** | OpenHands (OSS) | Needs clear scoping |
| Local/private model coding | **Continue** + Ollama | Cline | No data leaves machine |
| Learn while coding | **Claude** (explain) + Cursor | Replit | Turn off autocomplete to learn |
| Build + host without local setup | **Replit Agent** | Bolt | All-in-one cloud |

**Coding stack for you (MERN):** `Cursor` (daily) + `Claude Code` (heavy lifting) + `v0` (UI) + `Copilot` (optional breadth).

```
Small edit / flow ........ Cursor Tab
Multi-file / tests ....... Claude Code
New UI ................... v0 → paste into Cursor
Surgical git commit ...... Aider
```

---

# 2. 🤖 AI Agents

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Build a production agent (Python) | **LangGraph** | PydanticAI | Stateful, controllable graphs |
| Build a production agent (TypeScript) | **Mastra** | LangGraph.js | Best for MERN devs |
| Simple, reliable OpenAI agent | **OpenAI Agents SDK** | PydanticAI | Handoffs + tracing built in |
| Type-safe, validated outputs | **PydanticAI** | OpenAI Agents SDK | Pythonic + testable |
| Team of role-playing agents | **CrewAI** | AutoGen | "Researcher + Writer + Reviewer" |
| Agent-to-agent conversations / research | **AutoGen** | CrewAI | Experimental multi-agent |
| RAG / chat-with-data backbone | **LlamaIndex** | LangChain | Best retrieval + parsing |
| Visual / no-code agent builder | **Flowise** | Dify | Drag-and-drop |
| Full LLM app platform (build→deploy→monitor) | **Dify** | Flowise | Self-hostable |
| Agent that touches many real apps | **n8n (AI nodes)** | Make | Triggers + 400 integrations |
| Private "chat with my docs" | **AnythingLLM** | NotebookLM | Self-host, multi-model |
| Enterprise/.NET agents | **Semantic Kernel** | LangGraph | C#/Java/Python |
| Let agents call external tools/data | **MCP servers** | custom function calls | Becoming the standard protocol |
| Trace / evaluate / debug agents | **Langfuse** | LangSmith | Non-negotiable for production |
| Cheap/fast model for agent loops | **Groq** / **DeepSeek** | Together/Fireworks | Route easy steps here |
| Frontier reasoning for hard steps | **Claude** / **GPT** | Gemini | Route hard steps here |

**Agent build order:** prototype loop → add memory + RAG → instrument (Langfuse + evals) → guardrails + human-in-the-loop → deploy.

```
TS project? ...... Mastra
Python + control . LangGraph
Multi-agent team . CrewAI
RAG-heavy ........ LlamaIndex (+ LangGraph)
No-code .......... Dify / Flowise
```

---

# 3. ⚙️ Automation

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Technical, AI-heavy automation | **n8n** | Make | Self-host = free + private |
| No-code, connect many SaaS apps | **Zapier** | Make | 7,000+ apps, easiest |
| Complex visual logic on a budget | **Make** | n8n | Routers/iterators, cheap ops |
| Pure-code API workflows | **Pipedream** | n8n | Node/Python steps |
| Open-source Zapier alternative | **Activepieces** | n8n | TS-based, self-host |
| AI "employees" (email/CRM/support) | **Lindy** | Gumloop | Agent-native, NL setup |
| Workflow with human approval steps | **Relay** | Make | Human-in-the-loop first-class |
| AI-heavy data/growth pipelines | **Gumloop** | n8n | Scraping/enrichment/content |
| Daily research digest | **n8n** + Perplexity/LLM | Make | Cron → search → summarize → Slack |
| Content repurposing (long→short) | **n8n** + Claude | Gumloop | + Opus Clip for video |
| Lead enrichment + outreach | **n8n** + LLM + CRM | Clay | Form → enrich → score → email |
| Support ticket triage | **Zapier/Lindy** + LLM | n8n | Classify → draft → route |

**Your first 3 automations:** (1) daily AI-news digest, (2) content repurposer, (3) lead pipeline — all in **n8n**.

```
Non-technical user ... Zapier
You + AI + self-host . n8n
AI agents as staff ... Lindy
Human approvals ...... Relay
```

---

# 4. 🚀 Startups

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Validate idea / market research | **Perplexity** + Claude | Gemini | Competitor + TAM scan |
| Build MVP fast (non-/semi-technical) | **Lovable** | Bolt | Idea → working app |
| Scale MVP into real product | **Cursor** + Claude Code | — | Migrate from Lovable |
| Generate UI quickly | **v0** | Lovable | React output |
| Landing / marketing site | **Framer** | Webflow + Relume | Publishable, no-code |
| Pitch deck | **Gamma** | Canva | Prompt → deck |
| Marketing visuals | **Canva AI** | Ideogram | Social + ads |
| Promo / explainer video | **HeyGen** | Synthesia | Avatar, multilingual |
| GTM / outreach data | **Clay** | Gumloop | Enrich + personalize |
| Internal ops automation | **n8n** | Zapier | Cheap, flexible |
| Thinking partner / strategy | **Claude** | ChatGPT | Specs, decisions, docs |
| Customer support bot | **Dify** / **Intercom Fin** | AnythingLLM | RAG over your docs |

**Founder flow:** validate (Perplexity) → MVP (Lovable) → scale (Cursor + Claude Code) → automate (n8n) → market (Canva/HeyGen/Gamma).

---

# 5. 🎨 Content Creation

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Write scripts / articles / posts | **Claude** | ChatGPT | Best writing quality |
| Brand-voice marketing copy | **Jasper** / Copy.ai | Claude | Templates + brand kit |
| Image: artistic | **Midjourney** | Leonardo | Aesthetic ceiling |
| Image: photoreal / product | **Flux** | DALL·E | Dev-friendly via API |
| Image: text/typography (posters) | **Ideogram** | Recraft | Best in-image text |
| Logos / vectors / brand sets | **Recraft** | Firefly | SVG output |
| Commercially-safe images | **Adobe Firefly** | — | IP-indemnified |
| Video: cinematic | **Veo** | Sora | Native audio |
| Video: creative control / editing | **Runway** | Kling | Camera/motion control |
| Video: fun social clips | **Pika** | Luma | Effects, quick |
| Talking-head / spokesperson | **HeyGen** | Synthesia | Clones + dubbing |
| Voiceover / narration | **ElevenLabs** | PlayHT | Realistic + cloning |
| Music / jingle | **Suno** | Udio | Full songs w/ vocals |
| Edit podcast/video by text | **Descript** | — | Cut by editing transcript |
| Turn long video → shorts | **Opus Clip** | Descript | Auto-clip + captions |
| Turn docs → audio/podcast | **NotebookLM Audio** | ElevenLabs | AI two-host overview |
| Graphics / social / thumbnails | **Canva AI** | Adobe Express | Templates + Magic |
| Auto-publish everywhere | **n8n** | Zapier | Schedule across platforms |

**Creator pipeline:** Claude (script) → record → Descript (edit) → Midjourney/Runway (visuals) → ElevenLabs (voice) → Suno (music) → n8n (publish).

---

# 6. 🔬 Research

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Quick cited answer / fact-check | **Perplexity** | ChatGPT Search | Inline sources |
| Multi-step report on a topic | **Perplexity Deep Research** | Gemini Deep Research | Auto research report |
| Synthesize *my* PDFs/docs/notes | **NotebookLM** | AnythingLLM | Grounded, low hallucination |
| Systematic literature review | **Elicit** | Consensus | Extracts data into tables |
| "What does the science say?" | **Consensus** | Elicit | Evidence consensus meter |
| Is this paper credible/replicated? | **Scite** | Semantic Scholar | Support/contrast citations |
| Discover related papers | **Research Rabbit** | Connected Papers | Citation network graphs |
| Map a new field from 1 paper | **Connected Papers** | Research Rabbit | Visual similarity graph |
| Analyze a long document | **Claude** | Gemini | Huge context, careful reasoning |
| Listen to research on commute | **NotebookLM Audio** | — | Generate audio overview |

**Research pipeline:** discover (Research Rabbit) → evidence (Elicit/Consensus) → credibility (Scite) → synthesize (NotebookLM) → context (Perplexity) → write.

---

# 7. 🛠️ DevOps

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Write/refactor Terraform/Helm/IaC | **Claude Code** | Cursor | Multi-file + validation |
| Generate CI/CD pipelines | **Claude Code** | Copilot | YAML + scripts |
| Diagnose Kubernetes problems | **k8sgpt** | Claude Code | Scans cluster, explains issues |
| Shell scripts / one-liners | **Claude Code** | Warp AI | Terminal-native |
| AI in the terminal | **Warp** | Claude Code | AI command suggestions |
| Summarize/triage alerts & incidents | **Datadog AI** | n8n + LLM | On-call digests |
| Cloud security / posture | **Wiz** (AI) | Orca | Risk prioritization |
| AI PR review on infra | **GitHub Copilot** review | CodeRabbit | Auto-review changes |
| Ops automation glue | **n8n** | Pipedream | Alert → action workflows |
| Document infra / runbooks | **Claude** | NotebookLM | From code + logs |

**DevOps flow:** generate IaC (Claude Code) → AI review PRs (Copilot) → incident triage (k8sgpt) → AI-summarized on-call digests (n8n + LLM).

---

# 8. 💼 Job Searching

| Specific Task | ✅ Best Tool | 🥈 Alternative | 💡 Note |
|---------------|-------------|----------------|---------|
| Tailor resume to a job description | **Claude** | ChatGPT | Paste JD + resume → tailor |
| Write cover letters | **Claude** | ChatGPT | Match tone to company |
| Research a company / role | **Perplexity** | Gemini | Recent news + culture |
| Study a company's docs/reports | **NotebookLM** | Claude | Upload + ask |
| Mock interview practice | **Claude (voice)** / ChatGPT voice | — | Role-play + feedback |
| Prep for technical/coding interview | **Claude** + Cursor | LeetCode + AI | Explain + drill problems |
| Optimize LinkedIn / portfolio | **Claude** | Taplio | Rewrite + positioning |
| Track applications | **Teal** / Careerflow | Notion AI | Pipeline + reminders |
| Build a portfolio project to stand out | **Cursor + Claude Code** | Lovable | Ship an AI agent/automation |
| Record a video intro | **HeyGen** | Descript | Optional differentiator |

**Job-hunt flow:** research company (Perplexity) → tailor resume + cover letter (Claude) → mock interview (Claude voice) → track (Teal). 💡 *For your profile, the strongest signal is a shipped **AI agent + n8n automation** portfolio.*

---

## 🧠 Universal Tie-Breakers (🔵)

When two tools are close, decide by:

| If you care most about... | Lean toward |
|---------------------------|-------------|
| **Reasoning / code quality** | Claude |
| **Ecosystem / integrations** | ChatGPT / Zapier |
| **Multimodal / huge context** | Gemini |
| **Cost** | DeepSeek / Qwen / open models |
| **Speed / latency** | Groq / Cerebras |
| **Privacy / self-host** | n8n / Ollama / open-weight |
| **TypeScript-native** | Mastra / v0 / Vercel AI SDK |
| **No-code / non-technical** | Lovable / Zapier / Canva |
| **Control / production reliability** | Claude Code / LangGraph |

---

## ⭐ Your Default Loadout (MERN → AI Engineer)

```
Assistant ....... Claude (Max)        Research ........ Perplexity + NotebookLM
IDE ............. Cursor              UI .............. v0
CLI agent ....... Claude Code         Agents (TS) ..... Mastra
Agents (Py) ..... LangGraph           RAG ............. LlamaIndex + pgvector
Automation ...... n8n (self-host)     Observability ... Langfuse
Cheap inference . Groq / DeepSeek     Multimodal API .. Replicate
Deploy .......... Vercel + Supabase   AI in app ....... Vercel AI SDK
```

> ⚠️ Re-verify pricing, context limits, benchmarks, and ownership before committing — this space moves monthly.
