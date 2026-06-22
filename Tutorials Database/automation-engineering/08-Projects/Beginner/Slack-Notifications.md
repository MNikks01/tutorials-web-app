# Slack Notifications Hub

## Overview

This project builds a centralized Slack notification system that consolidates three distinct alert streams: GitHub pull request events, server health monitoring, and scheduled daily reminders. Rather than maintaining separate integrations for each concern, one n8n workflow per stream feeds a unified Slack channel architecture, giving your team a single place to stay informed.

By the end of this project you will understand how to receive GitHub webhooks in n8n, poll an HTTP endpoint for server health, use schedule triggers for time-based automations, format rich Slack Block Kit messages, and route notifications to different channels based on severity.

**Estimated build time:** 2–4 hours  
**Difficulty:** Beginner  
**Tools:** n8n, Slack (Bot Token), GitHub Webhooks

---

## Requirements

### Accounts and Credentials
- Slack workspace with permission to create apps and bots
- GitHub repository (owner or admin access to configure webhooks)
- n8n instance accessible from the internet (for GitHub webhook delivery)
- Server or API endpoint to monitor (can be your own n8n instance URL)

### n8n Version
- n8n >= 0.220.0

### Slack App Permissions Required
- `chat:write` — post messages
- `chat:write.public` — post to channels the bot hasn't joined
- `channels:read` — list channels

### GitHub Webhook Events Required
- `pull_request` — opened, closed, merged, review_requested
- `pull_request_review` — submitted

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Event Sources                               │
│                                                                     │
│  ┌──────────────┐   ┌──────────────────┐   ┌──────────────────┐    │
│  │    GitHub    │   │   Your Servers   │   │   Clock / Cron   │    │
│  │  (Webhooks)  │   │  (HTTP Health)   │   │  (Scheduled)     │    │
│  └──────┬───────┘   └────────┬─────────┘   └────────┬─────────┘    │
│         │                   │                        │              │
└─────────┼───────────────────┼────────────────────────┼─────────────┘
          │                   │                        │
          ▼                   ▼                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      n8n Workflow Engine                            │
│                                                                     │
│  ┌─────────────────┐  ┌──────────────────┐  ┌────────────────────┐ │
│  │  Workflow A     │  │   Workflow B      │  │   Workflow C       │ │
│  │  GitHub PR      │  │   Server Health   │  │   Daily Digest     │ │
│  │  Notifications  │  │   Monitor         │  │   & Reminders      │ │
│  └────────┬────────┘  └────────┬──────────┘  └─────────┬──────────┘ │
│           │                   │                         │           │
└───────────┼───────────────────┼─────────────────────────┼───────────┘
            │                   │                         │
            ▼                   ▼                         ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          Slack Channels                             │
│                                                                     │
│   #eng-prs         #alerts-critical      #team-digest              │
│   (PR events)      (Health failures)     (Daily summary)           │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

### Workflow A — GitHub PR Notifications

```
[Webhook Trigger: GitHub POST]
   │  Receives PR event payload
   │
   ▼
[Function: Parse GitHub Event]
   │  - Extract event type from header X-GitHub-Event
   │  - Extract PR title, author, URL, target branch
   │  - Determine action (opened/closed/merged/review_requested)
   │
   ▼
[Switch: Route by PR Action]
   ├── opened          → [Format: PR Opened Message]
   ├── closed + merged → [Format: PR Merged Message]
   ├── closed          → [Format: PR Closed Message]
   ├── review_requested→ [Format: Review Requested Message]
   └── (other)         → [No-op / Skip]
        │
        ▼
[Slack: Post to #eng-prs]
```

### Workflow B — Server Health Monitor

