# Module 09: Serverless Lambda & API Gateway — Practical Guide

## What You'll Build

A serverless REST API for your MERN app using AWS Lambda + API Gateway HTTP API, triggered by HTTP requests and integrated with your existing MongoDB Atlas database.

## Prerequisites

- Node.js 20+ installed
- AWS CLI configured
- MongoDB Atlas cluster (or existing AWS DocumentDB)
- Existing Cognito User Pool (from Module 06)

## Step 1: Create Your First Lambda Function (Console)

1. Go to **Lambda** → **Create function**
2. **Function name:** `mern-api-users`
3. **Runtime:** Node.js 20.x
4. **Architecture:** x86_64
5. **Execution role:** Create new role with basic Lambda permissions
6. Click **Create function**

## Step 2: Write the Handler

In the Lambda console code editor, replace the default:

```javascript
// index.mjs (use .mjs for ES modules, or index.js with "type": "module" in package.json)
export const handler = async (event, context) => {
  console.log('Event:', JSON.stringify(event, null, 2));

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify({
      message: 'Hello from Lambda!',
      path: event.rawPath,
      method: event.requestContext.http.method,
    }),
  };
};
```

Click **Deploy**, then **Test** with a test event.

## Step 3: Add Environment Variables

In Lambda → Configuration → Environment variables:
- `MONGODB_URI` — get from Secrets Manager (or Atlas connection string for testing)
- `NODE_ENV` — `production`
- `AWS_REGION` — auto-set by Lambda runtime

**Note:** Never put secrets directly in environment variables. Use Secrets Manager (covered in Module 07) with the SecretCache pattern.

## Step 4: Create API Gateway HTTP API

1. Go to **API Gateway** → **Create API** → **HTTP API**
2. **API name:** `mern-serverless-api`
3. **Integrations:** Add → Lambda → select your function
4. **Routes:** Configure via auto-create or manually
5. **Stages:** `$default` (auto-deploy)

## Step 5: Configure Routes

In your HTTP API:
- `GET /users` → Lambda function
- `POST /users` → Lambda function
- `GET /users/{id}` → Lambda function
- `DELETE /users/{id}` → Lambda function

Or use a catch-all route: `ANY /{proxy+}` → Lambda (single Lambda handles all routes internally using path matching).

## Step 6: Test Your API

```bash
# Get your API endpoint from API Gateway console
API_URL="https://abc123.execute-api.us-east-1.amazonaws.com"

# Test
curl $API_URL/users
curl -X POST $API_URL/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Test User", "email": "test@example.com"}'
```

## Step 7: Connect MongoDB Atlas

Lambda runs in AWS; MongoDB Atlas is external. Two approaches:

**Option A: VPC Peering (production)**
- Atlas cluster → Network Access → VPC Peering → Your VPC
- Lambda deployed in your VPC (configure VPC in Lambda settings)
- MongoDB connection uses private IP

**Option B: Atlas IP Allowlist (simpler)**
- Add Lambda NAT Gateway EIPs to Atlas IP Allowlist
- Lambda gets consistent outbound IP via NAT
- Simpler, works for both VPC and non-VPC Lambda

```javascript
// Store connection outside handler for connection reuse across invocations
let cachedClient = null;

async function connectToMongo(uri) {
  if (cachedClient && cachedClient.topology?.isConnected()) {
    return cachedClient;
  }
  const { MongoClient } = await import('mongodb');
  cachedClient = new MongoClient(uri, {
    maxPoolSize: 10,        // Lambda: keep pool small
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
  await cachedClient.connect();
  return cachedClient;
}
```

## Step 8: Deploy with Terraform

See `terraform/main.tf` for the complete infrastructure definition. Deploy with:

```bash
cd terraform
terraform init
terraform apply
```

## Verify Everything Works

```bash
# Check Lambda logs
aws logs tail /aws/lambda/mern-api-users --follow

# Check API Gateway logs
aws logs tail /aws/apigateway/mern-serverless-api --follow
```
