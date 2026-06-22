# Project 7: Deploy on AWS EC2

## Objective

Launch an EC2 instance, configure it with security groups + host firewall (defense-in-depth), attach an EBS volume for persistent Docker data, and deploy the dockerized MERN app from Project 6.

## Prerequisites

- An AWS account (free tier eligible).
- Module 18 (Linux for AWS) — EC2, IAM, Security Groups, EBS.
- Completed Project 6 (working docker-compose setup).

## Step-by-Step Instructions

### 1. Launch an EC2 instance

Via AWS Console (or `aws ec2 run-instances`):

- AMI: Ubuntu Server 22.04 LTS
- Instance type: `t2.micro` (free tier) or `t3.small` for more headroom
- Key pair: create or select an existing one (Module 12 SSH keys) — download the `.pem` file
- Storage: 20GB gp3 (Module 14)
- Security Group: create new, named `mern-app-sg`:
  - SSH (22) from YOUR IP only (not 0.0.0.0/0)
  - HTTP (80) from 0.0.0.0/0
  - HTTPS (443) from 0.0.0.0/0

```bash
# Verify your AWS CLI access first (Module 18)
aws sts get-caller-identity
```

### 2. Connect via SSH

```bash
chmod 400 ~/Downloads/mern-app-key.pem
ssh -i ~/Downloads/mern-app-key.pem ubuntu@<EC2_PUBLIC_IP>
```

### 3. Verify IMDS and instance metadata (Module 18)

```bash
TOKEN=$(curl -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
curl -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id
curl -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/public-ipv4
```

### 4. Configure host-level firewall (defense-in-depth, Module 18)

Even though the Security Group restricts access, configure `ufw` as a second layer:

```bash
sudo apt update && sudo apt upgrade -y
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'  # 80, 443
sudo ufw enable
sudo ufw status
```

Test the layering: temporarily allow port 5000 in `ufw` but confirm it's STILL blocked because the Security Group doesn't allow it externally — demonstrating both layers must permit traffic.

### 5. Install Docker (same as Project 6)

```bash
sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker $USER
newgrp docker
```

### 6. Attach and mount an additional EBS volume for Docker data (Module 14/18)

In the AWS Console, create and attach a new EBS volume (e.g., 10GB) to the instance.

```bash
# Identify the new volume
lsblk
# e.g., shows /dev/xvdf with no filesystem

# Format it (Module 14)
sudo mkfs.ext4 /dev/xvdf

# Mount point
sudo mkdir -p /mnt/docker-data
sudo mount /dev/xvdf /mnt/docker-data

# Get UUID and add to /etc/fstab for persistence across reboots (Module 14)
sudo blkid /dev/xvdf
echo 'UUID=<uuid-here>  /mnt/docker-data  ext4  defaults,nofail  0  2' | sudo tee -a /etc/fstab

# Verify
sudo umount /mnt/docker-data && sudo mount -a && df -h | grep docker-data
```

```bash
# Point Docker's data root at the new volume (for production-scale image/volume storage)
sudo systemctl stop docker
sudo nano /etc/docker/daemon.json
```

```json
{
  "data-root": "/mnt/docker-data/docker"
}
```

```bash
sudo rsync -aP /var/lib/docker/ /mnt/docker-data/docker
sudo systemctl start docker
docker info | grep "Docker Root Dir"
```

### 7. Deploy the application

```bash
git clone https://github.com/youruser/mern-app.git ~/apps/mern-app
cd ~/apps/mern-app

cat > .env << 'EOF'
MONGO_PASSWORD=CHANGE_THIS_PASSWORD
EOF

docker compose up -d --build
```

### 8. (Optional) Use IAM role for S3 access instead of access keys (Module 18)

If your app needs S3 (e.g., for file uploads), attach an IAM ROLE to the EC2 instance (via AWS Console: Instance > Actions > Security > Modify IAM role) rather than embedding access keys:

```bash
# From inside the instance, verify role-based credentials work automatically
aws sts get-caller-identity
aws s3 ls s3://your-bucket/
```

## Verification

```bash
# From your local machine
curl http://<EC2_PUBLIC_IP>/
curl http://<EC2_PUBLIC_IP>/api/items

# Confirm SSH only works from your IP (try from a different network/VPN if possible)
```

```bash
# On the instance - verify both firewall layers
sudo ufw status
docker compose ps
df -h /mnt/docker-data
```

## Troubleshooting

- **Can't SSH in**: check the Security Group allows port 22 from your CURRENT IP (it changes if you switch networks) — `curl ifconfig.me` to find your current IP.
- **App not reachable on port 80**: check BOTH layers — Security Group (AWS Console) AND `ufw status` (host).
- **EBS volume not mounting after reboot**: verify `/etc/fstab` entry uses the correct UUID (`blkid`) and includes `nofail` (so a missing volume doesn't prevent boot).
- **`docker compose up` fails after changing `data-root`**: ensure `/mnt/docker-data/docker` has the correct ownership/permissions and that you stopped Docker before copying `/var/lib/docker`.

## What You Learned

- EC2 launch with proper Security Group configuration (Module 18)
- IMDSv2 metadata access
- Defense-in-depth: Security Groups + ufw (Module 13/18)
- EBS volume attachment, formatting, mounting, and `/etc/fstab` persistence (Module 14)
- IAM roles for credential-free AWS service access

**Previous:** [Project 6](./project-06-docker-deployment.md) | **Next:** [Project 8 — Build a CI/CD Pipeline](./project-08-cicd-pipeline.md)
