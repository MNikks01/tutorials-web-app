# Module 09: Serverless Lambda & API Gateway — Exercises

## Exercise 1: Hello World Lambda

Create a Lambda function that:
- Returns `{"message": "Hello from Lambda!", "timestamp": "<ISO string>", "region": "<AWS_REGION>"}`
- Uses Node.js 20.x runtime
- Is invokable via the console Test button

Verify: Invoke it with a test event and confirm the response in the Execution result panel.

---

## Exercise 2: Connect Lambda to MongoDB Atlas

Extend your function from Exercise 1:
1. Store your MongoDB URI in Secrets Manager (name: `mern/lambda/mongodb`)
2. Implement the SecretCache pattern (1-hour TTL, not per-request)
3. Store MongoDB client outside the handler (reuse across invocations)
4. Return a count of documents from any collection

Test: Invoke twice and observe that the second invocation logs "reusing existing connection" (not "new connection").

---

## Exercise 3: Create an HTTP API with API Gateway

1. Create an API Gateway HTTP API
2. Create a Lambda integration (payload format 2.0)
3. Add routes: `GET /users` and `POST /users`
4. Add Cognito JWT Authorizer using your User Pool from Module 06
5. Test with `curl -H "Authorization: Bearer <token>" https://your-api.execute-api.us-east-1.amazonaws.com/users`

Verify: Unauthenticated request returns 401. Authenticated request returns your users list.

---

## Exercise 4: Implement a CRUD Handler

Build a complete users CRUD Lambda with the router pattern from `nodejs-examples.md`:
- `GET /users` — paginated list (page, limit query params)
- `POST /users` — create with name + email validation
- `GET /users/:id` — get by MongoDB ObjectId
- `PUT /users/:id` — update
- `DELETE /users/:id` — delete

Each route should return appropriate HTTP status codes (200, 201, 204, 400, 404).

---

## Exercise 5: Implement Cold Start Warmup

1. Create an EventBridge rule that triggers your Lambda every 5 minutes
2. Detect warmup invocations in the handler and return early
3. Check CloudWatch Logs — find "Init Duration" entries (cold starts) vs warm invocations
4. Observe that after warmup is enabled, Init Duration entries become rare

---

## Exercise 6: Create a Lambda Layer

1. Create a `layers/nodejs/` directory with a `package.json`
2. Install `mongodb` and `@aws-sdk/client-secrets-manager` into it
3. Zip and publish as a Lambda Layer
4. Attach the layer to your function
5. Remove `node_modules` from your function zip
6. Verify the function still works (dependencies come from the layer)

Compare deployment package sizes before and after.

---

## Exercise 7: Deploy Everything with Terraform

Using the `terraform/main.tf` as reference, deploy your entire serverless API with Terraform:
- Lambda function (from S3 bucket)
- IAM role with least-privilege policy
- API Gateway HTTP API
- CloudWatch log group
- EventBridge warmup rule

Run `terraform destroy` when done to avoid charges.
