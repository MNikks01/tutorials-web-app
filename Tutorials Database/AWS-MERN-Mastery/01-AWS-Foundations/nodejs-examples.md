# Module 01: AWS Foundations — Node.js Examples

All examples use AWS SDK v3 (modular imports). Credentials auto-detected from IAM Role — never hardcode keys.

## Setup

```bash
npm install @aws-sdk/client-iam @aws-sdk/client-sts @aws-sdk/client-s3 @aws-sdk/credential-providers
```

## 1. Credential Chain — How the SDK Finds Credentials

```javascript
// credentials.js
// The SDK checks in this order automatically:
// 1. Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
// 2. ~/.aws/credentials file (named profiles)
// 3. ECS task role (if running in ECS)
// 4. EC2 instance profile (if running on EC2)
// 5. Lambda execution role (if running in Lambda)

const { S3Client } = require('@aws-sdk/client-s3');

// On EC2/ECS/Lambda — no credentials needed, IAM Role is used automatically
const s3 = new S3Client({ region: 'us-east-1' });

// For local dev with named profile
const { fromIni } = require('@aws-sdk/credential-providers');
const s3Local = new S3Client({
  region: 'us-east-1',
  credentials: fromIni({ profile: 'myapp-dev' }),
});

// Verify which identity the SDK is using (useful for debugging)
const { STSClient, GetCallerIdentityCommand } = require('@aws-sdk/client-sts');
async function whoAmI() {
  const sts = new STSClient({ region: 'us-east-1' });
  const identity = await sts.send(new GetCallerIdentityCommand({}));
  console.log({
    account: identity.Account,
    userId: identity.UserId,
    arn: identity.Arn,
  });
}
whoAmI();
```

## 2. IAM — List and Inspect Resources

```javascript
// iam-inspector.js
const {
  IAMClient,
  ListUsersCommand,
  ListRolesCommand,
  ListPoliciesCommand,
  GetUserCommand,
  SimulatePrincipalPolicyCommand,
  GetAccountSummaryCommand,
} = require('@aws-sdk/client-iam');

const iam = new IAMClient({ region: 'us-east-1' });

// List all IAM users
async function listUsers() {
  const paginator = [];
  let marker;

  do {
    const response = await iam.send(new ListUsersCommand({
      MaxItems: 100,
      Marker: marker,
    }));
    paginator.push(...response.Users);
    marker = response.IsTruncated ? response.Marker : null;
  } while (marker);

  return paginator.map(u => ({
    username: u.UserName,
    arn: u.Arn,
    created: u.CreateDate,
    passwordLastUsed: u.PasswordLastUsed,
  }));
}

// List roles matching a prefix
async function listRolesByPrefix(prefix) {
  const response = await iam.send(new ListRolesCommand({}));
  return response.Roles.filter(r => r.RoleName.startsWith(prefix));
}

// Simulate policy — test if a principal can perform an action
async function simulatePolicy(principalArn, actions, resources) {
  const response = await iam.send(new SimulatePrincipalPolicyCommand({
    PolicySourceArn: principalArn,
    ActionNames: actions,
    ResourceArns: resources,
  }));

  return response.EvaluationResults.map(r => ({
    action: r.EvalActionName,
    resource: r.EvalResourceName,
    decision: r.EvalDecision,  // 'allowed' | 'implicitDeny' | 'explicitDeny'
  }));
}

// Account security summary
async function getAccountSummary() {
  const response = await iam.send(new GetAccountSummaryCommand({}));
  return {
    usersWithMFA: response.SummaryMap.AccountMFAEnabled,
    totalUsers: response.SummaryMap.Users,
    totalRoles: response.SummaryMap.Roles,
    totalPolicies: response.SummaryMap.Policies,
    accessKeysPerUserQuota: response.SummaryMap.AccessKeysPerUserQuota,
  };
}

// Usage
(async () => {
  const users = await listUsers();
  console.log('IAM Users:', users.length);

  const result = await simulatePolicy(
    'arn:aws:iam::123456789012:role/my-app-role',
    ['s3:PutObject', 's3:DeleteObject'],
    ['arn:aws:s3:::my-bucket/*']
  );
  console.log('Policy simulation:', result);
})();
```

## 3. STS — Assume a Role Programmatically

```javascript
// assume-role.js — useful for cross-account access or temporary credentials
const { STSClient, AssumeRoleCommand } = require('@aws-sdk/client-sts');
const { S3Client, ListBucketsCommand } = require('@aws-sdk/client-s3');

const sts = new STSClient({ region: 'us-east-1' });

async function assumeRoleAndListBuckets(roleArn) {
  // Assume the role
  const response = await sts.send(new AssumeRoleCommand({
    RoleArn: roleArn,
    RoleSessionName: `myapp-session-${Date.now()}`,
    DurationSeconds: 3600, // 1 hour
    // Optional: further restrict permissions
    Policy: JSON.stringify({
      Version: '2012-10-17',
      Statement: [{
        Effect: 'Allow',
        Action: 's3:ListBuckets',
        Resource: '*',
      }],
    }),
  }));

  const { AccessKeyId, SecretAccessKey, SessionToken } = response.Credentials;

  // Use the assumed role credentials
  const s3WithRole = new S3Client({
    region: 'us-east-1',
    credentials: { accessKeyId: AccessKeyId, secretAccessKey: SecretAccessKey, sessionToken: SessionToken },
  });

  const buckets = await s3WithRole.send(new ListBucketsCommand({}));
  return buckets.Buckets;
}
```