```
[Schedule Trigger: Every 5 Minutes]
   │
   ▼
[HTTP Request: GET /health for each server]
   │  (Use SplitInBatches for multiple servers)
   │
   ▼
[Function: Evaluate Health]
   │  - Check status code (200 = healthy)
   │  - Check response time < 2000ms
   │  - Check response body for {"status": "ok"}
   │
   ▼
[IF: Is Unhealthy?]
   ├── YES → [Set: Build Alert Message]
   │              │
   │              ▼
   │         [IF: Was Previously Alerted?]
   │              ├── NO  → [Slack: Post Critical Alert]
   │              │              └── [Set Static Data: alerted=true]
   │              └── YES → [Skip: Already alerted]
   │
   └── NO  → [IF: Was Previously Alerted? (Recovery)]
                  ├── YES → [Slack: Post Recovery Message]
                  │              └── [Set Static Data: alerted=false]
                  └── NO  → [Skip: Still healthy]
```

### Workflow C — Daily Digest

```
[Schedule Trigger: 9:00 AM weekdays]
   │
   ▼
[HTTP Request: GitHub API — PRs opened today]
   │
   ▼
[HTTP Request: GitHub API — PRs merged today]
   │
   ▼
[HTTP Request: Get open issues count]
   │
   ▼
[Function: Compile Digest]
   │  - Count PRs, issues, deployments
   │  - Format markdown sections
   │
   ▼
[Slack: Post to #team-digest]
```

---

## Step-by-Step Implementation

### Step 1: Create the Slack Bot

1. Go to [api.slack.com/apps](https://api.slack.com/apps) and click **Create New App → From Scratch**.
2. Name it `n8n Notifications` and select your workspace.
3. Go to **OAuth & Permissions → Bot Token Scopes** and add: `chat:write`, `chat:write.public`, `channels:read`.
4. Click **Install to Workspace** and copy the **Bot User OAuth Token** (starts with `xoxb-`).
5. In n8n, create a **Slack credential** using this Bot Token.
6. Invite the bot to each target channel: `/invite @n8n Notifications`

### Step 2: Build Workflow A — GitHub PR Notifications

#### Node 1 — Webhook Trigger

- **Node type:** Webhook
- **HTTP Method:** POST
- **Path:** `github-pr-events`
- **Authentication:** Header Auth
  - Header Name: `X-Hub-Signature-256`
  - This is used for verification (implement in Function node below)
- **Response Mode:** Immediately (respond 200 before processing)

After activating the workflow, copy the webhook URL (e.g., `https://your-n8n.com/webhook/github-pr-events`).

**Configure GitHub Webhook:**
1. In your GitHub repo → Settings → Webhooks → Add webhook.
2. Payload URL: paste your n8n webhook URL.
3. Content type: `application/json`.
4. Secret: choose a random string (store it in n8n as an environment variable).
5. Events: select **Pull requests** and **Pull request reviews**.

#### Node 2 — Function: Parse GitHub Event

```javascript
const headers = $input.item.json.headers;
const body = $input.item.json.body;

const event = headers['x-github-event'] || headers['X-GitHub-Event'];
const action = body.action;
const pr = body.pull_request;

if (!pr) {
  return []; // Not a PR event, skip
}

const isMerged = action === 'closed' && pr.merged === true;

return {
  json: {
    event,
    action: isMerged ? 'merged' : action,
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.html_url,
    prAuthor: pr.user?.login,
    prAuthorAvatar: pr.user?.avatar_url,
    targetBranch: pr.base?.ref,
    sourceBranch: pr.head?.ref,
    isDraft: pr.draft,
    reviewers: body.requested_reviewers?.map(r => r.login) || [],
    reviewerRequested: body.requested_reviewer?.login || null,
    repoName: body.repository?.full_name,
    additions: pr.additions,
    deletions: pr.deletions,
    changedFiles: pr.changed_files,
  }
};
```

#### Node 3 — Switch: Route by PR Action

- **Value:** `{{ $json.action }}`
- **Routes:**
  - `opened`
  - `merged`
  - `closed`
  - `review_requested`
- **Fallback output:** connected to a No-op node

#### Node 4a — Format: PR Opened Message

Use a Set node to build the Slack Block Kit blocks:

```javascript
// Use a Function node to build blocks
const json = $input.item.json;

const blocks = [
  {
    type: "header",
    text: {
      type: "plain_text",
      text: `🔀 New PR #${json.prNumber}: ${json.prTitle}`,
      emoji: true
    }
  },
  {
    type: "section",
    fields: [
      { type: "mrkdwn", text: `*Author:*\n@${json.prAuthor}` },
      { type: "mrkdwn", text: `*Repository:*\n${json.repoName}` },
      { type: "mrkdwn", text: `*Branch:*\n\`${json.sourceBranch}\` → \`${json.targetBranch}\`` },
      { type: "mrkdwn", text: `*Changes:*\n+${json.additions} / -${json.deletions} (${json.changedFiles} files)` }
    ]
  },
  {
    type: "actions",
    elements: [
      {
        type: "button",
        text: { type: "plain_text", text: "View PR" },
        url: json.prUrl,
        style: "primary"
      }
    ]
  }
];

