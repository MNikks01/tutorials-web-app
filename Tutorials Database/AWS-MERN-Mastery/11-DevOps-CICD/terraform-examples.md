# Module 11 — DevOps & CI/CD: Terraform Examples

## 1. GitHub Actions OIDC Provider + IAM Role

```hcl
# terraform/github_oidc.tf

# Register GitHub as an OIDC identity provider (once per account)
resource "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"

  client_id_list = ["sts.amazonaws.com"]

  # GitHub's OIDC thumbprint (verify at https://token.actions.githubusercontent.com)
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"]
}

# IAM role assumed by GitHub Actions — scoped to specific repo + branch
resource "aws_iam_role" "github_actions" {
  name = "${var.app_name}-github-actions"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Action    = "sts:AssumeRoleWithWebIdentity"
        Principal = {
          Federated = aws_iam_openid_connect_provider.github.arn
        }
        Condition = {
          StringLike = {
            # Scope to your specific repo — prevents other GitHub repos from assuming this role
            "token.actions.githubusercontent.com:sub" = "repo:${var.github_org}/${var.github_repo}:*"
          }
          StringEquals = {
            "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          }
        }
      }
    ]
  })
}

# Policy: ECR push + ECS deploy + S3 sync
data "aws_iam_policy_document" "github_actions" {
  # ECR — authenticate and push images
  statement {
    actions = [
      "ecr:GetAuthorizationToken",
      "ecr:BatchGetImage",
      "ecr:BatchCheckLayerAvailability",
      "ecr:CompleteLayerUpload",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = ["*"]
  }

  # ECS — update service / register task definition
  statement {
    actions = [
      "ecs:DescribeTaskDefinition",
      "ecs:RegisterTaskDefinition",
      "ecs:UpdateService",
      "ecs:DescribeServices",
      "ecs:DescribeClusters",
    ]
    resources = ["*"]
  }

  # IAM — pass role to ECS tasks
  statement {
    actions   = ["iam:PassRole"]
    resources = [
      aws_iam_role.task_execution.arn,
      aws_iam_role.task.arn,
    ]
  }

  # S3 — deploy frontend (sync + invalidation)
  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:ListBucket"]
    resources = [var.frontend_bucket_arn, "${var.frontend_bucket_arn}/*"]
  }

  # CloudFront invalidation after frontend deploy
  statement {
    actions   = ["cloudfront:CreateInvalidation"]
    resources = ["arn:aws:cloudfront::${data.aws_caller_identity.current.account_id}:distribution/${var.cloudfront_id}"]
  }

  # Lambda deployment (if used)
  statement {
    actions = [
      "lambda:UpdateFunctionCode",
      "lambda:UpdateFunctionConfiguration",
      "lambda:PublishVersion",
      "lambda:UpdateAlias",
    ]
    resources = ["arn:aws:lambda:${var.aws_region}:*:function:${var.app_name}*"]
  }
}

resource "aws_iam_role_policy" "github_actions" {
  name   = "${var.app_name}-github-actions-policy"
  role   = aws_iam_role.github_actions.id
  policy = data.aws_iam_policy_document.github_actions.json
}
```

---

## 2. CodePipeline (alternative to GitHub Actions)

