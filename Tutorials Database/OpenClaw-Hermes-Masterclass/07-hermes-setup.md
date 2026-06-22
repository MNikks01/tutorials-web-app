# Part 7 — Hermes Setup Guide

> **Goal:** install Hermes locally, in Docker, and on a VPS; wire up Claude, OpenAI, and local models; and know how to troubleshoot. Commands marked `[VERIFIED]` come from the official README/docs; `[ILLUSTRATIVE]` config shapes should be checked against `config.yaml` reference in the docs.

---

## 7.1 Prerequisites

| Requirement | Notes |
|-------------|-------|
| **Python 3.11+** | `requires-python = ">=3.11"`. Hard requirement. |
| **Git** | Required by the installer. |
| **OS** | Linux, macOS, WSL2, Android (Termux), native Windows (early beta). |
| **A provider** | Nous Portal, OpenRouter, Anthropic, OpenAI, Bedrock, local (LM Studio/Ollama)… |
| **(Optional) Node.js** | Installer handles it; needed for the Ink TUI. |

Hermes is happy on a **$5 VPS**, and unlike OpenClaw it isn't tied to your laptop — it's designed for VPS/GPU/serverless.

---

## 7.2 Local install

`[VERIFIED]` one-line installer (handles Python, Node, deps, and the `hermes` command):

```bash
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
source ~/.bashrc      # or: source ~/.zshrc
hermes                # start chatting (interactive CLI)
```

> Read the installer before piping to bash, as always.

### First-run commands

`[VERIFIED]`:

```bash
hermes              # interactive CLI — start a conversation
hermes --tui        # React/Ink TUI (or set HERMES_TUI=1)
hermes setup        # full setup wizard — configures everything at once
hermes model        # choose LLM provider and model
hermes tools        # configure which tools are enabled (curses UI)
hermes doctor       # diagnose configuration across all providers
hermes gateway      # start the messaging gateway (Telegram, Discord, …)
hermes mcp          # install/configure/authenticate MCP servers
hermes logs         # view/follow structured logs
hermes update       # update to latest (auto-restarts gateway)
hermes claw migrate # migrate settings + memories FROM OpenClaw
```

**Recommended first session:** `hermes setup` → pick a provider → `hermes doctor` (confirm green) → `hermes` and send "hello, what tools do you have?" as a smoke test *before* adding gateways or cron.

### pip install (alternative)

`[VERIFIED]` Python package status (as of the docs): the source release is `hermes-agent` 0.14.0, but **PyPI currently serves 0.13.0** — use the git installer for 0.14.0 until PyPI catches up.

```bash
pip install "hermes-agent"                 # core
pip install "hermes-agent[messaging]"      # + gateway deps (Telegram/Discord/Slack)
pip install "hermes-agent[all]"            # everything
```

Useful extras: `messaging`, `voice`, `mcp`, `honcho`, `modal`/`daytona` (serverless), `acp` (IDE), `cron`, `web` (dashboard), `slack`, `matrix`, `homeassistant`, `sms`, `feishu`, `dingtalk`.

---

## 7.3 Docker setup

`[VERIFIED]` Hermes ships an official Dockerfile (v0.6.0+) supporting both CLI and gateway modes with volume-mounted config.

`[ILLUSTRATIVE]` typical compose for a persistent gateway (confirm image name/paths in the repo):

```yaml
# docker-compose.yml
services:
  hermes:
    build: .                      # or use the official image when published
    command: hermes gateway
    restart: unless-stopped
    environment:
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
    volumes:
      - ./hermes-state:/root/.hermes   # persist SQLite, skills, memory, config
    ports:
      - "8000:8000"                # if running the API server
```

```bash
docker compose up -d
docker compose logs -f hermes
```

The critical line is the **volume mount of `~/.hermes`** — that directory holds the SQLite DB (sessions/memory/skills), plugins, and config. Without it, your agent forgets everything on container recreation.

---

## 7.4 VPS setup

A reliable production-ish recipe on a $5 Ubuntu VPS:

```bash
# 1. Harden the box first
adduser hermes && usermod -aG sudo hermes
# set up SSH keys, disable password auth, enable ufw, etc.

# 2. As the hermes user, install
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
source ~/.bashrc

# 3. Configure provider + tools
hermes setup
hermes doctor

# 4. Run the gateway under a service manager so it survives reboots
#    (systemd unit — illustrative)
```

`[ILLUSTRATIVE]` systemd unit:

```ini
# /etc/systemd/system/hermes.service
[Unit]
Description=Hermes Agent gateway
After=network-online.target

[Service]
User=hermes
Environment=ANTHROPIC_API_KEY=sk-ant-...
ExecStart=/home/hermes/.local/bin/hermes gateway
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now hermes
sudo journalctl -u hermes -f      # or: hermes logs
```

> **Serverless alternative:** the **Daytona** and **Modal** backends hibernate when idle and wake on demand, costing almost nothing between sessions — a strong fit for a personal agent that's busy a few minutes a day. Install with the `daytona`/`modal` extras.

### Profiles (multi-instance)

`[VERIFIED]` Run multiple isolated Hermes instances from one install — each profile gets its own config, memory, sessions, skills, and gateway service:

```bash
hermes profile create work
hermes -p work gateway          # target one profile
hermes profile use work         # set sticky default
```

Great for separating, say, a personal agent from a team support bot on the same box.