return {
  json: {
    ...json,
    slackBlocks: JSON.stringify(blocks),
    slackText: `New PR: ${json.prTitle} by ${json.prAuthor}`
  }
};
```

#### Node 5 — Slack: Post Message

- **Node type:** Slack
- **Credential:** n8n Notifications Bot
- **Resource:** Message
- **Operation:** Post
- **Channel:** `#eng-prs`
- **Text:** `{{ $json.slackText }}`
- **Blocks:** `{{ $json.slackBlocks }}`

### Step 3: Build Workflow B — Server Health Monitor

#### Node 1 — Schedule Trigger

- **Trigger:** Schedule
- **Interval:** Every 5 minutes

#### Node 2 — Code: Define Servers

```javascript
// Define your server list here
const servers = [
  { name: 'API Server', url: 'https://api.yourapp.com/health', critical: true },
  { name: 'Web App', url: 'https://yourapp.com/health', critical: true },
  { name: 'Background Worker', url: 'https://worker.yourapp.com/health', critical: false },
];

return servers.map(server => ({ json: server }));
```

#### Node 3 — HTTP Request: Check Health

- **Node type:** HTTP Request
- **URL:** `{{ $json.url }}`
- **Method:** GET
- **Timeout:** 5000ms
- **Continue on Fail:** true (so one failure doesn't stop others)
- **Include response time in output:** true

#### Node 4 — Function: Evaluate Health Status

```javascript
const item = $input.item.json;

// HTTP Request node adds statusCode and responseTime when "Include Headers" is on
const statusCode = item.statusCode || 0;
const responseTime = item.responseTime || 9999;
const body = item.body || {};

const isHealthy = (
  statusCode >= 200 &&
  statusCode < 300 &&
  responseTime < 2000 &&
  (body.status === 'ok' || body.status === 'healthy' || statusCode === 200)
);

const alertKey = `server_alerted_${item.name.replace(/\s/g, '_')}`;
const wasAlerted = await $workflow.getStaticData('node', alertKey) || false;

return {
  json: {
    ...item,
    isHealthy,
    wasAlerted,
    alertKey,
    statusCode,
    responseTime,
    errorMessage: item.error?.message || null
  }
};
```

#### Node 5 — IF: Is Unhealthy?

- **Condition:** `{{ $json.isHealthy }}` equals `false`
- **True:** → Alert path
- **False:** → Recovery check path

#### Node 6 — Slack: Post Critical Alert

```javascript
// In a Function node before Slack, build the message
const json = $input.item.json;
const emoji = json.critical ? '🚨' : '⚠️';
const color = json.critical ? 'danger' : 'warning';

const attachments = [{
  color,
  blocks: [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `${emoji} *Server Down: ${json.name}*\n` +
              `Status: \`${json.statusCode}\` | Response time: ${json.responseTime}ms\n` +
              `URL: ${json.url}\n` +
              (json.errorMessage ? `Error: ${json.errorMessage}` : '')
      }
    },
    {
      type: "context",
      elements: [
        { type: "mrkdwn", text: `Detected at ${new Date().toISOString()}` }
      ]
    }
  ]
}];
```

### Step 4: Build Workflow C — Daily Digest

#### Node 1 — Schedule Trigger

- **Trigger:** Schedule
- **Time:** 9:00 AM
- **Days:** Monday–Friday (use Cron: `0 9 * * 1-5`)

#### Node 2 — HTTP Request: GitHub Stats

Use the GitHub API to get today's PR stats:

```
GET https://api.github.com/search/issues?q=repo:org/repo+is:pr+created:{{ new Date().toISOString().split('T')[0] }}
Authorization: token {{ $env.GITHUB_TOKEN }}
```

#### Node 3 — Function: Compile Digest

```javascript
const prData = $('Get PRs Today').first().json;
const mergedData = $('Get Merged Today').first().json;

