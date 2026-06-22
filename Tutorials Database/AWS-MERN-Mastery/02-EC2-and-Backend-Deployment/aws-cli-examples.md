# Module 02: AWS CLI Examples — EC2

## Launch an EC2 Instance

```bash
# Step 1: Find the Ubuntu 22.04 AMI ID for your region
aws ec2 describe-images \
  --owners 099720109477 \
  --filters \
    "Name=name,Values=ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*" \
    "Name=state,Values=available" \
  --query 'sort_by(Images, &CreationDate)[-1].ImageId' \
  --output text
# Example output: ami-0c7217cdde317cfec

# Step 2: Create a Security Group
VPC_ID=$(aws ec2 describe-vpcs \
  --filters "Name=isDefault,Values=true" \
  --query 'Vpcs[0].VpcId' --output text)

SG_ID=$(aws ec2 create-security-group \
  --group-name mern-api-sg \
  --description "Security group for MERN API server" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

echo "Security Group ID: $SG_ID"

# Step 3: Add Security Group rules
MY_IP=$(curl -s https://checkip.amazonaws.com)

# SSH from your IP only
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp --port 22 --cidr "$MY_IP/32"

# HTTP from anywhere
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp --port 80 --cidr "0.0.0.0/0"

# HTTPS from anywhere
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp --port 443 --cidr "0.0.0.0/0"

# Step 4: Create a Key Pair
aws ec2 create-key-pair \
  --key-name mern-api-key \
  --query 'KeyMaterial' \
  --output text > ~/.ssh/mern-api-key.pem

chmod 400 ~/.ssh/mern-api-key.pem

# Step 5: Launch the instance
INSTANCE_ID=$(aws ec2 run-instances \
  --image-id ami-0c7217cdde317cfec \
  --instance-type t3.small \
  --key-name mern-api-key \
  --security-group-ids $SG_ID \
  --iam-instance-profile Name=EC2-NodeAPI-Profile \
  --block-device-mappings '[{
    "DeviceName": "/dev/sda1",
    "Ebs": {
      "VolumeSize": 30,
      "VolumeType": "gp3",
      "Encrypted": true,
      "DeleteOnTermination": true
    }
  }]' \
  --tag-specifications '[
    {
      "ResourceType": "instance",
      "Tags": [
        {"Key": "Name", "Value": "mern-api-server"},
        {"Key": "Environment", "Value": "production"},
        {"Key": "Project", "Value": "mern-app"}
      ]
    }
  ]' \
  --user-data file://userdata.sh \
  --query 'Instances[0].InstanceId' \
  --output text)

echo "Instance ID: $INSTANCE_ID"

# Step 6: Wait for instance to be running
aws ec2 wait instance-running --instance-ids $INSTANCE_ID
echo "Instance is running!"

# Step 7: Get public IP
PUBLIC_IP=$(aws ec2 describe-instances \
  --instance-ids $INSTANCE_ID \
  --query 'Reservations[0].Instances[0].PublicIpAddress' \
  --output text)

echo "Connect with: ssh -i ~/.ssh/mern-api-key.pem ubuntu@$PUBLIC_IP"
```

---

## User Data Script (Bootstrap Server on Launch)

```bash
# userdata.sh — runs automatically on first boot
cat > userdata.sh << 'USERDATA'
#!/bin/bash
set -e
LOG=/var/log/userdata.log
exec > >(tee -a $LOG) 2>&1

echo "=== Starting EC2 setup at $(date) ==="

# Update system
apt update && apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install PM2
npm install -g pm2

# Install Nginx
apt install -y nginx git

# Create app directory
mkdir -p /var/www/app
chown ubuntu:ubuntu /var/www/app

# Clone app (replace with your repo)
sudo -u ubuntu git clone https://github.com/YOUR_ORG/YOUR_REPO.git /var/www/app
cd /var/www/app
sudo -u ubuntu npm install --production

# Configure PM2 to start on boot
pm2 startup systemd -u ubuntu --hp /home/ubuntu
sudo -u ubuntu pm2 start /var/www/app/ecosystem.config.js --env production
sudo -u ubuntu pm2 save

# Enable Nginx
systemctl enable nginx

echo "=== Setup complete at $(date) ==="
USERDATA
```

---

## Elastic IP Management

```bash
# Allocate an Elastic IP
ALLOCATION_ID=$(aws ec2 allocate-address \
  --domain vpc \
  --query 'AllocationId' \
  --output text)

echo "Elastic IP Allocation ID: $ALLOCATION_ID"

# Get the IP address
ELASTIC_IP=$(aws ec2 describe-addresses \
  --allocation-ids $ALLOCATION_ID \
  --query 'Addresses[0].PublicIp' \
  --output text)

echo "Elastic IP: $ELASTIC_IP"

# Associate with EC2 instance
aws ec2 associate-address \
  --instance-id $INSTANCE_ID \
  --allocation-id $ALLOCATION_ID

# Verify
aws ec2 describe-addresses --allocation-ids $ALLOCATION_ID

# Release when done (avoid charges)
aws ec2 disassociate-address --association-id ASSOCIATION_ID
aws ec2 release-address --allocation-id $ALLOCATION_ID
```

