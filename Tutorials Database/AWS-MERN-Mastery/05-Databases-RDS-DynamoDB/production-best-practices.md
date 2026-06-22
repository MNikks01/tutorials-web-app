# Module 05: Databases — Production Best Practices

## RDS Security Hardening

```hcl
resource "aws_db_instance" "main" {
  # Security
  publicly_accessible     = false
  storage_encrypted       = true
  kms_key_id             = aws_kms_key.rds.arn
  deletion_protection     = true
  skip_final_snapshot     = false
  final_snapshot_identifier = "${var.project}-final-snapshot"

  # High availability
  multi_az               = true  # Automatic failover
  backup_retention_period = 7
  backup_window          = "03:00-04:00"  # Low-traffic period
  maintenance_window     = "Mon:04:00-Mon:05:00"

  # Performance
  performance_insights_enabled          = true
  performance_insights_retention_period = 7
  monitoring_interval    = 60  # Enhanced monitoring
  monitoring_role_arn    = aws_iam_role.rds_monitoring.arn

  # Parameter group for production tuning
  parameter_group_name = aws_db_parameter_group.postgres15.name
}

resource "aws_db_parameter_group" "postgres15" {
  family = "postgres15"
  name   = "${var.project}-postgres15"

  parameter {
    name  = "log_min_duration_statement"
    value = "500"  # Log queries slower than 500ms
  }
  parameter {
    name  = "log_connections"
    value = "1"
  }
  parameter {
    name  = "shared_preload_libraries"
    value = "pg_stat_statements"  # Query statistics
  }
}
```

## Connection Pool with Health Check

```javascript
// services/rdsService.js — production-grade pool
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true },
  max: parseInt(process.env.DB_POOL_MAX || '5'),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 3000,
});

// Verify connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('Failed to connect to database:', err.message);
    process.exit(1);
  }
  client.query('SELECT 1', (err) => {
    release();
    if (err) {
      console.error('Database health check failed:', err.message);
      process.exit(1);
    }
    console.log('Database connected');
  });
});

// Health check endpoint
async function isHealthy() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

module.exports = { pool, query: (text, params) => pool.query(text, params), isHealthy };
```

## DynamoDB Table Configuration

```hcl
resource "aws_dynamodb_table" "sessions" {
  name         = "${var.project}-sessions"
  billing_mode = "PAY_PER_REQUEST"  # On-demand — no capacity planning
  hash_key     = "sessionId"

  attribute {
    name = "sessionId"
    type = "S"
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }

  point_in_time_recovery {
    enabled = true  # 35-day PITR backup window
  }

  server_side_encryption {
    enabled = true  # AES-256 at rest
  }

  # DynamoDB Streams for event processing (optional)
  stream_enabled   = false
  stream_view_type = "NEW_AND_OLD_IMAGES"

  tags = {
    Environment = var.environment
    Project     = var.project
  }
}
```

## RDS Monitoring and Alarms

```hcl
resource "aws_cloudwatch_metric_alarm" "db_cpu" {
  alarm_name          = "${var.project}-rds-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 80
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "db_connections" {
  alarm_name          = "${var.project}-rds-connections-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 30  # 90% of db.t3.micro max
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "db_storage" {
  alarm_name          = "${var.project}-rds-storage-low"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 5368709120  # 5GB
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
  alarm_actions       = [aws_sns_topic.alerts.arn]
}
```

## Production Checklist

**RDS:**
- [ ] Not publicly accessible
- [ ] In private subnet only
- [ ] Security group: only allow port 5432 from app SG
- [ ] Credentials in Secrets Manager (not .env)
- [ ] Storage encryption enabled (KMS)
- [ ] Multi-AZ enabled (production)
- [ ] Deletion protection enabled
- [ ] Automated backups: 7+ day retention
- [ ] Performance Insights enabled
- [ ] Slow query logging enabled (log_min_duration_statement = 500)
- [ ] CloudWatch alarms: CPU, connections, free storage
- [ ] RDS Proxy if using Lambda or multiple EC2s
- [ ] Pool max accounts for all worker processes

**DynamoDB:**
- [ ] On-demand billing for dev/variable traffic
- [ ] TTL enabled on expiring data (sessions, OTPs)
- [ ] PITR enabled (point-in-time recovery)
- [ ] Server-side encryption enabled
- [ ] GSI designed for all required access patterns
- [ ] No table scans in production code (Query only)
- [ ] Conditional writes for critical updates
- [ ] Batch operations for multiple items (BatchGet/BatchWrite)
- [ ] CloudWatch alarms: throttled requests, system errors
