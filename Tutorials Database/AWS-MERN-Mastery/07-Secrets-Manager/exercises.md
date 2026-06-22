# Module 07: Secrets Manager — Exercises

## Exercise 1: Create and Retrieve Secrets

1. Create three secrets: `mern-app/dev/mongodb`, `mern-app/dev/jwt`, `mern-app/dev/stripe`
2. Use structured JSON values for each
3. Retrieve each secret via CLI and parse a specific field
4. Tag all secrets with `Project=mern-app` and `Environment=dev`
5. List all secrets with that tag

---

## Exercise 2: Implement SecretCache in Node.js

1. Create `services/secretsService.js` with in-memory caching (1 hour TTL)
2. Add a `loadSecrets()` function that loads all required secrets at startup
3. Modify `server.js` to call `loadSecrets()` before starting (fail-fast)
4. Test: add a `console.log` that prints "Cache HIT" or "Cache MISS" on each call
5. Verify: multiple requests to your API only trigger one Secrets Manager call

---

## Exercise 3: Compare Costs

Calculate the monthly API call cost for Secrets Manager without caching:

```
Given:
  100 requests/second to your Express API
  Each request calls secretsmanager:GetSecretValue (no cache)

Calculate:
  API calls per day
  API calls per month
  Cost at $0.05/10,000 API calls
  Savings with 1-hour cache (720 refreshes vs N calls)
```

---

## Exercise 4: Terraform Secret Management

1. Write a `terraform/main.tf` that creates:
   - KMS key for encryption
   - `mern-app/dev/jwt` secret (placeholder value)
   - `mern-app/dev/mongodb` secret (placeholder value)
   - IAM policy allowing `GetSecretValue` on both secrets
2. Apply it
3. Manually update the MongoDB secret with the real URI
4. Verify Terraform doesn't overwrite it on next apply (use `lifecycle { ignore_changes }`)

---

## Exercise 5: SSM Parameter Store for Feature Flags

1. Create SSM parameters:
   - `/mern-app/dev/features/dark-mode` = `true` (String)
   - `/mern-app/dev/features/max-upload-mb` = `50` (String)
2. Write an Express endpoint `GET /api/config/public` that reads these from SSM
3. Call it from React and render UI based on the flags
4. Update a flag in SSM without redeploying the app and verify the API returns the new value

---

## Exercise 6: Audit Who Accessed Secrets

Using CloudTrail, find all `GetSecretValue` calls for your secrets:

```bash
# Look up events in CloudTrail (last 1 hour)
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=GetSecretValue \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ) \
  --query 'Events[*].{Time:EventTime,Who:Username,Secret:Resources[0].ResourceName}' \
  --output table
```

Verify: can you see your own API calls? Can you identify which IAM identity made them?
