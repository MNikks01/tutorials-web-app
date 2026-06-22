# Module 08 Project: Production-Ready VPC for a MERN Application

## Goal

Build a complete, production-grade network foundation for a MERN stack application:
- 3-tier VPC (public / private / database)
- HA NAT Gateways (one per AZ)
- Security groups for ALB, app, and database tiers
- Route 53 hosted zone with health-checked A records
- VPC Endpoints for S3 and Secrets Manager
- VPC Flow Logs to S3

## Terraform: Complete Network Stack

```hcl
# terraform/variables.tf
variable "project"     { default = "mern-app" }
variable "environment" { default = "production" }
variable "region"      { default = "us-east-1" }
variable "domain_name" { description = "Your registered domain, e.g. myapp.com" }
variable "alb_dns"     { description = "ALB DNS name (output from ALB module)" }
variable "alb_zone_id" { description = "ALB hosted zone ID" }

# terraform/vpc.tf
data "aws_availability_zones" "available" { state = "available" }

locals {
  azs = slice(data.aws_availability_zones.available.names, 0, 2)
}

resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags = {
    Name        = "${var.project}-${var.environment}-vpc"
    Environment = var.environment
  }
}

# --- Subnets ---
resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.${count.index + 1}.0/24"
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = true
  tags = {
    Name = "${var.project}-public-${count.index + 1}"
    Tier = "public"
  }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 10}.0/24"
  availability_zone = local.azs[count.index]
  tags = {
    Name = "${var.project}-private-${count.index + 1}"
    Tier = "private"
  }
}

resource "aws_subnet" "database" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 20}.0/24"
  availability_zone = local.azs[count.index]
  tags = {
    Name = "${var.project}-database-${count.index + 1}"
    Tier = "database"
  }
}

# --- Internet Gateway ---
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project}-igw" }
}

# --- NAT Gateways (one per AZ for HA) ---
resource "aws_eip" "nat" {
  count  = 2
  domain = "vpc"
  tags   = { Name = "${var.project}-nat-eip-${count.index + 1}" }
}

resource "aws_nat_gateway" "main" {
  count         = 2
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id
  depends_on    = [aws_internet_gateway.main]
  tags          = { Name = "${var.project}-nat-${count.index + 1}" }
}

# --- Route Tables ---
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
  tags = { Name = "${var.project}-public-rt" }
}

resource "aws_route_table" "private" {
  count  = 2
  vpc_id = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main[count.index].id
  }
  tags = { Name = "${var.project}-private-rt-${count.index + 1}" }
}

resource "aws_route_table" "database" {
  vpc_id = aws_vpc.main.id
  # No internet route — database tier is completely isolated
  tags = { Name = "${var.project}-database-rt" }
}

# --- Route Table Associations ---
resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

resource "aws_route_table_association" "database" {
  count          = 2
  subnet_id      = aws_subnet.database[count.index].id
  route_table_id = aws_route_table.database.id
}

# terraform/security-groups.tf
resource "aws_security_group" "alb" {
  name        = "${var.project}-alb-sg"
  description = "ALB: allow 80 and 443 from internet"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
  tags = { Name = "${var.project}-alb-sg" }
}

resource "aws_security_group" "app" {
  name        = "${var.project}-app-sg"
  description = "App tier: allow 5000 from ALB only"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port       = 5000
    to_port         = 5000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
  tags = { Name = "${var.project}-app-sg" }
}

resource "aws_security_group" "rds" {
  name        = "${var.project}-rds-sg"
  description = "RDS: allow 5432 from app tier only"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app.id]
  }
  tags = { Name = "${var.project}-rds-sg" }
}

# terraform/endpoints.tf
# S3 Gateway Endpoint (free)
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.private[*].id
  tags              = { Name = "${var.project}-s3-endpoint" }
}

# Secrets Manager Interface Endpoint
resource "aws_security_group" "endpoints" {
  name        = "${var.project}-endpoints-sg"
  description = "VPC Endpoints: allow HTTPS from within VPC"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = [aws_vpc.main.cidr_block]
  }
}

resource "aws_vpc_endpoint" "secrets_manager" {
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.${var.region}.secretsmanager"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.endpoints.id]
  private_dns_enabled = true
  tags                = { Name = "${var.project}-sm-endpoint" }
}

# terraform/flow-logs.tf
resource "aws_s3_bucket" "flow_logs" {
  bucket        = "${var.project}-vpc-flow-logs-${var.environment}"
  force_destroy = false
}

resource "aws_s3_bucket_lifecycle_configuration" "flow_logs" {
  bucket = aws_s3_bucket.flow_logs.id
  rule {
    id     = "expire-30-days"
    status = "Enabled"
    expiration { days = 30 }
  }
}

resource "aws_flow_log" "vpc" {
  vpc_id               = aws_vpc.main.id
  traffic_type         = "REJECT"
  log_destination_type = "s3"
  log_destination      = "${aws_s3_bucket.flow_logs.arn}/"
  tags                 = { Name = "${var.project}-flow-logs" }
}

# terraform/route53.tf
resource "aws_route53_zone" "main" {
  name = var.domain_name
}

resource "aws_route53_health_check" "api" {
  fqdn              = "api.${var.domain_name}"
  port              = 443
  type              = "HTTPS"
  resource_path     = "/api/health"
  failure_threshold = 3
  request_interval  = 30

  tags = { Name = "${var.project}-api-health-check" }
}

resource "aws_route53_record" "api" {
  zone_id = aws_route53_zone.main.zone_id
  name    = "api.${var.domain_name}"
  type    = "A"

  alias {
    name                   = var.alb_dns
    zone_id                = var.alb_zone_id
    evaluate_target_health = true
  }
}

# outputs.tf
output "vpc_id"              { value = aws_vpc.main.id }
output "public_subnet_ids"   { value = aws_subnet.public[*].id }
output "private_subnet_ids"  { value = aws_subnet.private[*].id }
output "database_subnet_ids" { value = aws_subnet.database[*].id }
output "alb_sg_id"           { value = aws_security_group.alb.id }
output "app_sg_id"           { value = aws_security_group.app.id }
output "rds_sg_id"           { value = aws_security_group.rds.id }
output "route53_zone_id"     { value = aws_route53_zone.main.zone_id }
output "name_servers"        { value = aws_route53_zone.main.name_servers }
```

