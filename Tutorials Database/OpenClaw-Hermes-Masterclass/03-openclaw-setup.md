# Part 3 — OpenClaw Setup

> **Goal:** get a gateway running locally and in Docker, then wire up Claude and OpenAI with a fallback chain. Commands marked `[VERIFIED]` come from official install docs; `[ILLUSTRATIVE]` config shapes should be checked against `openclaw.json` schema in the repo.

---

## 3.1 Prerequisites

| Requirement | Why |
|-------------|-----|
| **Node.js 22+** | The gateway is a Node process. Check with `node --version`. |
| **A model API key** | Anthropic, OpenAI, or Google — or a local model server (Ollama/LM Studio). |
| **(Optional) Docker** | For isolated/reproducible deployment. |
| **A machine you can isolate** | 2 GB RAM / 2 CPU minimum (4 GB for browser automation). A dedicated VM or $5 VPS is ideal so you have a kill switch. |
| **(Optional) A messaging app + bot token** | Telegram/Slack/etc. if you want to talk to it from your phone. |

> **Security-first setup principle:** do *not* install this on your daily-driver laptop with your real credentials the first time. Use a throwaway VM or VPS. You're running an autonomous agent with shell access.

### Node installation

`[VERIFIED]` Node 22+ is required.

```bash
# macOS (Homebrew)
brew install node@22

# Linux (nvm — recommended so you can pin versions)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
nvm install 22 && nvm use 22

node --version   # must be >= 22
```

### Docker installation

```bash
# macOS: install Docker Desktop, or:
brew install --cask docker

# Ubuntu
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # log out/in afterwards
docker --version
```

---

## 3.2 Install OpenClaw

`[VERIFIED]` Official one-line installers:

```bash
# macOS / Linux
curl -fsSL https://openclaw.ai/install.sh | bash

# Windows (PowerShell)
iwr -useb https://openclaw.ai/install.ps1 | iex
```

> ⚠️ **Piping a URL straight into `bash` is itself a trust decision.** Read the script first (`curl -fsSL https://openclaw.ai/install.sh | less`) before running it, especially for a tool with this security history.

### Repository cloning (for development / contributing)

`[ILLUSTRATIVE]` exact dev commands — confirm in the repo's CONTRIBUTING:

```bash
git clone https://github.com/openclaw/openclaw.git
cd openclaw
npm install
npm run build
# run the locally-built gateway:
node ./dist/cli.js gateway --port 18789
```

---

## 3.3 Running locally

`[VERIFIED]` the onboarding/gateway/dashboard commands and env vars below come from the official guide.

```bash
# 1. Run the onboarding wizard (auth, gateway config, optional channel)
openclaw onboard --install-daemon
#   --install-daemon registers the gateway as a background service
#   (systemd on Linux, LaunchAgent on macOS) so it starts automatically.

# 2. Check the gateway is up
openclaw gateway status

# 3. Open the local Control UI dashboard (http://127.0.0.1:18789/)
openclaw dashboard

# 4. Run in the FOREGROUND instead (great for debugging — logs to your terminal)
openclaw gateway --port 18789
```

**What each command does:**

- `openclaw onboard` — interactive setup: picks your model provider/auth, writes the config, optionally connects a messaging channel, and (with `--install-daemon`) installs the background service.
- `openclaw gateway status` — reports whether the daemon is running and healthy.
- `openclaw dashboard` — opens the web Control UI served by the control plane on `:18789`; you can chat with the agent here without any channel set up.
- `openclaw gateway --port 18789` — runs the gateway attached to your terminal so you can watch the agent loop live.

### Environment variables that matter

`[VERIFIED]`:

| Env var | Purpose |
|---------|---------|
| `OPENCLAW_HOME` | Base directory for internal path resolution. |
| `OPENCLAW_STATE_DIR` | Overrides where state files live. |
| `OPENCLAW_CONFIG_PATH` | Points to a specific config file. |

These matter most when running as a service account or in a container, where you want config/state in a known, mounted location.

### Where your stuff lives

```
~/.openclaw/            # global config & state (default)
└── (config, auth profiles, logs)

<your-workspace>/       # per-agent memory & skills
├── AGENTS.md
├── SOUL.md
├── TOOLS.md
├── MEMORY.md
├── HEARTBEAT.md
└── skills/
    └── <skill>/SKILL.md
```

---

## 3.4 Connecting Claude (Anthropic)

OpenClaw is model-agnostic; you configure providers in `openclaw.json`. Two ways to authenticate Claude:

1. **API key** — get one from the Anthropic console, set it as an env var.
2. **Anthropic OAuth** — note the docs say OAuth-backed auth gives a **1-hour heartbeat** (vs 30 min default), implying a higher rate budget.