const openedToday = prData.total_count || 0;
const mergedToday = mergedData.total_count || 0;

const today = new Date().toLocaleDateString('en-US', { 
  weekday: 'long', month: 'long', day: 'numeric' 
});

const blocks = [
  {
    type: "header",
    text: { type: "plain_text", text: `📊 Daily Engineering Digest — ${today}` }
  },
  {
    type: "section",
    fields: [
      { type: "mrkdwn", text: `*PRs Opened Today:*\n${openedToday}` },
      { type: "mrkdwn", text: `*PRs Merged Today:*\n${mergedToday}` },
    ]
  },
  {
    type: "divider"
  },
  {
    type: "section",
    text: {
      type: "mrkdwn",
      text: `_Have a productive day! Remember to review open PRs and update your tickets._`
    }
  }
];

return {
  json: {
    slackBlocks: JSON.stringify(blocks),
    slackText: `Daily Digest for ${today}`
  }
};
```

---

## Node Configuration Details

### Webhook Security (GitHub Signature Verification)

GitHub signs each webhook payload with your secret. Add this verification at the top of Workflow A:

```javascript
const crypto = require('crypto');
const secret = process.env.GITHUB_WEBHOOK_SECRET;
const payload = JSON.stringify($input.item.json.body);
const signature = $input.item.json.headers['x-hub-signature-256'];

const expected = 'sha256=' + crypto
  .createHmac('sha256', secret)
  .update(payload)
  .digest('hex');

if (signature !== expected) {
  throw new Error('Invalid GitHub webhook signature');
}
```

### Slack Block Kit Tips

| Block Type | Use Case |
|---|---|
| `header` | Bold title at top |
| `section` with `fields` | Two-column key-value pairs |
| `section` with `text` | Single paragraph |
| `actions` | Clickable buttons with URLs |
| `divider` | Visual separator |
| `context` | Small muted text (timestamps, metadata) |

### Rate Limit Handling

Slack's API rate limit is 1 message per second per channel. For Workflow B monitoring many servers, add a **Wait** node (1 second delay) between Slack posts if you have more than 10 servers.

---

## Testing Strategy

### Testing the GitHub Webhook

Use GitHub's webhook delivery tester:
1. Go to your repo → Settings → Webhooks → [your webhook] → Recent Deliveries.
2. Click **Redeliver** on any past event.
3. Watch n8n's execution log.

Or use a tool like `curl` to simulate:
```bash
curl -X POST https://your-n8n.com/webhook/github-pr-events \
  -H "Content-Type: application/json" \
  -H "X-GitHub-Event: pull_request" \
  -d '{
    "action": "opened",
    "pull_request": {
      "number": 42,
      "title": "Test PR",
      "html_url": "https://github.com/org/repo/pull/42",
      "user": {"login": "testuser", "avatar_url": ""},
      "base": {"ref": "main"},
      "head": {"ref": "feature/test"},
      "draft": false,
      "additions": 100,
      "deletions": 20,
      "changed_files": 5
    },
    "repository": {"full_name": "org/repo"}
  }'
