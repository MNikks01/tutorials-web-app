# Project 07 — AWS ECS Deployment

## Overview

Deploy the `api` service (and optionally `client`) from your MERN stack to AWS ECS Fargate, behind an Application Load Balancer, with images coming from your Project 06 pipeline.

**Primary Modules:** 19 (Docker in AWS) — builds on 10 and 18

> **Cost warning**: ECS Fargate, ALB, and NAT gateways all incur cost. Use the AWS Free Tier where possible, tear everything down with the cleanup commands when not actively working, and set a billing alert before starting.

## Requirements

- AWS account with Free Tier
- Images pushed to ECR (extend Project 06's pipeline to push to ECR using OIDC, per Module 18's AWS section)
- A VPC with public + private subnets (the default VPC is acceptable for this project)

## Acceptance Criteria

- [ ] `api` image pushed to a private ECR repository
- [ ] ECS cluster, task definition, and service created (via AWS CLI or, for stretch, Terraform/CDK)
- [ ] Task definition correctly separates `executionRoleArn` (ECR pull + CloudWatch logs) from `taskRoleArn` (least-privilege app permissions — even if minimal for this project)
- [ ] `MONGO_URI` and any secrets passed via the `secrets` field referencing AWS Secrets Manager — not plaintext `environment`
- [ ] ALB + target group in front of the ECS service, health check pointing at `/health`
- [ ] Service running with `desired-count: 2`
- [ ] CloudWatch Logs group receiving application logs via the `awslogs` driver
- [ ] A rolling deployment performed at least once (deploy a v2 image, verify zero-downtime via continuous curl during the update)
- [ ] Architecture diagram (Mermaid) in your README showing VPC, subnets, ALB, ECS service, and where the database lives (your choice: containerized Mongo in ECS with EFS, or document why you'd use DocumentDB/Atlas in real production and not actually provision it for this project)
- [ ] Full teardown commands documented and executed (verify $0 ongoing cost after cleanup)

## Suggested Architecture

```mermaid
graph TB
    Internet((Internet)) --> ALB[Application Load Balancer<br/>public subnets]
    ALB --> TG[Target Group]
    TG --> Task1["ECS Task 1 (api)<br/>private subnet"]
    TG --> Task2["ECS Task 2 (api)<br/>private subnet"]
    Task1 --> SM[Secrets Manager<br/>MONGO_URI]
    Task1 --> CW[CloudWatch Logs]
    Task1 -.-> DB[(MongoDB<br/>Atlas / DocumentDB - documented, not provisioned)]
```

## Implementation Guide

1. Push your `api` image to ECR (reuse Module 19 Lab 01's commands, or extend your Project 06 pipeline with `aws-actions/amazon-ecr-login` + OIDC)
2. Store your Mongo connection string in Secrets Manager: `aws secretsmanager create-secret --name project07/mongo-uri --secret-string "..."`
3. Create the ECS cluster, execution role, task role, and CloudWatch log group (Module 19 Lab 01)
4. Write a task definition referencing the ECR image and the Secrets Manager ARN for `MONGO_URI`
5. Create the ALB, target group (health check `/health`), and listener (Module 19 Lab 02)
6. Create the ECS service with `desired-count: 2` and the load balancer attached
7. Wait for `services-stable`, then `curl` the ALB DNS name repeatedly to confirm both tasks respond
8. Build a v2 image (any visible change, e.g., a version string in a response), push, register a new task definition revision, `update-service --force-new-deployment`, and curl continuously during the rollout to prove zero downtime
9. Tear everything down (service, ALB, target group, listener, cluster, ECR repo, log group, secret) and confirm in the AWS Console that nothing billable remains

## Stretch Goals

- Provision the entire stack with Terraform or AWS CDK instead of raw CLI commands — this is a significant resume differentiator
- Add ECS Service Auto Scaling based on ALB request count per target
- Connect Project 06's pipeline to actually perform the `update-service --force-new-deployment` step automatically on merge to `main`
