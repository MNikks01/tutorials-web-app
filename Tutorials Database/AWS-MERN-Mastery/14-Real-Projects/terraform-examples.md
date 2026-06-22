# Module 14 — Real Projects: Terraform Examples

## Shared Infrastructure Module (All Projects)

```hcl
# terraform/shared/main.tf
# Common resources reused across all 5 projects

resource "aws_ecs_cluster" "projects" {
  name = "mern-projects"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_ecs_cluster_capacity_providers" "projects" {
  cluster_name       = aws_ecs_cluster.projects.name
  capacity_providers = ["FARGATE", "FARGATE_SPOT"]

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
    base              = 1
  }

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 4
  }
}

# ECR repos for all projects
locals {
  projects = ["blog-platform", "ecommerce-api", "realtime-chat", "file-sharing", "multi-tenant-saas"]
}

resource "aws_ecr_repository" "projects" {
  for_each             = toset(local.projects)
  name                 = "mern-projects/${each.key}"
  image_tag_mutability = "IMMUTABLE"

  image_scanning_configuration { scan_on_push = true }
}

resource "aws_ecr_lifecycle_policy" "projects" {
  for_each   = aws_ecr_repository.projects
  repository = each.value.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep last 10 images"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 10 }
      action       = { type = "expire" }
    }]
  })
}
```

---

## Project 01: Blog Platform Terraform

```hcl
# terraform/01-blog-platform/main.tf

# S3 bucket for images
resource "aws_s3_bucket" "blog_images" {
  bucket = "mern-blog-images-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_cors_configuration" "blog_images" {
  bucket = aws_s3_bucket.blog_images.id
  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "HEAD"]
    allowed_origins = ["https://${var.domain_name}"]
    max_age_seconds = 3000
  }
}

# CloudFront for image delivery
resource "aws_cloudfront_origin_access_control" "blog" {
  name                              = "blog-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "blog" {
  enabled = true

  origin {
    domain_name              = aws_s3_bucket.blog_images.bucket_regional_domain_name
    origin_id                = "S3"
    origin_access_control_id = aws_cloudfront_origin_access_control.blog.id
  }

  default_cache_behavior {
    target_origin_id       = "S3"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    min_ttl     = 86400
    default_ttl = 86400
    max_ttl     = 31536000
    forwarded_values { query_string = false; cookies { forward = "none" } }
  }

  restrictions { geo_restriction { restriction_type = "none" } }
  viewer_certificate { cloudfront_default_certificate = true }
}

# MongoDB secret
resource "aws_secretsmanager_secret" "blog_mongodb" {
  name                    = "production/blog-platform/mongodb"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "blog_mongodb" {
  secret_id     = aws_secretsmanager_secret.blog_mongodb.id
  secret_string = jsonencode({ uri = "REPLACE_ME" })
  lifecycle { ignore_changes = [secret_string] }
}

# ECS task definition
resource "aws_ecs_task_definition" "blog" {
  family                   = "blog-platform"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = var.execution_role_arn
  task_role_arn            = aws_iam_role.blog_task.arn

  container_definitions = jsonencode([{
    name      = "blog-platform"
    image     = "${aws_ecr_repository.projects["blog-platform"].repository_url}:${var.blog_image_tag}"
    essential = true
    portMappings = [{ containerPort = 5000 }]
    environment = [
      { name = "NODE_ENV",       value = "production" },
      { name = "CDN_URL",        value = "https://${aws_cloudfront_distribution.blog.domain_name}" },
      { name = "S3_BUCKET",      value = aws_s3_bucket.blog_images.bucket },
      { name = "AWS_REGION",     value = var.aws_region },
    ]
    secrets = [{ name = "SECRET_NAME", valueFrom = aws_secretsmanager_secret.blog_mongodb.arn }]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = "/ecs/mern-projects/blog-platform"
        "awslogs-region"        = var.aws_region
        "awslogs-stream-prefix" = "ecs"
      }
    }
    healthCheck = {
      command     = ["CMD-SHELL", "curl -f http://localhost:5000/api/health || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 60
    }
  }])
}
```

---

## Project 02: E-Commerce Terraform

```hcl
# terraform/02-ecommerce-api/main.tf

# DynamoDB cart table
resource "aws_dynamodb_table" "cart" {
  name         = "mern-ecommerce-cart"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute { name = "PK"; type = "S" }
  attribute { name = "SK"; type = "S" }

  ttl { attribute_name = "TTL"; enabled = true }

  point_in_time_recovery { enabled = true }
  server_side_encryption  { enabled = true }
}

# RDS PostgreSQL for products/orders
resource "aws_db_instance" "ecommerce" {
  identifier        = "mern-ecommerce"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = "db.t3.micro"
  allocated_storage = 20
  storage_encrypted = true

  username = "dbadmin"
  password = random_password.ecommerce_db.result
  db_name  = "ecommerce"

  db_subnet_group_name   = var.db_subnet_group
  vpc_security_group_ids = [var.db_sg_id]
  publicly_accessible    = false
  multi_az               = var.environment == "production"
  deletion_protection    = var.environment == "production"
  skip_final_snapshot    = var.environment != "production"
}
```

---

## Project 03: Real-Time Chat Terraform

```hcl
# terraform/03-realtime-chat/main.tf

# ElastiCache Redis for Socket.io adapter
resource "aws_elasticache_subnet_group" "chat" {
  name       = "mern-chat-redis"
  subnet_ids = var.private_subnet_ids
}

resource "aws_elasticache_replication_group" "chat" {
  replication_group_id       = "mern-chat-redis"
  description                = "Redis for Socket.io pub/sub"
  node_type                  = "cache.t3.micro"
  num_cache_clusters         = 2   # 1 primary + 1 replica
  engine_version             = "7.0"
  subnet_group_name          = aws_elasticache_subnet_group.chat.name
  security_group_ids         = [var.redis_sg_id]
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  automatic_failover_enabled = true

  tags = { Name = "mern-chat-redis" }
}

# DynamoDB for message history
resource "aws_dynamodb_table" "messages" {
  name         = "mern-chat-messages"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute { name = "PK"; type = "S" }
  attribute { name = "SK"; type = "S" }

  ttl { attribute_name = "TTL"; enabled = true }
}
```

---

## Project 04: File Sharing Terraform

```hcl
# terraform/04-file-sharing/main.tf

# S3 with lifecycle policy
resource "aws_s3_bucket" "files" {
  bucket = "mern-file-sharing-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_lifecycle_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  rule {
    id     = "expire-files"
    status = "Enabled"
    filter {}
    expiration { days = 30 }
    noncurrent_version_expiration { noncurrent_days = 7 }
  }
}

# DynamoDB with shareToken GSI
resource "aws_dynamodb_table" "shared_files" {
  name         = "mern-shared-files"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute { name = "PK";         type = "S" }
  attribute { name = "SK";         type = "S" }
  attribute { name = "shareToken"; type = "S" }

  global_secondary_index {
    name            = "shareToken-index"
    hash_key        = "shareToken"
    projection_type = "ALL"
  }

  ttl { attribute_name = "TTL"; enabled = true }
}
```

---

## Outputs (All Projects)

```hcl
output "project_ecr_urls" {
  value = { for k, v in aws_ecr_repository.projects : k => v.repository_url }
}

output "cluster_name" { value = aws_ecs_cluster.projects.name }
```
