# Project 9: Set Up Linux Monitoring

## Objective

Add monitoring and alerting to the EC2-deployed app: system metrics via a lightweight stack (Netdata for quick visibility, plus CloudWatch agent for AWS-native alerting), log aggregation, and basic alerting on key thresholds.

## Prerequisites

- Completed Project 7 or 8 (app running on EC2).
- Module 11 (Logs and Monitoring), Module 18 (CloudWatch mention).

## Step-by-Step Instructions

### 1. Quick visibility with Netdata (real-time dashboard)

```bash
# One-line install (review the script before running in production - here for learning)
curl -Ss https://my-netdata.io/kickstart.sh > /tmp/netdata-kickstart.sh
sh /tmp/netdata-kickstart.sh --non-interactive

# Netdata runs on port 19999 by default
sudo systemctl status netdata
```

```bash
# DO NOT expose 19999 publicly without authentication - bind to localhost
# and access via SSH tunnel instead
sudo nano /etc/netdata/netdata.conf
```

```ini
[web]
    bind to = 127.0.0.1
```

```bash
sudo systemctl restart netdata

# From your LOCAL machine, create an SSH tunnel (Module 12)
ssh -i ~/.ssh/mern-deploy-key -L 19999:localhost:19999 ubuntu@<EC2_PUBLIC_IP>
# Then open http://localhost:19999 in your browser
```

### 2. Install and configure the CloudWatch agent (Module 18)

```bash
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i -E ./amazon-cloudwatch-agent.deb

sudo nano /opt/aws/amazon-cloudwatch-agent/etc/config.json
```

```json
{
  "metrics": {
    "namespace": "MERN-App",
    "metrics_collected": {
      "mem": { "measurement": ["mem_used_percent"] },
      "disk": {
        "measurement": ["used_percent"],
        "resources": ["/", "/mnt/docker-data"]
      },
      "cpu": {
        "measurement": ["cpu_usage_idle", "cpu_usage_user"],
        "totalcpu": true
      }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/home/ubuntu/deploy.log",
            "log_group_name": "mern-app-deploy",
            "log_stream_name": "{instance_id}"
          }
        ]
      }
    }
  }
}
```

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json

# Verify it's running
sudo systemctl status amazon-cloudwatch-agent
```

> **Note:** This requires the EC2 instance to have an IAM role with `CloudWatchAgentServerPolicy` attached (Module 18 IAM roles).

### 3. Set up CloudWatch alarms

```bash
# Verify metrics are flowing (after a few minutes)
aws cloudwatch list-metrics --namespace MERN-App

# Create an alarm: alert if disk usage exceeds 80%
aws cloudwatch put-metric-alarm \
  --alarm-name "mern-app-disk-usage-high" \
  --namespace "MERN-App" \
  --metric-name "disk_used_percent" \
  --dimensions Name=path,Value=/ \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions <SNS_TOPIC_ARN>
```

### 4. Configure log rotation for application logs (Module 11/20)

```bash
sudo nano /etc/logrotate.d/mern-app
```

```
/home/ubuntu/deploy.log {
    weekly
    rotate 8
    compress
    missingok
    notifempty
}
```

```bash
# Test the config (dry run)
sudo logrotate -d /etc/logrotate.d/mern-app
```

### 5. Set up Docker container log limits (Module 16)

```bash
# Edit docker-compose.yml to add log rotation per service
nano ~/apps/mern-app/docker-compose.yml
```

```yaml
services:
  backend:
    # ... existing config ...
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

```bash
docker compose up -d
```

### 6. Create a simple uptime check script (extends Module 09/20)

```bash
mkdir -p ~/scripts
cat > ~/scripts/health-check.sh << 'EOF'
#!/bin/bash
URL="http://localhost/api/items"
LOG="/home/ubuntu/healthcheck.log"

if curl -sf "$URL" > /dev/null; then
  echo "[$(date)] OK" >> "$LOG"
else
  echo "[$(date)] FAILED - attempting restart" >> "$LOG"
  cd ~/apps/mern-app && docker compose restart backend
  echo "[$(date)] Restarted backend" >> "$LOG"
fi
EOF
chmod +x ~/scripts/health-check.sh

# Schedule every 5 minutes
(crontab -l 2>/dev/null; echo "*/5 * * * * /home/ubuntu/scripts/health-check.sh") | crontab -
```

## Verification

```bash
# Netdata accessible via SSH tunnel
curl -s http://localhost:19999/api/v1/info | head -5  # run on the server

# CloudWatch metrics visible
aws cloudwatch get-metric-statistics \
  --namespace MERN-App \
  --metric-name mem_used_percent \
  --dimensions Name=InstanceId,Value=<instance-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average

# Log rotation dry run shows no errors
sudo logrotate -d /etc/logrotate.d/mern-app

# Health check log accumulating entries
tail ~/healthcheck.log
```

## Troubleshooting

- **CloudWatch agent fails to start**: check `/opt/aws/amazon-cloudwatch-agent/logs/amazon-cloudwatch-agent.log` and verify the IAM role is attached (`aws sts get-caller-identity` from the instance should show the role, not "no credentials").
- **Netdata dashboard not loading via tunnel**: confirm `bind to = 127.0.0.1` in `netdata.conf` and that the SSH tunnel command's local/remote ports match.
- **Alarm never triggers**: verify the `--dimensions` exactly match what the CloudWatch agent is publishing (`aws cloudwatch list-metrics` to see actual dimension names).
- **Health check script restarts a healthy app**: ensure `curl -sf` targets the correct URL/port and that a SLOW (but not down) response isn't being misclassified — consider adding a `--max-time` to `curl`.

## What You Learned

- Real-time system monitoring with Netdata, secured via SSH tunnel (Module 11/12)
- AWS CloudWatch agent setup, metrics, and alarms (Module 18)
- Log rotation for both system and Docker container logs (Module 11/16/20)
- A simple self-healing health check pattern

**Previous:** [Project 8](./project-08-cicd-pipeline.md) | **Next:** [Project 10 — Production-Ready Linux Server](./project-10-production-ready-server.md)