```hcl
# terraform/codepipeline.tf

resource "aws_s3_bucket" "pipeline_artifacts" {
  bucket = "${var.app_name}-pipeline-artifacts-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_server_side_encryption_configuration" "pipeline" {
  bucket = aws_s3_bucket.pipeline_artifacts.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_iam_role" "codepipeline" {
  name = "${var.app_name}-codepipeline-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "codepipeline.amazonaws.com" }
    }]
  })
}

resource "aws_codepipeline" "main" {
  name     = "${var.app_name}-pipeline"
  role_arn = aws_iam_role.codepipeline.arn

  artifact_store {
    location = aws_s3_bucket.pipeline_artifacts.bucket
    type     = "S3"
  }

  stage {
    name = "Source"

    action {
      name             = "GitHub"
      category         = "Source"
      owner            = "ThirdParty"
      provider         = "GitHub"
      version          = "1"
      output_artifacts = ["source"]

      configuration = {
        Owner      = var.github_org
        Repo       = var.github_repo
        Branch     = "main"
        OAuthToken = var.github_token   # Store in Secrets Manager
      }
    }
  }

  stage {
    name = "Build"

    action {
      name             = "Build"
      category         = "Build"
      owner            = "AWS"
      provider         = "CodeBuild"
      version          = "1"
      input_artifacts  = ["source"]
      output_artifacts = ["build"]

      configuration = {
        ProjectName = aws_codebuild_project.main.name
      }
    }
  }

  stage {
    name = "Deploy"

    action {
      name            = "ECS-Deploy"
      category        = "Deploy"
      owner           = "AWS"
      provider        = "ECS"
      version         = "1"
      input_artifacts = ["build"]

      configuration = {
        ClusterName = var.ecs_cluster_name
        ServiceName = var.ecs_service_name
        FileName    = "imagedefinitions.json"
      }
    }
  }
}
```

---

## 3. CodeBuild Project

```hcl
# terraform/codebuild.tf
resource "aws_cloudwatch_log_group" "codebuild" {
  name              = "/aws/codebuild/${var.app_name}"
  retention_in_days = 30
}

resource "aws_codebuild_project" "main" {
  name          = "${var.app_name}-build"
  description   = "Build and push Docker image for ${var.app_name}"
  service_role  = aws_iam_role.codebuild.arn
  build_timeout = 20

  source {
    type      = "CODEPIPELINE"
    buildspec = "buildspec.yml"
  }

  artifacts {
    type = "CODEPIPELINE"
  }

  environment {
    type            = "LINUX_CONTAINER"
    compute_type    = "BUILD_GENERAL1_SMALL"
    image           = "aws/codebuild/standard:7.0"
    privileged_mode = true   # Required for Docker-in-Docker

    environment_variable {
      name  = "ECR_REPO_URI"
      value = aws_ecr_repository.app.repository_url
    }

    environment_variable {
      name  = "AWS_REGION"
      value = var.aws_region
    }
  }

  logs_config {
    cloudwatch_logs {
      group_name  = aws_cloudwatch_log_group.codebuild.name
      stream_name = "build-logs"
    }
  }
}
```

---

## 4. SSM — Store CI/CD Variables

```hcl
# terraform/cicd_ssm.tf

# Non-sensitive pipeline config
resource "aws_ssm_parameter" "ecr_repo" {
  name  = "/${var.environment}/${var.app_name}/cicd/ecr-repo-url"
  type  = "String"
  value = aws_ecr_repository.app.repository_url
}

resource "aws_ssm_parameter" "ecs_cluster" {
  name  = "/${var.environment}/${var.app_name}/cicd/ecs-cluster"
  type  = "String"
  value = var.ecs_cluster_name
}

resource "aws_ssm_parameter" "ecs_service" {
  name  = "/${var.environment}/${var.app_name}/cicd/ecs-service"
  type  = "String"
  value = var.ecs_service_name
}

resource "aws_ssm_parameter" "cloudfront_id" {
  name  = "/${var.environment}/${var.app_name}/cicd/cloudfront-distribution-id"
  type  = "String"
  value = var.cloudfront_id
}
```

---

## 5. Outputs

```hcl
output "github_actions_role_arn"  { value = aws_iam_role.github_actions.arn }
output "oidc_provider_arn"        { value = aws_iam_openid_connect_provider.github.arn }
output "codepipeline_name"        { value = aws_codepipeline.main.name }
output "codebuild_project_name"   { value = aws_codebuild_project.main.name }
output "pipeline_bucket"          { value = aws_s3_bucket.pipeline_artifacts.bucket }
```