## 4. AWS SDK Error Handling

```javascript
// error-handling.js
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({ region: 'us-east-1' });

async function safeGetObject(bucket, key) {
  try {
    const response = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return response;
  } catch (error) {
    // SDK v3 errors have a .name property
    switch (error.name) {
      case 'NoSuchKey':
        console.log('Object does not exist');
        return null;

      case 'NoSuchBucket':
        console.log('Bucket does not exist');
        return null;

      case 'AccessDenied':
        console.error('IAM permissions denied — check the role policy');
        throw error;

      case 'CredentialsProviderError':
        console.error('No AWS credentials found — is the IAM role attached?');
        throw error;

      case 'NetworkingError':
      case 'TimeoutError':
        console.error('Network error — check VPC/security groups');
        throw error;

      default:
        // Check HTTP status code
        if (error.$metadata?.httpStatusCode === 429) {
          console.error('Rate limited — implement exponential backoff');
        }
        throw error;
    }
  }
}
```

## 5. Tagging Resources Programmatically

```javascript
// tagging.js
const { ResourceGroupsTaggingAPIClient, TagResourcesCommand, GetResourcesCommand } = require('@aws-sdk/client-resource-groups-tagging-api');

const tagging = new ResourceGroupsTaggingAPIClient({ region: 'us-east-1' });

// Find all untagged resources (cost management audit)
async function findUntaggedResources(requiredTag = 'Project') {
  const response = await tagging.send(new GetResourcesCommand({
    TagFilters: [], // empty = get all
    ResourcesPerPage: 100,
  }));

  const untagged = response.ResourceTagMappingList.filter(resource => {
    const tags = Object.fromEntries(resource.Tags.map(t => [t.Key, t.Value]));
    return !tags[requiredTag];
  });

  return untagged.map(r => r.ResourceARN);
}

// Apply tags to multiple resources at once
async function tagResources(arns, tags) {
  const tagMap = Object.fromEntries(Object.entries(tags));
  await tagging.send(new TagResourcesCommand({
    ResourceARNList: arns,
    Tags: tagMap,
  }));
  console.log(`Tagged ${arns.length} resources`);
}

// Usage
(async () => {
  const untagged = await findUntaggedResources('Project');
  console.log('Untagged resources:', untagged.length);

  if (untagged.length > 0) {
    await tagResources(untagged.slice(0, 20), {
      Project: 'taskflow',
      Environment: 'production',
      ManagedBy: 'terraform',
    });
  }
})();
```

## 6. Express Middleware — Region and Account Context

```javascript
// middleware/awsContext.js
// Attach AWS account info to every request for logging/debugging
const { STSClient, GetCallerIdentityCommand } = require('@aws-sdk/client-sts');

let cachedIdentity = null;

async function getAWSIdentity() {
  if (cachedIdentity) return cachedIdentity;
  const sts = new STSClient({ region: process.env.AWS_REGION || 'us-east-1' });
  cachedIdentity = await sts.send(new GetCallerIdentityCommand({}));
  return cachedIdentity;
}

// Call once at startup to verify role is attached
async function verifyAWSCredentials() {
  try {
    const identity = await getAWSIdentity();
    console.log('AWS credentials verified:', {
      account: identity.Account,
      role: identity.Arn.split('/').pop(),
    });
  } catch (error) {
    console.error('FATAL: No AWS credentials available. Is the IAM role attached?');
    if (process.env.NODE_ENV === 'production') process.exit(1);
  }
}

module.exports = { getAWSIdentity, verifyAWSCredentials };

// In server.js startup:
// const { verifyAWSCredentials } = require('./middleware/awsContext');
// await verifyAWSCredentials();
```

## 7. Cost Estimation Helper

```javascript
// utils/costEstimator.js
// Rough cost calculation helpers for common services

const COSTS = {
  ec2: {
    't3.micro': 0.0104,   // per hour
    't3.small': 0.0208,
    't3.medium': 0.0416,
    't3.large': 0.0832,
  },
  s3: {
    storagePerGB: 0.023,       // Standard storage per GB/month
    getRequest: 0.0000004,     // per GET request
    putRequest: 0.000005,      // per PUT request
    dataTransferOut: 0.09,     // per GB out to internet
  },
  dataTransfer: {
    outToInternet: 0.09,       // per GB (first 10TB)
    betweenAZs: 0.01,          // per GB each way
  },
};

function estimateMonthlyCost({ ec2Type, ec2Count = 1, s3GBStored, s3GetReqPerMonth, s3PutReqPerMonth }) {
  const ec2Cost = ec2Count * (COSTS.ec2[ec2Type] || 0) * 24 * 30;
  const s3Storage = (s3GBStored || 0) * COSTS.s3.storagePerGB;
  const s3Gets = ((s3GetReqPerMonth || 0) / 1000) * COSTS.s3.getRequest * 1000;
  const s3Puts = ((s3PutReqPerMonth || 0) / 1000) * COSTS.s3.putRequest * 1000;

  const total = ec2Cost + s3Storage + s3Gets + s3Puts;
  return {
    ec2: ec2Cost.toFixed(2),
    s3: (s3Storage + s3Gets + s3Puts).toFixed(2),
    total: total.toFixed(2),
  };
}

console.log(estimateMonthlyCost({
  ec2Type: 't3.small',
  ec2Count: 1,
  s3GBStored: 10,
  s3GetReqPerMonth: 100000,
  s3PutReqPerMonth: 5000,
}));
// { ec2: '14.98', s3: '0.27', total: '15.25' }
```