---

## Instance Management

```bash
# List your instances
aws ec2 describe-instances \
  --filters "Name=tag:Project,Values=mern-app" \
  --query 'Reservations[*].Instances[*].[InstanceId,InstanceType,State.Name,PublicIpAddress,Tags[?Key==`Name`].Value|[0]]' \
  --output table

# Stop an instance (preserves EBS, stops billing for compute)
aws ec2 stop-instances --instance-ids $INSTANCE_ID
aws ec2 wait instance-stopped --instance-ids $INSTANCE_ID

# Start an instance
aws ec2 start-instances --instance-ids $INSTANCE_ID
aws ec2 wait instance-running --instance-ids $INSTANCE_ID

# Reboot an instance
aws ec2 reboot-instances --instance-ids $INSTANCE_ID

# Terminate (permanently delete — all data on instance store lost!)
aws ec2 terminate-instances --instance-ids $INSTANCE_ID

# Get instance console output (useful for debugging boot issues)
aws ec2 get-console-output \
  --instance-id $INSTANCE_ID \
  --query 'Output' \
  --output text

# Get system log
aws ec2 get-console-screenshot --instance-id $INSTANCE_ID
```

---

## Security Group Management

```bash
# List security groups
aws ec2 describe-security-groups \
  --filters "Name=group-name,Values=mern-api-sg" \
  --output table

# Add a rule to existing security group
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 8080 \
  --cidr "10.0.0.0/8"  # Internal only

# Remove a rule
aws ec2 revoke-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 8080 \
  --cidr "10.0.0.0/8"

# View all rules for a security group
aws ec2 describe-security-groups \
  --group-ids $SG_ID \
  --query 'SecurityGroups[0].IpPermissions'
```

---

## EBS Volume Management

```bash
# List volumes
aws ec2 describe-volumes \
  --filters "Name=attachment.instance-id,Values=$INSTANCE_ID" \
  --output table

# Create a snapshot (backup)
VOLUME_ID=$(aws ec2 describe-instances \
  --instance-ids $INSTANCE_ID \
  --query 'Reservations[0].Instances[0].BlockDeviceMappings[0].Ebs.VolumeId' \
  --output text)

SNAPSHOT_ID=$(aws ec2 create-snapshot \
  --volume-id $VOLUME_ID \
  --description "Manual backup before deployment" \
  --query 'SnapshotId' \
  --output text)

aws ec2 wait snapshot-completed --snapshot-ids $SNAPSHOT_ID
echo "Snapshot ready: $SNAPSHOT_ID"

# Resize a volume (no downtime with gp3!)
aws ec2 modify-volume \
  --volume-id $VOLUME_ID \
  --size 50 \
  --volume-type gp3

# After resize, extend filesystem on the instance (SSH in):
# sudo growpart /dev/nvme0n1 1
# sudo resize2fs /dev/nvme0n1p1
```

---

## AMI Creation (Custom Image for Fast Launch)

```bash
# Create an AMI from your configured instance
# This lets you launch new instances pre-configured with your app

AMI_ID=$(aws ec2 create-image \
  --instance-id $INSTANCE_ID \
  --name "mern-api-v1.0-$(date +%Y%m%d)" \
  --description "MERN API server configured with Node.js 20, PM2, Nginx" \
  --no-reboot \
  --query 'ImageId' \
  --output text)

aws ec2 wait image-available --image-ids $AMI_ID
echo "Custom AMI ready: $AMI_ID"

# Now launch new instances from this AMI (they're already configured!)
aws ec2 run-instances \
  --image-id $AMI_ID \
  --instance-type t3.small \
  --key-name mern-api-key \
  --security-group-ids $SG_ID \
  --count 1
```

---

## SSM Session Manager (SSH without port 22)

```bash
# Better than SSH — no key pairs, no port 22, full audit trail via CloudTrail

# Install Session Manager plugin (local machine)
# macOS:
curl "https://s3.amazonaws.com/session-manager-downloads/plugin/latest/mac/sessionmanager-bundle.zip" -o "sessionmanager-bundle.zip"
unzip sessionmanager-bundle.zip
sudo ./sessionmanager-bundle/install -i /usr/local/sessionmanagerplugin -b /usr/local/bin/session-manager-plugin

# Attach SSM role to EC2 (add to IAM Role in Module 01)
# Policy: AmazonSSMManagedInstanceCore

# Connect to instance (no SSH, no port 22!)
aws ssm start-session --target $INSTANCE_ID

# SSH over SSM tunnel (if you still want SSH)
aws ssm start-session \
  --target $INSTANCE_ID \
  --document-name AWS-StartSSHSession \
  --parameters portNumber=22
```
