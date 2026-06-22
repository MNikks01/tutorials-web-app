# Part 10 — Production Deployment

> **Goal:** ship either agent safely across local / Docker / VPS / AWS / DigitalOcean / Railway, with proper secrets, monitoring, logging, backups, security, and cost control.
>
> **This is the most safety-critical part of the course.** You are deploying an LLM with shell access that acts on a loop. Read §10.7 (security) before §10.1.

---

## 10.1 The deployment spectrum

```mermaid
flowchart LR
    Local["Local machine<br/>(dev / personal)"] --> Docker["Docker<br/>(isolation + reproducible)"]
    Docker --> VPS["VPS<br/>(always-on, $5)"]
    VPS --> Cloud["Cloud<br/>(AWS / DO / Railway)"]
    Cloud --> Serverless["Serverless<br/>(Hermes: Daytona/Modal)"]
```

| Target | OpenClaw | Hermes | Best for |
|--------|----------|--------|----------|
| **Local** | `openclaw gateway` (daemon/foreground) | `hermes` / `hermes gateway` | Dev, testing |
| **Docker** | Run gateway in a container | Official Dockerfile; mount `~/.hermes` | Isolation, reproducibility |
| **VPS** | $5 box, systemd/LaunchAgent | $5 box, systemd | Always-on personal agent |
| **AWS** | EC2 (+ Pulumi); optional Bedrock models | EC2/Fargate; native Bedrock provider | Teams, existing AWS |
| **DigitalOcean** | Droplet + Docker | Droplet + Docker | Simple managed VPS |
| **Railway** | Container deploy | Container deploy | Fastest PaaS push |
| **Serverless** | — | Daytona / Modal (hibernate) | Near-zero idle cost |
| **Managed** | — | Hermes Cloud (60s) | No infra at all |

---

## 10.2 Local & Docker

**Local** is covered in Parts 3 and 7. For production-ish local, prefer Docker even on your own machine for the **isolation** (a container you can kill) — recall OpenClaw's own advice: run on a machine/VM you can physically unplug.

**Docker essentials:**

`[ILLUSTRATIVE]` OpenClaw:
```yaml
services:
  openclaw:
    image: openclaw/openclaw   # verify exact image name in repo
    command: openclaw gateway --port 18789
    restart: unless-stopped
    environment: [ANTHROPIC_API_KEY, OPENAI_API_KEY]
    volumes:
      - ./oc-state:/root/.openclaw   # persist config/state/memory
      - ./workspace:/workspace        # AGENTS.md, MEMORY.md, skills/
    # NOTE: do NOT publish :18789 to 0.0.0.0 — bind to localhost only
    ports: ["127.0.0.1:18789:18789"]
```

`[VERIFIED-ish]` Hermes (official Dockerfile exists; mount `~/.hermes`):
```yaml
services:
  hermes:
    build: .
    command: hermes gateway
    restart: unless-stopped
    environment: [ANTHROPIC_API_KEY, OPENAI_API_KEY]
    volumes:
      - ./hermes-state:/root/.hermes   # SQLite, skills, memory, config — REQUIRED
```

**The two non-negotiables:** persist the state volume (or you lose all memory/skills), and **never bind the control/API port to a public interface**.

---

## 10.3 VPS (DigitalOcean, Hetzner, Linode, etc.)

The canonical $5 deployment. Steps:

1. **Create a small droplet** (1–2 GB RAM; 4 GB if browser automation). Ubuntu LTS.
2. **Harden:** non-root user, SSH keys only (disable password auth), `ufw` allowing only SSH, automatic security updates.
3. **Install** the agent (Parts 3 / 7).
4. **Run under systemd** (`Restart=always`) so it survives crashes/reboots — see the Hermes unit in Part 7; OpenClaw uses its `--install-daemon` flag.
5. **Bind locally + tunnel.** Access the dashboard/API over an **SSH tunnel** (`ssh -L 18789:localhost:18789 user@host`), never a public port.

```mermaid
flowchart LR
    You["Your laptop"] -- "SSH tunnel" --> VPS["VPS: gateway on 127.0.0.1"]
    VPS -- "outbound only" --> LLM["LLM provider API"]
    VPS -. "firewall: SSH in only" .- Net["Internet"]
```

> DigitalOcean and Hetzner are the common picks; OpenClaw's docs explicitly mention AWS/Hetzner with **Pulumi** for IaC.

---

## 10.4 AWS

Two layers to think about: **where the agent runs** and **which model it uses**.

- **Run:** EC2 (simplest; treat like a VPS) or ECS/Fargate (containerized, managed). Put it in a **private subnet**; egress to model APIs via NAT; access via SSM Session Manager or a bastion — no public inbound.
- **Models:** Hermes has a **native AWS Bedrock provider** (Converse API, IAM auth, inference profiles `us.`/`global.`, Guardrails). OpenClaw can use Bedrock via OpenAI-compatible endpoints/config.
- **Secrets:** AWS Secrets Manager or SSM Parameter Store (SecureString); inject as env at task start. Use an **IAM role**, not long-lived keys, where possible (Bedrock via IAM is ideal).
- **IaC:** Pulumi (OpenClaw docs mention it) or Terraform.