`[ILLUSTRATIVE]` config shape (verify exact keys against the repo's config schema):

```jsonc
// openclaw.json
{
  "models": {
    "primary": {
      "provider": "anthropic",
      "model": "claude-opus-4-8",        // frontier model = main orchestrator
      "apiKeyEnv": "ANTHROPIC_API_KEY"
    },
    "heartbeat": {
      "provider": "anthropic",
      "model": "claude-haiku-4-5-20251001"   // cheap model for routine heartbeats
    }
  }
}
```

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

**Model selection guidance (from the architecture):** OpenClaw assembles *large* prompts (system + history + tool schemas + skills + memory), so use a **frontier model as the primary orchestrator** and a **cheaper model for heartbeats and sub-agent tasks**. That single decision is the biggest lever on your monthly bill.

---

## 3.5 Connecting OpenAI (and fallback models)

`[ILLUSTRATIVE]` — confirm field names in the repo:

```jsonc
// openclaw.json
{
  "models": {
    "primary":   { "provider": "anthropic", "model": "claude-opus-4-8",  "apiKeyEnv": "ANTHROPIC_API_KEY" },
    "fallback": [
      { "provider": "openai", "model": "gpt-5",        "apiKeyEnv": "OPENAI_API_KEY" },
      { "provider": "google", "model": "gemini-pro",   "apiKeyEnv": "GOOGLE_API_KEY" }
    ],
    "heartbeat": { "provider": "openai", "model": "gpt-5-mini", "apiKeyEnv": "OPENAI_API_KEY" }
  },
  "routing": { "backoff": "exponential", "rotateAuthProfiles": true }
}
```

```bash
export OPENAI_API_KEY="sk-..."
```

**How fallback works:** the gateway routes to `primary`; on errors or an unreachable provider it walks the `fallback` chain with **exponential backoff**, and rotates auth profiles (useful if you have multiple keys to spread rate limits). Because cloud and local models are both OpenAI-compatible endpoints to the gateway, you can also point `fallback` at a **local Ollama/LM Studio** server:

```jsonc
{ "provider": "openai-compatible", "baseUrl": "http://localhost:11434/v1", "model": "qwen2.5:32b" }
```

> **Local-model reality:** OpenClaw needs at least **64K tokens of context**; community experience puts the reliable threshold at **32B+ parameters (~24 GB VRAM)**. Smaller local models handle simple automations but are marginal for multi-step agent tasks.

---

## 3.6 First smoke test

```bash
openclaw gateway --port 18789      # foreground
# in the dashboard (http://127.0.0.1:18789/) or your channel:
#   "What is 2+2, and what tools do you have access to?"
```

If it answers and lists tools, your model + config are wired correctly. Now add *one* channel and *one* read-only skill before granting any write/send permissions.

---

## Key Takeaways

- **Node 22+** is the only hard prerequisite; install via the official `install.sh`/`install.ps1` (read the script first).
- `openclaw onboard --install-daemon` is the golden path; `openclaw gateway --port 18789` runs it in the foreground for debugging; `openclaw dashboard` opens the `:18789` Control UI.
- Config lives in `openclaw.json`; state/config locations are overridable via `OPENCLAW_HOME`, `OPENCLAW_STATE_DIR`, `OPENCLAW_CONFIG_PATH`.
- **Frontier model for the orchestrator, cheap model for heartbeats** — biggest cost lever.
- **Fallback chain + auth rotation** gives resilience; local models work but need 32B+/24 GB VRAM.

## Common Mistakes

- Installing on your main machine with real credentials on day one. Use a VM/VPS.
- Running the same frontier model for heartbeats — burns money fast.
- Exposing `:18789` to the internet without locking down network config (this is the CVE path).
- Forgetting to `export` the API key in the same shell/service environment the daemon runs in.
- Expecting a 7B local model to drive multi-step agent tasks reliably.

## Interview Questions

1. What's the only hard runtime prerequisite, and what does `--install-daemon` do?
2. Difference between `openclaw gateway` (foreground) and the daemon, and when you'd use each.
3. How do you split models for cost, and why does prompt size make this matter?
4. Describe the fallback/routing behavior when the primary provider errors.
5. What are the practical requirements to run OpenClaw fully on local models?

## Hands-On Exercises

1. **Stand it up.** On a fresh VM, install OpenClaw, run `onboard`, and chat via the dashboard. Capture the logs from a foreground run.
2. **Cost-split config.** Write an `openclaw.json` with Claude as primary, GPT as fallback, and a cheap heartbeat model. Explain each field.
3. **Go local.** Add an Ollama endpoint as a fallback and test it by disabling your cloud key.
4. **Lock it down.** Document the firewall rules you'd apply so `:18789` is never reachable off-host.

## Further Reading

- Install & run section of the Milvus OpenClaw guide — [link](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)
- `openclaw.ai` docs and `github.com/openclaw/openclaw` config schema

---

### Sources

- [Milvus OpenClaw guide (install/hardware/model sections)](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md) · [openclaw.ai](https://openclaw.ai)