---

## 7.5 Provider setup

Switch providers anytime with `hermes model` — no code changes.

### Claude (Anthropic)

`[VERIFIED]` native Anthropic provider with **Claude Code credential auto-discovery**, OAuth PKCE flows, and native prompt caching.

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
hermes model      # pick anthropic + a Claude model
```

`[ILLUSTRATIVE]` `config.yaml`:

```yaml
provider: anthropic
model: claude-opus-4-8
# Hermes can auto-discover Claude Code credentials if present.
fallback_providers:
  - provider: openai
    model: gpt-5
```

### OpenAI

`[VERIFIED]` GPT-5 variants via chat completions or the Codex Responses API; Codex OAuth (GPT-5.5) via your ChatGPT login.

```bash
export OPENAI_API_KEY="sk-..."
hermes model      # pick openai + model
```

### Local models

`[VERIFIED]` **LM Studio** is a first-class local provider (v0.12.0) with auth, doctor checks, reasoning support, and live `/models`. Ollama and any OpenAI-compatible server also work.

```yaml
# config.yaml — local via LM Studio / OpenAI-compatible endpoint
provider: lmstudio          # or a custom openai-compatible base_url
base_url: http://localhost:1234/v1
model: qwen2.5-32b-instruct
```

Other notable providers: **Nous Portal** (first-class, 400+ models), **OpenRouter** (200+), **AWS Bedrock** (native Converse API, IAM, Guardrails), **NVIDIA NIM**, **Azure AI Foundry**, **Google Gemini CLI OAuth**, **Hugging Face**, **DeepSeek**, **z.ai/GLM**, **Kimi/Moonshot**, **MiniMax**.

### Fallback & credential pools

`[VERIFIED]` Configure `fallback_providers` for automatic failover; **credential pools** let you register multiple keys for the *same* provider and rotate (`least_used`, 401 refresh-and-rotate) before falling back elsewhere.

---

## 7.6 Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `hermes` not found after install | Shell not reloaded | `source ~/.bashrc` / `~/.zshrc` |
| Provider errors / auth failures | Key not in the env the process sees | Check `hermes doctor`; export key in the *service* env (systemd `Environment=`) |
| Stuck on 0.13.0 features after installing 0.14.0 | Installed via pip (serves 0.13.0) | Use the git installer for 0.14.0 |
| Gateway won't stream on WhatsApp/Signal/Email | No message-edit API on that platform | Expected — Hermes auto-falls back to non-streaming |
| Agent forgets after Docker recreate | `~/.hermes` not volume-mounted | Mount it (see §7.3) |
| Context errors on long sessions | Window exceeded | `ContextCompressor` handles it; tune `compression.protect_last_n`; `/compress` manually |
| Runaway agent | Need a kill switch | `/stop` ends the current run immediately; `Ctrl+C` in CLI |
| MCP server not loading | Config/auth | `hermes mcp` to (re)install/authenticate; it auto-reloads on config change |
| General diagnosis | — | `hermes doctor` checks all providers; `hermes logs` to follow structured logs |

> **First-aid command:** when anything seems off, run `hermes doctor` before changing config — it pinpoints provider/credential/tool problems across the board.

---

## Key Takeaways

- **Python 3.11+ + Git** are the prerequisites; the **git installer** gives you 0.14.0 (PyPI lags at 0.13.0).
- Golden path: `hermes setup` → `hermes doctor` → `hermes` smoke test → add gateway/cron.
- **Docker:** mount `~/.hermes` or you lose all memory/skills/sessions.
- **VPS:** run `hermes gateway` under systemd; or use **Daytona/Modal serverless** backends to pay near-zero when idle.
- **Providers** switch with `hermes model`; use `fallback_providers` + credential pools for resilience; local via LM Studio/Ollama.
- `hermes doctor` and `/stop` are your most-used troubleshooting tools.

## Common Mistakes

- Installing via pip and expecting 0.14.0 features.
- Forgetting the `~/.hermes` Docker volume → amnesia on redeploy.
- Setting the API key in your shell but not in the systemd service environment.
- Exposing the API server without auth/CORS limits (see Part 10).
- Picking a too-small local model for multi-step tasks.

## Interview Questions

1. What are Hermes's hard prerequisites and why use the git installer over pip right now?
2. Why is mounting `~/.hermes` essential in Docker, and what's in it?
3. How do `fallback_providers` and credential pools differ?
4. When does streaming silently fall back, and why?
5. What does `hermes doctor` do and when do you reach for `/stop`?

## Hands-On Exercises

1. **Local install** + `hermes doctor` green + a smoke-test chat. Then `hermes tools` and disable everything except read-only tools.
2. **Dockerize** with a mounted `~/.hermes`; recreate the container and confirm memory survives.
3. **VPS + systemd**: deploy the gateway, reboot the box, confirm it comes back.
4. **Provider swap**: configure Claude primary + GPT fallback + a local LM Studio model; kill the primary key and watch failover.

## Further Reading

- `getting-started/installation.md`, `user-guide/configuration.md`, `integrations/providers.md` — [docs](https://hermes-agent.nousresearch.com/docs/)
- `guides/aws-bedrock.md`, `getting-started/nix-setup.md`, `user-guide/profiles.md`

---

### Sources

- [hermes-agent-docs README (install, requirements, providers, CLI)](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/) · [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent)
