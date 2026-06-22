/**
 * Module 05: Databases — RDS PostgreSQL + DynamoDB Terraform
 */

# ============================================================
# RDS PostgreSQL
# ============================================================

resource "aws_db_subnet_group" "main" {
  name       = "${var.project_name}-db-subnet-group"
  subnet_ids = var.private_subnet_ids   # From Module 08 VPC

  tags = { Name = "${var.project_name}-db-subnet-group" }
}

resource "aws_security_group" "rds" {
  name   = "${var.project_name}-rds-sg"
  vpc_id = var.vpc_id

  ingress {
    description     = "PostgreSQL from EC2"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.ec2_security_group_id]  # Only from EC2 SG
  }

  tags = { Name = "${var.project_name}-rds-sg" }
}

resource "aws_db_instance" "postgres" {
  identifier = "${var.project_name}-postgres"

  # Engine
  engine         = "postgres"
  engine_version = "16.1"
  instance_class = var.db_instance_class  # db.t3.micro for dev, db.t3.small for prod

  # Storage
  allocated_storage     = 20
  max_allocated_storage = 100    # Auto-scale storage up to 100 GB
  storage_type          = "gp3"
  storage_encrypted     = true

  # Credentials (store in Secrets Manager — see Module 07)
  db_name  = var.db_name
  username = var.db_username
  password = var.db_password  # In practice, use manage_master_user_password = true

  # Network
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false  # NEVER make RDS public

  # High availability
  multi_az = var.environment == "production" ? true : false

  # Backups
  backup_retention_period   = var.environment == "production" ? 7 : 1
  backup_window             = "03:00-04:00"   # 3 AM UTC
  maintenance_window        = "Mon:04:00-Mon:05:00"
  delete_automated_backups  = false

  # Protection
  deletion_protection = var.environment == "production" ? true : false
  skip_final_snapshot = var.environment == "production" ? false : true
  final_snapshot_identifier = var.environment == "production" ? "${var.project_name}-final-snapshot" : null

  # Performance Insights (free for t3 instances)
  performance_insights_enabled = true
  performance_insights_retention_period = 7

  # Monitoring
  monitoring_interval = 60
  monitoring_role_arn = aws_iam_role.rds_monitoring.arn

  # Logs
  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]

  tags = { Name = "${var.project_name}-postgres" }
}

# Enhanced monitoring role
resource "aws_iam_role" "rds_monitoring" {
  name = "${var.project_name}-rds-monitoring"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "monitoring.rds.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "rds_monitoring" {
  role       = aws_iam_role.rds_monitoring.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}

# Read Replica (production only)
resource "aws_db_instance" "postgres_replica" {
  count = var.environment == "production" ? 1 : 0

  identifier          = "${var.project_name}-postgres-replica"
  replicate_source_db = aws_db_instance.postgres.identifier
  instance_class      = var.db_instance_class
  storage_encrypted   = true
  skip_final_snapshot = true

  tags = { Name = "${var.project_name}-postgres-replica" }
}

# ============================================================
# DynamoDB Tables
# ============================================================

# Users table with GSI on email
resource "aws_dynamodb_table" "users" {
  name           = "${var.project_name}-users"
  billing_mode   = "PAY_PER_REQUEST"  # On-demand — auto-scales
  hash_key       = "userId"

  attribute {
    name = "userId"
    type = "S"
  }

  attribute {
    name = "email"
    type = "S"
  }

  # GSI for finding users by email
  global_secondary_index {
    name            = "emailIndex"
    hash_key        = "email"
    projection_type = "ALL"
  }

  point_in_time_recovery { enabled = true }  # Restore to any point in last 35 days
  server_side_encryption { enabled = true }

  tags = { Name = "${var.project_name}-users" }
}

# Orders table with composite key
resource "aws_dynamodb_table" "orders" {
  name           = "${var.project_name}-orders"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "userId"
  range_key      = "orderId"

  attribute {
    name = "userId"
    type = "S"
  }

  attribute {
    name = "orderId"
    type = "S"
  }

  attribute {
    name = "status"
    type = "S"
  }

  attribute {
    name = "createdAt"
    type = "S"
  }

  # GSI for finding orders by status
  global_secondary_index {
    name            = "statusIndex"
    hash_key        = "status"
    range_key       = "createdAt"
    projection_type = "ALL"
  }

  # TTL — auto-delete old orders
  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  point_in_time_recovery { enabled = true }
  server_side_encryption { enabled = true }

  tags = { Name = "${var.project_name}-orders" }
}

# Sessions table (with TTL — sessions auto-expire)
resource "aws_dynamodb_table" "sessions" {
  name         = "${var.project_name}-sessions"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "sessionId"

  attribute {
    name = "sessionId"
    type = "S"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  tags = { Name = "${var.project_name}-sessions" }
}

# ============================================================
# Outputs
# ============================================================

output "rds_endpoint" {
  description = "RDS PostgreSQL endpoint (private)"
  value       = aws_db_instance.postgres.endpoint
  sensitive   = true
}

output "rds_database_name" {
  value = aws_db_instance.postgres.db_name
}

output "dynamodb_users_table" {
  value = aws_dynamodb_table.users.name
}

output "dynamodb_orders_table" {
  value = aws_dynamodb_table.orders.name
}

# ============================================================
# Variables
# ============================================================

variable "project_name"         { default = "mern-app" }
variable "environment"          { default = "production" }
variable "vpc_id"               { default = "" }
variable "private_subnet_ids"   { type = list(string); default = [] }
variable "ec2_security_group_id" { default = "" }
variable "db_instance_class"    { default = "db.t3.micro" }
variable "db_name"              { default = "mernapp" }
variable "db_username"          { default = "mernuser" }
variable "db_password"          { sensitive = true; default = "" }
