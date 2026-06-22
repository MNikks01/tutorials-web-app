# Module 11: DevOps & CI/CD — Exercises

## Exercise 1: Set Up GitHub Actions with OIDC

1. Create the GitHub OIDC provider in your AWS account using the CLI
2. Create the `github-actions-deploy` IAM role with the trust policy
3. Add `AWS_ACCOUNT_ID` as a GitHub repository secret (not access keys)
4. Create a simple workflow that:
   - Runs on push to main
   - Configures AWS credentials via OIDC
   - Runs `aws sts get-caller-identity` to verify the role assumption
5. Confirm the workflow succeeds without any `AWS_ACCESS_KEY_ID` secret

---

## Exercise 2: Add Test Stage

Add a test job to your workflow:
1. Run `npm ci` and `npm test`
2. Configure the build job to depend on the test job (`needs: test`)
3. Verify: break a test intentionally → push → confirm the deploy job is skipped

---

## Exercise 3: Build and Push to ECR

Extend your workflow to:
1. Build a Docker image tagged with the git SHA
2. Push to ECR (use `aws-actions/amazon-ecr-login@v2`)
3. Verify the image appears in the ECR console with the correct SHA tag
4. Add an ECR lifecycle policy to keep only the last 10 images

---

## Exercise 4: Deploy to ECS

Complete the pipeline:
1. After pushing to ECR, update the ECS task definition to use the new image
2. Deploy via `aws-actions/amazon-ecs-deploy-task-definition@v1`
3. Set `wait-for-service-stability: true`
4. Verify: push a change to `GET /api/health` (add `version` field) and confirm it's live after the pipeline runs

---

## Exercise 5: Frontend Pipeline

Create a separate workflow for the React frontend:
1. Install, test, and build
2. Sync the `dist/` folder to an S3 bucket
3. Use correct `Cache-Control` headers:
   - `dist/assets/*` → `public, max-age=31536000, immutable`
   - `dist/index.html` → `no-cache`
4. Invalidate CloudFront
5. Verify the change is live

---

## Exercise 6: Write the Rollback Script

Implement `scripts/rollback.sh` from `nodejs-examples.md`:
1. It should accept an optional revision number
2. If no revision given, roll back to the previous task definition
3. Show the current and target revisions before rolling back
4. Require confirmation before proceeding
5. Wait for stability after the rollback

Test it by intentionally deploying a broken image, then rolling back.

---

## Exercise 7: Environment-Specific Workflows

Configure your workflow to deploy to different environments:
- Push to `develop` branch → deploy to `mern-staging` ECS service
- Push to `main` branch → deploy to `mern-production` ECS service
- Use GitHub environments with required reviewers for production deploys