```mermaid
flowchart TB
    subgraph VPC["AWS VPC"]
        subgraph Priv["Private subnet"]
            Agent["Agent (EC2/Fargate)"]
        end
        NAT["NAT gateway"]
        SM["Secrets Manager / SSM"]
    end
    Agent --> NAT --> Bedrock["Bedrock / external LLM"]
    Agent --> SM
    Admin["You"] -- "SSM Session Manager" --> Agent
```

---

## 10.5 DigitalOcean & Railway

- **DigitalOcean:** a Droplet is just a VPS (use §10.3). Or use the **Container Registry + App Platform** to run the Docker image; attach a persistent volume for state. Keep the control port internal.
- **Railway:** the fastest PaaS path — push the container, set env vars in the dashboard, attach a **volume** for `~/.hermes` (Hermes) or `~/.openclaw` + workspace (OpenClaw). Caution: PaaS platforms expose a public URL by default — **do not** route the control/API plane to it without auth; prefer running only the gateway (which talks *outbound* to messaging platforms) rather than exposing an inbound dashboard.

```mermaid
flowchart LR
    Repo["Git repo (Dockerfile)"] --> Railway["Railway build & deploy"]
    Railway --> Vol[("Persistent volume<br/>~/.hermes / ~/.openclaw")]
    Railway --> Env["Env vars (secrets)"]
    Railway --> Out["Outbound to LLM + messaging"]
```

---

## 10.6 Secrets management

| Environment | Where secrets go |
|-------------|------------------|
| Local/dev | `.env` file (git-ignored) or shell exports |
| Docker | Compose `environment:`/`env_file`, or Docker secrets |
| systemd/VPS | `Environment=` in the unit, or `EnvironmentFile=` with `chmod 600` |
| AWS | Secrets Manager / SSM SecureString + IAM role |
| Railway/DO | Platform secret store (dashboard env vars) |

**Rules:**
- Never commit keys; never put them in `SKILL.md`/`config.yaml` checked into git.
- Prefer **OAuth / IAM roles** over static keys where supported (Anthropic OAuth, Bedrock IAM, Hermes credential pools for rotation).
- Hermes adds **secret redaction** (`agent/redact.py`) so keys don't leak into logs/tool output — keep `security.redact_secrets` on.
- Set **provider-level spending limits** *and* alerts (this is also cost control — see §10.10).

---

## 10.7 Security (read this twice)

Both agents run an LLM with shell/browser/email access on a loop. The threat model is large. Apply **defense in depth**:

```mermaid
flowchart TB
    L1["1 · Isolation<br/>dedicated VM/container, killable"] --> L2
    L2["2 · Network<br/>no public inbound; bind localhost; SSH tunnel"] --> L3
    L3["3 · Approvals<br/>gate every send/delete/pay/post"] --> L4
    L4["4 · Least privilege<br/>read-only tools by default; scoped OAuth"] --> L5
    L5["5 · Supply chain<br/>fork+audit every third-party skill"] --> L6
    L6["6 · Redaction & secrets<br/>PII/secret redaction; secrets in a vault"] --> L7
    L7["7 · Patch & monitor<br/>pin versions; watch logs; spending alerts"]
```

