# Module 09: Serverless Lambda & API Gateway — Solutions

## Exercise 2 Solution: MongoDB Connection Reuse

```javascript
// index.mjs
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { MongoClient } from 'mongodb';

const smClient = new SecretsManagerClient({ region: process.env.AWS_REGION });
let secretCache = null;
let secretCacheExpiry = 0;
let mongoClient = null;

async function getMongoUri() {
  if (secretCache && Date.now() < secretCacheExpiry) return secretCache;
  const res = await smClient.send(new GetSecretValueCommand({ SecretId: 'mern/lambda/mongodb' }));
  secretCache = JSON.parse(res.SecretString).uri;
  secretCacheExpiry = Date.now() + 3600_000;
  return secretCache;
}

async function getDb() {
  if (mongoClient?.topology?.isConnected()) {
    console.log('reusing existing connection');
    return mongoClient.db('mernapp');
  }
  console.log('new connection established');
  const uri = await getMongoUri();
  mongoClient = new MongoClient(uri, { maxPoolSize: 5 });
  await mongoClient.connect();
  return mongoClient.db('mernapp');
}

export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  const db = await getDb();
  const count = await db.collection('users').countDocuments();
  return {
    statusCode: 200,
    body: JSON.stringify({ count, timestamp: new Date().toISOString() }),
  };
};
```

## Exercise 3 Solution: Cognito JWT Authorizer (CLI)

```bash
# Create JWT authorizer
aws apigatewayv2 create-authorizer \
  --api-id $API_ID \
  --name cognito-jwt \
  --authorizer-type JWT \
  --identity-source '$request.header.Authorization' \
  --jwt-configuration \
    Audience=["your-client-id"],\
    Issuer="https://cognito-idp.us-east-1.amazonaws.com/us-east-1_XXXXXXXXX"

# Get authorizer ID
AUTH_ID=$(aws apigatewayv2 get-authorizers --api-id $API_ID \
  --query 'Items[?Name==`cognito-jwt`].AuthorizerId' --output text)

# Attach to route
aws apigatewayv2 update-route \
  --api-id $API_ID \
  --route-id $ROUTE_ID \
  --authorization-type JWT \
  --authorizer-id $AUTH_ID
```

## Exercise 5 Solution: Warmup Detection

```javascript
export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;

  // Detect EventBridge warmup
  if (event.source === 'aws.events' || event['detail-type'] === 'Scheduled Event') {
    console.log('Warmup ping — returning early');
    return { statusCode: 200, body: 'warm' };
  }

  // Real request handling below...
};
```

EventBridge rule (Terraform):
```hcl
resource "aws_cloudwatch_event_rule" "warmup" {
  name                = "lambda-warmup"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "warmup" {
  rule      = aws_cloudwatch_event_rule.warmup.name
  target_id = "LambdaWarmup"
  arn       = aws_lambda_function.api.arn
}

resource "aws_lambda_permission" "warmup" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.warmup.arn
}
```

## Exercise 6 Solution: Package Sizes

Without layer:
```
function.zip: ~45MB (includes node_modules)
```

With layer (dependencies in layer, removed from function):
```
function.zip: ~50KB (source code only)
layer.zip:    ~45MB (uploaded once, shared across versions)
```

Benefits: faster deploys, better Lambda console experience (code visible in editor when < 3MB unzipped).

## Troubleshooting Common Issues

**"Task timed out after 3.00 seconds"**
- Default timeout is 3s. For DB connections, set timeout to 30s.
- `aws lambda update-function-configuration --function-name mern-api --timeout 30`

**"Cannot find module 'mongodb'"**
- Layer not attached, or layer structure wrong. Must be `nodejs/node_modules/mongodb/` inside zip.
- Check: `aws lambda get-function-configuration --function-name mern-api | jq .Layers`

**MongoDB connection refused from Lambda in VPC**
- Lambda's security group needs outbound rule to MongoDB port (27017)
- MongoDB Atlas: Lambda NAT Gateway EIP must be in Atlas IP allowlist

**API Gateway returns 403 on OPTIONS (CORS preflight)**
- HTTP API CORS config must include OPTIONS in allowed methods
- Or handle OPTIONS in Lambda and return 204 with CORS headers
