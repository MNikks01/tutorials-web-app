# n8n Advanced — REST API Access

## Overview

n8n exposes a comprehensive REST API that lets you manage workflows, trigger executions, manage credentials, and query execution history programmatically. This enables CI/CD integration, external workflow orchestration, and building custom management dashboards.

```
┌──────────────────────────────────────────────────────────┐
│                    n8n REST API                           │
│                                                            │
│  /api/v1/                                                 │
│    ├── workflows/        CRUD for workflows               │
│    ├── executions/       Query execution history          │
│    ├── credentials/      Manage credentials               │
│    ├── tags/             Workflow tags                    │
│    └── users/            User management (Enterprise)    │
│                                                            │
│  Authentication:                                          │
│    Header: X-N8N-API-KEY: your_api_key                   │
└──────────────────────────────────────────────────────────┘
```

---

## 1. Getting an API Key

1. In n8n UI → **Settings** (gear icon, bottom left)
2. **n8n API** → **Create an API Key**
3. Copy the key — it's shown only once

Store it securely (in your password manager or secrets manager).

```bash
# Test your API key
curl -H "X-N8N-API-KEY: your_api_key" \
  https://your-n8n.com/api/v1/workflows
```

---

## 2. Workflow Management

### List All Workflows

```bash
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/workflows?limit=50"
```

Response:
```json
{
  "data": [
    {
      "id": "42",
      "name": "Daily Report",
      "active": true,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-15T10:00:00.000Z",
      "tags": [{ "id": "1", "name": "production" }]
    }
  ],
  "nextCursor": null
}
```

### Get a Specific Workflow (with full definition)

```bash
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/workflows/42"
```

Returns the complete workflow JSON including all nodes, connections, and settings.

### Create a Workflow

```bash
curl -X POST \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My New Workflow",
    "nodes": [...],
    "connections": {...},
    "settings": {
      "executionOrder": "v1"
    }
  }' \
  "https://your-n8n.com/api/v1/workflows"
```

### Activate / Deactivate

```bash
# Activate
curl -X PATCH \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "active": true }' \
  "https://your-n8n.com/api/v1/workflows/42/activate"

# Deactivate
curl -X PATCH \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/workflows/42/deactivate"
```

### Delete a Workflow

```bash
curl -X DELETE \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/workflows/42"
```

---

## 3. Triggering Executions

### Trigger via Webhook (Recommended)

The simplest way to trigger a workflow is via its webhook URL. This is available without the API key (but with webhook authentication):

```bash
curl -X POST "https://your-n8n.com/webhook/your-webhook-path" \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Secret: your_secret" \
  -d '{ "event": "new_order", "orderId": 456 }'
```

### Trigger via API (Webhook-based workflows)

For workflows with webhook triggers, send data to the webhook URL directly. The API doesn't have a "run this workflow with this data" endpoint for webhook-triggered workflows — webhooks are the API.

### Triggering with the Execute Workflow Node

The API can create/start workflows, but the most common programmatic trigger pattern for production is to post to a webhook endpoint. The API is better for management tasks.

---

## 4. Execution History

### List Executions

```bash
# All executions
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions?limit=25"

# Filter by workflow
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions?workflowId=42&limit=25"

# Filter by status
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions?status=error&limit=25"

# Combine filters
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions?workflowId=42&status=error&limit=25"
```

### Get Execution Details

```bash
# Basic info
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions/12847"

# Include full node-by-node data
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions/12847?includeData=true"
```

### Delete an Execution

```bash
curl -X DELETE \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  "https://your-n8n.com/api/v1/executions/12847"
```

---

## 5. Programmatic Workflow Management

### Node.js SDK Pattern

There's no official n8n JavaScript SDK, but the API is straightforward to wrap:

```javascript
class N8nClient {
  constructor(baseUrl, apiKey) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.headers = {
      'X-N8N-API-KEY': apiKey,
      'Content-Type': 'application/json'
    };
  }

  async request(method, path, body = null) {
    const options = {
      method,
      headers: this.headers,
    };
    if (body) options.body = JSON.stringify(body);

    const res = await fetch(`${this.baseUrl}/api/v1${path}`, options);
    if (!res.ok) {
      const error = await res.text();
      throw new Error(`n8n API ${method} ${path} → ${res.status}: ${error}`);
    }
    return res.json();
  }

  // Workflows
  async listWorkflows(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request('GET', `/workflows${qs ? '?' + qs : ''}`);
  }

  async getWorkflow(id) {
    return this.request('GET', `/workflows/${id}`);
  }

  async activateWorkflow(id) {
    return this.request('PATCH', `/workflows/${id}/activate`);
  }

  async deactivateWorkflow(id) {
    return this.request('PATCH', `/workflows/${id}/deactivate`);
  }

  // Executions
  async listExecutions(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request('GET', `/executions${qs ? '?' + qs : ''}`);
  }

  async getExecution(id, includeData = false) {
    return this.request('GET', `/executions/${id}?includeData=${includeData}`);
  }

  // Utilities
  async getFailedExecutions(since = null) {
    const params = { status: 'error', limit: 100 };
    if (since) params.lastId = since;
    return this.listExecutions(params);
  }
}

// Usage
const n8n = new N8nClient('https://your-n8n.com', process.env.N8N_API_KEY);

const workflows = await n8n.listWorkflows({ active: true });
const errors = await n8n.getFailedExecutions();
```