## Express Health Endpoint

```javascript
// src/routes/health.js
import mongoose from 'mongoose';
import os from 'os';

export const healthRouter = express.Router();

healthRouter.get('/', async (req, res) => {
  const mongoState = mongoose.connection.readyState;
  // 0: disconnected, 1: connected, 2: connecting, 3: disconnecting
  const mongoOk = mongoState === 1;

  const status = {
    status: mongoOk ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    services: {
      mongodb: mongoOk ? 'ok' : 'error',
    },
    system: {
      hostname: os.hostname(),
      platform: os.platform(),
      region: process.env.AWS_REGION || 'unknown',
    },
  };

  res.status(mongoOk ? 200 : 503).json(status);
});
```

## Deployment Steps

1. `terraform init && terraform plan -var="domain_name=yourdomain.com" -var="alb_dns=..." -var="alb_zone_id=..."`
2. `terraform apply`
3. Update domain registrar NS records to Route 53 name servers (`terraform output name_servers`)
4. Wait for DNS propagation (check with `dig NS yourdomain.com`)
5. Verify health check passes in Route 53 console

## Verification Checklist

- [ ] EC2 in private subnet can reach `s3.amazonaws.com` (via Gateway Endpoint)
- [ ] EC2 in private subnet can reach `secretsmanager.us-east-1.amazonaws.com` (via Interface Endpoint)
- [ ] RDS not reachable from internet (test: `nc -zv RDS_ENDPOINT 5432` from your laptop — should fail)
- [ ] `/api/health` returns 200
- [ ] Route 53 health check shows "Healthy"
- [ ] Flow logs appearing in S3 bucket