```

### Testing Server Health Monitor

1. Temporarily point one server URL to `https://httpstat.us/503` (returns 503).
2. Trigger the workflow manually.
3. Verify alert appears in Slack.
4. Change the URL back to a healthy endpoint.
5. Trigger again — verify recovery message appears.
6. Trigger a third time — verify no duplicate recovery message.

### Testing the Daily Digest

1. Use the **Test Workflow** button in n8n.
2. Verify the Slack message appears in #team-digest.
3. Check that PR counts are not zero (if any PRs exist today).

---

## Deployment

### Ensuring Webhook Reliability

GitHub retries webhook delivery 3 times if it doesn't receive a 200 response. Configure your Webhook node to **respond immediately** before processing to avoid timeouts causing GitHub to retry and you posting duplicate Slack messages.

In n8n Webhook node settings:
- **Response Mode:** Immediately (respond 200 before the rest of the workflow runs)

### n8n Process Manager Setup

If self-hosting with PM2:
```bash
pm2 start n8n --name n8n-notifications
pm2 save
pm2 startup
```

### Production Checklist

- [ ] Slack bot invited to #eng-prs, #alerts-critical, #team-digest
- [ ] GitHub webhook configured with secret
- [ ] GITHUB_WEBHOOK_SECRET set in n8n environment
- [ ] GITHUB_TOKEN set for API calls in Workflow C
- [ ] All three workflows are Active
- [ ] Server list in Workflow B is up to date
- [ ] Schedule times match your team's timezone

---

## Common Issues

### Issue: Slack Messages Not Appearing

**Symptom:** n8n executes successfully but no message in Slack.

**Fix:**
1. Check bot is in the channel (`/invite @your-bot`).
2. Verify the Bot Token is correct (must start with `xoxb-`, not `xoxp-`).
3. Check the channel name — `#eng-prs` in Slack = `eng-prs` in n8n (without the `#`).

### Issue: GitHub Webhooks Return 404

**Symptom:** GitHub reports webhook delivery failed with 404.

**Fix:** Confirm the webhook URL matches the path in the Webhook node exactly. The path is case-sensitive. Also confirm the workflow is **Active** — inactive workflows return 404.

### Issue: Health Monitor Fires False Alerts

**Symptom:** Server is healthy but alerts are firing.

**Fix:**
1. Increase timeout from 5000ms to 10000ms for slow servers.
2. Check that your health endpoint actually returns 200. Test with `curl -I https://yourserver.com/health`.
3. Some load balancers return 302 redirects — use `followRedirects: true` in the HTTP Request node.

### Issue: Duplicate Slack Notifications

**Symptom:** Same event posts multiple times.

**Fix:** GitHub may retry if your webhook responds slowly. Set **Response Mode: Immediately** on the Webhook trigger. For health monitors, implement the static data deduplication pattern shown in the workflow diagram.

---

## Extensions

### 1. PR Review Reminders

Add a sub-workflow that checks for PRs open > 48 hours with no review activity and posts a reminder mentioning the assigned reviewer.

### 2. Deployment Notifications

Add a webhook endpoint for your CI/CD pipeline (GitHub Actions, CircleCI) to notify Slack on deploy start, success, and failure with the deploying user and commit message.

### 3. Incident Escalation

When Workflow B posts a critical alert, also:
- Create a PagerDuty incident via API
- Post to a #incidents channel with war-room instructions
- Send an SMS via Twilio to the on-call engineer

### 4. Interactive Slack Commands

Use Slack's slash commands + incoming webhooks to let your team query n8n:
- `/prstatus` — post current open PRs
- `/serverhealth` — post current health status on demand

### 5. Custom Metrics Dashboard

Instead of only Slack, also write health check results to a Google Sheet or InfluxDB, then visualize in Grafana for historical uptime tracking.
