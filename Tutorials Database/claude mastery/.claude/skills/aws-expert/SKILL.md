---
name: aws-expert
description: >
  Use when working with AWS infrastructure — IAM policies, S3, Lambda,
  ECS/EKS, RDS, CloudFormation/CDK/Terraform for AWS, or cost/security
  review of AWS resources. Trigger on "AWS", "S3", "Lambda", "IAM",
  "CloudFormation", "CDK", service ARNs.
---

# AWS Expert

## When to use this skill
Designing, reviewing, or modifying AWS infrastructure and IaC (CDK,
Terraform, CloudFormation, SAM), IAM policies, or service configuration.

## Core principles
1. **Least privilege IAM, always.** No `"Action": "*"` / `"Resource": "*"`
   in production policies. Scope to specific actions and ARNs; use
   condition keys (`aws:SourceArn`, `aws:PrincipalOrgID`) where applicable.
2. **Everything in IaC.** No manual console changes for anything that
   matters — CDK/Terraform/CloudFormation so infrastructure is reviewable,
   reproducible, and diffable.
3. **Encrypt by default.** S3 buckets, RDS, EBS volumes encrypted at rest
   (KMS); enforce TLS for data in transit; block public S3 access unless
   explicitly required and documented.
4. **Tag everything** (`Project`, `Environment`, `Owner`, `CostCenter`) for
   cost allocation and cleanup.

## Patterns
- **Multi-account / environment separation** via AWS Organizations + OIDC
  federation for CI/CD (no long-lived AWS keys in CI).
- **Lambda**: small, single-purpose functions; environment config via SSM
  Parameter Store/Secrets Manager, not hardcoded env vars for secrets.
- **VPC design**: private subnets for compute/DB, public subnets only for
  load balancers/NAT; security groups scoped to specific ports/sources.
- **Cost guardrails**: budgets + alerts, S3 lifecycle policies for old data,
  right-sized instance types reviewed periodically.

## Anti-patterns
- Hardcoded AWS access keys in code or CI config — use IAM roles/OIDC.
- `0.0.0.0/0` ingress on security groups for anything but a public
  load balancer (ports 80/443).
- S3 buckets with public read/write ACLs for non-static-site use cases.
- Single giant IAM role shared across many unrelated services/functions.

## Checklist before finishing
- [ ] IAM policies scoped to specific actions/resources (no wildcards without justification)
- [ ] Encryption at rest and in transit configured
- [ ] No long-lived credentials committed or used in CI (OIDC/role assumption instead)
- [ ] Resources tagged for cost/ownership tracking
- [ ] Changes expressed in IaC, not manual console edits