Concrete checklist (synthesizes both projects' documented guidance):

- **Run isolated.** Dedicated VM/container you can unplug. Never your daily driver with real creds on day one.
- **No public exposure.** OpenClaw's CVE-2026-25253 (1-click RCE) hit 21,000+ internet-exposed instances. Bind to localhost; access via SSH tunnel/SSM. Don't put the dashboard/API on a public PaaS URL.
- **Gate irreversible actions.** Payments, deletions, sends, public posts → human approval, always. Hermes Smart Approvals can *learn* safe commands but you set the boundary; OpenClaw uses tool policies/exec approvals.
- **Least privilege tools.** Enable read-only tools first (`hermes tools` / OpenClaw tool policies). Scope OAuth (e.g. Gmail read before send).
- **Audit every skill.** 26% of community skills had ≥1 vuln; 230+ malicious skills hit ClawHub in a week. Fork, read every line, then install. Pin to a reviewed version.
- **Redact.** Keep PII redaction and secret redaction on (Hermes). Don't log raw tool output containing secrets.
- **Patch fast.** Pin OpenClaw to `2026.1.29`+ (CVE fix); `hermes update` for Hermes; watch the repos' security advisories.
- **Kill switch.** Know how to stop it: `/stop` (Hermes), stop the daemon/container, or physically.

---

## 10.8 Monitoring & 10.9 Logging

**Logging:**
- OpenClaw: foreground gateway logs to terminal; daemon logs via the service manager (`journalctl -u ...`).
- Hermes: `hermes logs` follows structured logs; a `RedactingFormatter` scrubs secrets from all log output.
- Ship logs off-box (e.g. to a log service) so a compromised host can't erase its tracks.

**Monitoring (what to watch):**

| Signal | Why |
|--------|-----|
| API spend / token usage | Runaway heartbeat/cron can burn $100s overnight |
| Tool-call volume & types | Spot the agent doing unexpected things (mass sends/deletes) |
| Error/fallback rate | Provider outages, failover thrashing |
| Heartbeat/cron firing | Confirm jobs run (and *only* the ones you set) |
| Uptime/health | `openclaw gateway status` / `hermes doctor`; systemd restarts |
| Approval requests | A spike may signal a prompt-injection attempt |

`[ILLUSTRATIVE]` a simple watchdog cron that alerts on spend:
```bash
# pseudo: pull provider usage, alert if today's spend > threshold
spend=$(your_provider_usage_cli --today)
[ "$spend" -gt 20 ] && notify "Agent spend $spend > $20 today"
```

---

## 10.10 Backups

| Tool | What to back up | How |
|------|-----------------|-----|
| OpenClaw | Workspace (`AGENTS.md`, `MEMORY.md`, `skills/`, logs) + `~/.openclaw` | It's files — `git commit` the workspace; snapshot/rsync `~/.openclaw` |
| Hermes | `~/.hermes` (SQLite DB = sessions/memory/skills, plugins, config) | Snapshot the volume; `sqlite3 .backup`; per-profile dirs |

Because OpenClaw memory is plain files, **Git is a natural backup + audit log** of what your agent learned. For Hermes, snapshot the SQLite DB on a schedule (and *before* `hermes update`).

---

## 10.11 Cost optimization

The dominant cost is **LLM tokens**, and the dominant driver is **how often the agent wakes and how big its prompts are.**

| Lever | Action |
|-------|--------|
| **Model split** | Frontier model for the orchestrator; cheap model for heartbeats/subagents/compression. |
| **Schedule discipline** | Fewer/larger heartbeat cycles or cron jobs beat constant polling. A misconfigured heartbeat is the #1 surprise bill. |
| **Context hygiene** | Lean memory files; let Hermes compression do its job; prune skills (Curator). |
| **Provider limits + alerts** | Hard spend caps *at the provider*, not just in agent config. |
| **Serverless idle** | Hermes Daytona/Modal hibernate when idle → near-zero between sessions. |
| **Local models** | Zero per-token cost if you have 24 GB+ VRAM for a 32B+ model. |

Documented cost ranges: OpenClaw light use $5–20/mo, active $50–150/mo, unoptimized "thousands." A heavy heartbeat on a frontier model can hit $270–540/mo. One user cut $70/mo to near-zero just by fixing redundant calls and verbose logging.

---

## Key Takeaways

- Deployment ladder: **local → Docker → VPS → cloud → serverless/managed.** Hermes adds serverless (Daytona/Modal) and a hosted cloud; OpenClaw is self-host.
- **Two non-negotiables everywhere:** persist the state volume; never expose the control/API plane publicly.
- **Security is defense-in-depth:** isolation, no public inbound, approvals on irreversible actions, least-privilege tools, audited skills, redaction, fast patching, a kill switch.
- **Monitor spend and tool-call patterns**; back up files (OpenClaw) / SQLite (Hermes); the biggest cost lever is **model split + schedule discipline**.

## Common Mistakes

- Publishing the dashboard/API to a public URL (Railway/DO/EC2) — the RCE vector.
- No state volume → amnesia on redeploy.
- Frontier model on every heartbeat → shock bill.
- Installing unaudited ClawHub/community skills in prod.
- No spend alert; no kill-switch plan.
- Static keys in code/config instead of a secret store / IAM role.

## Interview Questions

1. What two things must every production deployment get right, regardless of platform?
2. Lay out a defense-in-depth model for an autonomous shell-capable agent.
3. How would you deploy on AWS without any public inbound, using Bedrock + IAM?
4. What do you back up for OpenClaw vs Hermes, and how?
5. Name the top three cost levers and the most common surprise-bill cause.

## Hands-On Exercises

1. **Harden a VPS** deployment: non-root user, SSH-key-only, ufw, systemd `Restart=always`, localhost-bound control port, SSH-tunnel access. Document each step.
2. **Secrets**: move all keys to a secret store (or SSM/Secrets Manager) and confirm none appear in logs (test Hermes redaction).
3. **Spend guardrail**: set a provider hard limit + an alerting watchdog; trigger it deliberately.
4. **Backup/restore drill**: back up state, destroy the instance, restore, and verify memory/skills survived.
5. **Red-team**: try to reach the control plane from another host; confirm you can't.

## Further Reading

- OpenClaw security/production section (Milvus guide) — [link](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)
- Hermes `user-guide/security.md`, `guides/aws-bedrock.md`, Docker/Nix/profiles docs — [docs](https://hermes-agent.nousresearch.com/docs/)
- CVE-2026-25253 — [The Hacker News](https://thehackernews.com/2026/02/openclaw-bug-enables-one-click-remote.html)

---

### Sources

- [Milvus OpenClaw guide (security, cost, hardware)](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md) · [hermes-agent-docs](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/)