---

## 6. CI/CD Integration

Use the n8n API to deploy workflow changes as part of your deployment pipeline.

### Export Workflows to Version Control

```bash
#!/bin/bash
# export-workflows.sh — export all workflows to JSON files

API_KEY="$N8N_API_KEY"
N8N_URL="$N8N_URL"
OUTPUT_DIR="./workflows"

mkdir -p "$OUTPUT_DIR"

# Get all workflow IDs
WORKFLOW_IDS=$(curl -s \
  -H "X-N8N-API-KEY: $API_KEY" \
  "$N8N_URL/api/v1/workflows?limit=100" \
  | jq -r '.data[].id')

# Export each workflow
for ID in $WORKFLOW_IDS; do
  NAME=$(curl -s \
    -H "X-N8N-API-KEY: $API_KEY" \
    "$N8N_URL/api/v1/workflows/$ID" \
    | jq -r '.name' | tr ' ' '_' | tr '[:upper:]' '[:lower:]')

  curl -s \
    -H "X-N8N-API-KEY: $API_KEY" \
    "$N8N_URL/api/v1/workflows/$ID" \
    > "$OUTPUT_DIR/${ID}_${NAME}.json"

  echo "Exported: $ID - $NAME"
done
```

### Import/Deploy Workflows

```bash
#!/bin/bash
# deploy-workflow.sh — import a workflow JSON file

FILE="$1"
API_KEY="$N8N_API_KEY"
N8N_URL="$N8N_URL"

if [ -z "$FILE" ]; then
  echo "Usage: ./deploy-workflow.sh workflow.json"
  exit 1
fi

# Check if workflow exists (by name)
WORKFLOW_NAME=$(jq -r '.name' "$FILE")
EXISTING_ID=$(curl -s \
  -H "X-N8N-API-KEY: $API_KEY" \
  "$N8N_URL/api/v1/workflows" \
  | jq -r ".data[] | select(.name == \"$WORKFLOW_NAME\") | .id")

if [ -n "$EXISTING_ID" ]; then
  echo "Updating existing workflow: $EXISTING_ID"
  curl -X PUT \
    -H "X-N8N-API-KEY: $API_KEY" \
    -H "Content-Type: application/json" \
    -d @"$FILE" \
    "$N8N_URL/api/v1/workflows/$EXISTING_ID"
else
  echo "Creating new workflow"
  curl -X POST \
    -H "X-N8N-API-KEY: $API_KEY" \
    -H "Content-Type: application/json" \
    -d @"$FILE" \
    "$N8N_URL/api/v1/workflows"
fi
```

### GitHub Actions Example

```yaml
# .github/workflows/deploy-n8n.yml
name: Deploy n8n Workflows

on:
  push:
    branches: [main]
    paths: ['workflows/**']

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Deploy changed workflows
        env:
          N8N_API_KEY: ${{ secrets.N8N_API_KEY }}
          N8N_URL: ${{ secrets.N8N_URL }}
        run: |
          for FILE in $(git diff --name-only HEAD~1 HEAD -- 'workflows/*.json'); do
            echo "Deploying: $FILE"
            ./scripts/deploy-workflow.sh "$FILE"
          done
```

---

## 7. Monitoring with the API

### Build a Health Check Endpoint

Use a simple script to check n8n health and active workflows:

```javascript
async function checkN8nHealth(baseUrl, apiKey) {
  const client = new N8nClient(baseUrl, apiKey);

  try {
    // Check API responds
    const workflows = await client.listWorkflows({ active: true });
    const activeCount = workflows.data.length;

    // Check for recent errors (last hour)
    const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
    const errors = await client.listExecutions({
      status: 'error',
      limit: 10
    });

    return {
      healthy: true,
      activeWorkflows: activeCount,
      recentErrors: errors.data.length,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      healthy: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}
```

---

## Common Mistakes

**Mistake 1: Exposing the API key in frontend code**
The n8n API key has full access to your n8n instance. Never embed it in client-side JavaScript.

**Mistake 2: Not paginating large result sets**
The API returns maximum 250 items per call. Use `nextCursor` to paginate:
```javascript
let cursor = null;
const allWorkflows = [];
do {
  const params = { limit: 100 };
  if (cursor) params.cursor = cursor;
  const result = await client.listWorkflows(params);
  allWorkflows.push(...result.data);
  cursor = result.nextCursor;
} while (cursor);
```

**Mistake 3: Confusing workflow ID types**
Workflow IDs are strings in some API versions and numbers in others. Always coerce to string when comparing: `String(workflowId)`.

---

## Best Practices

1. **Create a dedicated API key** for each integration — one for CI/CD, one for monitoring, etc.
2. **Store API keys in secrets managers** — AWS Secrets Manager, GitHub Secrets, etc.
3. **Rate limit your API calls** — n8n API has rate limits; add delays for bulk operations.
4. **Version control your workflow JSON** — export and commit after every meaningful change.
5. **Test API operations on staging n8n** before running against production.

---

## Further Reading

- [n8n API Reference](https://docs.n8n.io/api/api-reference/)
- [n8n API Authentication](https://docs.n8n.io/api/authentication/)
- [n8n CLI for workflow import/export](https://docs.n8n.io/hosting/cli-commands/)
