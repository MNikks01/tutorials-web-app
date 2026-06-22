# Module 05 — Databases (RDS & DynamoDB): Terraform Examples

## 1. RDS PostgreSQL (Multi-AZ, Encrypted, No Public Access)

```hcl
# terraform/rds.tf

# DB Subnet Group — private subnets only
resource "aws_db_subnet_group" "main" {
  name       = "${var.app_name}-db-subnet-group"
  subnet_ids = var.private_subnet_ids   # Never put RDS in public subnet

  tags = { Name = "${var.app_name}-db-subnet-group" }
}

# Security Group — only EC2/ECS can reach DB port
resource "aws_security_group" "rds" {
  name        = "${var.app_name}-rds-sg"
  description = "RDS PostgreSQL security group"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.app_security_group_id]   # Only app tier; not the internet
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.app_name}-rds-sg" }
}

# RDS Parameter Group — enforce SSL
resource "aws_db_parameter_group" "postgres" {
  name   = "${var.app_name}-postgres15"
  family = "postgres15"

  parameter {
    name  = "rds.force_ssl"
    value = "1"
  }

  parameter {
    name  = "log_min_duration_statement"
    value = "1000"   # Log queries taking > 1s
  }
}

resource "aws_db_instance" "main" {
  identifier        = "${var.app_name}-db"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = var.db_instance_class   # db.t3.micro for dev, db.t3.medium+ for prod
  allocated_storage = 20
  storage_type      = "gp3"

  # Credentials — never hardcoded; generated and stored in Secrets Manager
  username = "dbadmin"
  password = random_password.db.result   # See below

  db_name = var.db_name

  # Network
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false   # NEVER true in production

  # High availability
  multi_az = var.environment == "production" ? true : false

  # Encryption
  storage_encrypted = true
  kms_key_id        = var.kms_key_arn   # Use customer-managed key for production

  # Backups
  backup_retention_period = 7
  backup_window           = "03:00-04:00"
  maintenance_window      = "sun:04:00-sun:05:00"

  # Protection
  deletion_protection       = var.environment == "production" ? true : false
  skip_final_snapshot       = var.environment != "production"
  final_snapshot_identifier = var.environment == "production" ? "${var.app_name}-final-snapshot" : null

  # Performance
  performance_insights_enabled = true
  monitoring_interval          = 60
  monitoring_role_arn          = aws_iam_role.rds_monitoring.arn

  parameter_group_name = aws_db_parameter_group.postgres.name

  tags = { Name = "${var.app_name}-db" }
}

# Random password for DB (stored in Secrets Manager)
resource "random_password" "db" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}
```

---

## 2. Store DB Credentials in Secrets Manager

```hcl
# terraform/db_secret.tf
resource "aws_secretsmanager_secret" "db_creds" {
  name                    = "${var.app_name}/db-credentials"
  description             = "RDS credentials for ${var.app_name}"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "db_creds" {
  secret_id = aws_secretsmanager_secret.db_creds.id

  secret_string = jsonencode({
    host     = aws_db_instance.main.address
    port     = aws_db_instance.main.port
    database = var.db_name
    username = aws_db_instance.main.username
    password = random_password.db.result
  })

  lifecycle {
    ignore_changes = [secret_string]   # Prevent overwrite if rotated manually
  }
}

# Secrets Manager rotation (auto-rotate password every 30 days)
resource "aws_secretsmanager_secret_rotation" "db_creds" {
  secret_id           = aws_secretsmanager_secret.db_creds.id
  rotation_lambda_arn = var.rotation_lambda_arn

  rotation_rules {
    automatically_after_days = 30
  }
}
```

---

## 3. RDS Proxy (connection pooling for Lambda/ECS)

```hcl
# terraform/rds_proxy.tf
resource "aws_db_proxy" "main" {
  name                   = "${var.app_name}-proxy"
  debug_logging          = false
  engine_family          = "POSTGRESQL"
  idle_client_timeout    = 1800
  require_tls            = true
  role_arn               = aws_iam_role.rds_proxy.arn
  vpc_subnet_ids         = var.private_subnet_ids
  vpc_security_group_ids = [aws_security_group.rds.id]

  auth {
    auth_scheme = "SECRETS"
    iam_auth    = "REQUIRED"   # IAM auth instead of password
    secret_arn  = aws_secretsmanager_secret.db_creds.arn
  }

  tags = { Name = "${var.app_name}-rds-proxy" }
}

resource "aws_db_proxy_default_target_group" "main" {
  db_proxy_name = aws_db_proxy.main.name

  connection_pool_config {
    connection_borrow_timeout    = 120
    max_connections_percent      = 100
    max_idle_connections_percent = 50
  }
}

resource "aws_db_proxy_target" "main" {
  db_instance_identifier = aws_db_instance.main.id
  db_proxy_name          = aws_db_proxy.main.name
  target_group_name      = aws_db_proxy_default_target_group.main.name
}
```

---

## 4. DynamoDB Table (single-table design)

```hcl
# terraform/dynamodb.tf
resource "aws_dynamodb_table" "main" {
  name         = "${var.app_name}-table"
  billing_mode = "PAY_PER_REQUEST"   # On-demand; no capacity planning needed
  hash_key     = "PK"
  range_key    = "SK"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  # GSI 1 — reverse lookup (SK → PK)
  attribute {
    name = "GSI1PK"
    type = "S"
  }

  attribute {
    name = "GSI1SK"
    type = "S"
  }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "ALL"
  }

  # TTL for session / cache records
  ttl {
    attribute_name = "TTL"
    enabled        = true
  }

  # Point-in-time recovery
  point_in_time_recovery {
    enabled = true
  }

  # Encryption with AWS-managed key
  server_side_encryption {
    enabled = true
  }

  tags = { Name = "${var.app_name}-table" }
}
```

---

## 5. DynamoDB IAM Policy for App

```hcl
# terraform/dynamodb_iam.tf
data "aws_iam_policy_document" "dynamodb" {
  statement {
    actions = [
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:DeleteItem",
      "dynamodb:Query",
      "dynamodb:BatchGetItem",
      "dynamodb:BatchWriteItem",
      "dynamodb:TransactWriteItems",
    ]
    resources = [
      aws_dynamodb_table.main.arn,
      "${aws_dynamodb_table.main.arn}/index/*",
    ]
  }
}

resource "aws_iam_role_policy" "dynamodb" {
  name   = "${var.app_name}-dynamodb-policy"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.dynamodb.json
}
```

---

## 6. CloudWatch Alarms for RDS

```hcl
# terraform/rds_alarms.tf
resource "aws_cloudwatch_metric_alarm" "rds_cpu" {
  alarm_name          = "${var.app_name}-rds-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 80
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.main.id
  }
}

resource "aws_cloudwatch_metric_alarm" "rds_connections" {
  alarm_name          = "${var.app_name}-rds-connections-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 80   # Alert at 80% of max_connections
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.main.id
  }
}

resource "aws_cloudwatch_metric_alarm" "rds_free_storage" {
  alarm_name          = "${var.app_name}-rds-low-storage"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 5368709120   # 5 GB in bytes
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.main.id
  }
}
```

---

## 7. Outputs

```hcl
output "rds_endpoint"          { value = aws_db_instance.main.address }
output "rds_proxy_endpoint"    { value = aws_db_proxy.main.endpoint }
output "db_secret_arn"         { value = aws_secretsmanager_secret.db_creds.arn }
output "dynamodb_table_name"   { value = aws_dynamodb_table.main.name }
output "dynamodb_table_arn"    { value = aws_dynamodb_table.main.arn }
```
