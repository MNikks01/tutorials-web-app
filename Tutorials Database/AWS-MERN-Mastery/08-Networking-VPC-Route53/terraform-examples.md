# Module 08 — Networking (VPC & Route 53): Terraform Examples

## 1. Three-Tier VPC

```hcl
# terraform/vpc.tf
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr   # e.g., "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${var.app_name}-vpc" }
}

# Public subnets — ALB, NAT Gateways
resource "aws_subnet" "public" {
  count             = length(var.availability_zones)
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index)
  availability_zone = var.availability_zones[count.index]

  # EC2 instances in public subnets do NOT get public IPs by default
  map_public_ip_on_launch = false

  tags = {
    Name = "${var.app_name}-public-${var.availability_zones[count.index]}"
    Tier = "public"
  }
}

# Private subnets — ECS tasks, EC2 app servers
resource "aws_subnet" "private" {
  count             = length(var.availability_zones)
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 10)
  availability_zone = var.availability_zones[count.index]

  tags = {
    Name = "${var.app_name}-private-${var.availability_zones[count.index]}"
    Tier = "private"
  }
}

# DB subnets — RDS, ElastiCache (no route to internet)
resource "aws_subnet" "db" {
  count             = length(var.availability_zones)
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 20)
  availability_zone = var.availability_zones[count.index]

  tags = {
    Name = "${var.app_name}-db-${var.availability_zones[count.index]}"
    Tier = "database"
  }
}
```

---

## 2. Internet Gateway & NAT Gateways (HA)

```hcl
# terraform/gateways.tf
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.app_name}-igw" }
}

# One NAT Gateway per AZ for HA
resource "aws_eip" "nat" {
  count  = length(var.availability_zones)
  domain = "vpc"
  tags   = { Name = "${var.app_name}-nat-eip-${count.index}" }
}

resource "aws_nat_gateway" "main" {
  count         = length(var.availability_zones)
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id

  tags = { Name = "${var.app_name}-nat-${var.availability_zones[count.index]}" }

  depends_on = [aws_internet_gateway.main]
}
```

---

## 3. Route Tables

```hcl
# terraform/route_tables.tf

# Public route table — 0.0.0.0/0 → IGW
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = { Name = "${var.app_name}-public-rt" }
}

resource "aws_route_table_association" "public" {
  count          = length(var.availability_zones)
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# Private route tables — one per AZ, each routes to its own NAT GW
resource "aws_route_table" "private" {
  count  = length(var.availability_zones)
  vpc_id = aws_vpc.main.id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main[count.index].id
  }

  tags = { Name = "${var.app_name}-private-rt-${var.availability_zones[count.index]}" }
}

resource "aws_route_table_association" "private" {
  count          = length(var.availability_zones)
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# DB subnets — no internet route (use private route table without default route)
resource "aws_route_table" "db" {
  vpc_id = aws_vpc.main.id
  # No default route — DB tier cannot reach internet
  tags   = { Name = "${var.app_name}-db-rt" }
}

resource "aws_route_table_association" "db" {
  count          = length(var.availability_zones)
  subnet_id      = aws_subnet.db[count.index].id
  route_table_id = aws_route_table.db.id
}
```

---

## 4. Security Groups (Three-Tier)

```hcl
# terraform/security_groups.tf

# ALB security group — internet-facing
resource "aws_security_group" "alb" {
  name        = "${var.app_name}-alb-sg"
  description = "Application Load Balancer"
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
}

# App security group — only from ALB
resource "aws_security_group" "app" {
  name        = "${var.app_name}-app-sg"
  description = "Application tier (ECS/EC2)"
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
}

# DB security group — only from app tier
resource "aws_security_group" "db" {
  name        = "${var.app_name}-db-sg"
  description = "Database tier (RDS)"
  vpc_id      = aws_vpc.main.id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app.id]
  }
}
```

---

## 5. VPC Endpoints (avoid NAT costs)

```hcl
# terraform/vpc_endpoints.tf

# S3 Gateway endpoint — free, avoids NAT for S3 traffic
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"

  route_table_ids = concat(
    [aws_route_table.public.id],
    aws_route_table.private[*].id,
    [aws_route_table.db.id]
  )

  tags = { Name = "${var.app_name}-s3-endpoint" }
}

# Secrets Manager Interface endpoint — avoids NAT for secret fetches
resource "aws_vpc_endpoint" "secretsmanager" {
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.${var.aws_region}.secretsmanager"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.app.id]
  private_dns_enabled = true

  tags = { Name = "${var.app_name}-secretsmanager-endpoint" }
}
```

---

## 6. Route 53 Records

```hcl
# terraform/route53.tf
data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

# A record for ALB — use Alias, NOT CNAME (Alias is free + works at apex)
resource "aws_route53_record" "api" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "api.${var.domain_name}"
  type    = "A"

  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true   # Route 53 health check before routing
  }
}

# Health check for failover routing
resource "aws_route53_health_check" "app" {
  fqdn              = "api.${var.domain_name}"
  port              = 443
  type              = "HTTPS"
  resource_path     = "/api/health"
  failure_threshold = 3
  request_interval  = 30

  tags = { Name = "${var.app_name}-health-check" }
}
```

---

## 7. VPC Flow Logs

```hcl
# terraform/flow_logs.tf
resource "aws_flow_log" "vpc" {
  log_destination      = aws_s3_bucket.flow_logs.arn
  log_destination_type = "s3"
  traffic_type         = "ALL"
  vpc_id               = aws_vpc.main.id

  tags = { Name = "${var.app_name}-flow-logs" }
}

resource "aws_s3_bucket" "flow_logs" {
  bucket = "${var.app_name}-vpc-flow-logs-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_lifecycle_configuration" "flow_logs" {
  bucket = aws_s3_bucket.flow_logs.id

  rule {
    id     = "expire-logs"
    status = "Enabled"
    filter {}
    expiration { days = 90 }
  }
}
```

---

## 8. Outputs

```hcl
output "vpc_id"              { value = aws_vpc.main.id }
output "public_subnet_ids"   { value = aws_subnet.public[*].id }
output "private_subnet_ids"  { value = aws_subnet.private[*].id }
output "db_subnet_ids"       { value = aws_subnet.db[*].id }
output "alb_sg_id"           { value = aws_security_group.alb.id }
output "app_sg_id"           { value = aws_security_group.app.id }
output "db_sg_id"            { value = aws_security_group.db.id }
output "nat_gateway_ips"     { value = aws_eip.nat[*].public_ip }
```
