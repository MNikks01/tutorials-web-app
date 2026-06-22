# Module 08: VPC & Route 53 — Practical Guide

## Step 1: Understand the Default VPC

```bash
# Inspect your default VPC
aws ec2 describe-vpcs --filters Name=isDefault,Values=true \
  --query 'Vpcs[0].{VpcId:VpcId,CIDR:CidrBlock,Tenancy:InstanceTenancy}'

# List all subnets in default VPC
aws ec2 describe-subnets \
  --filters Name=defaultForAz,Values=true \
  --query 'Subnets[*].{SubnetId:SubnetId,AZ:AvailabilityZone,CIDR:CidrBlock,Public:MapPublicIpOnLaunch}'
```

## Step 2: Create a Production VPC

```bash
# Create VPC with /16 CIDR (65,536 IPs)
VPC_ID=$(aws ec2 create-vpc --cidr-block 10.0.0.0/16 \
  --query 'Vpc.VpcId' --output text)

aws ec2 create-tags --resources $VPC_ID \
  --tags Key=Name,Value=mern-prod-vpc Key=Environment,Value=prod

# Enable DNS resolution and hostnames
aws ec2 modify-vpc-attribute --vpc-id $VPC_ID --enable-dns-support
aws ec2 modify-vpc-attribute --vpc-id $VPC_ID --enable-dns-hostnames
```

## Step 3: Create Subnets

```bash
# Public subnets (for ALB, NAT Gateway)
PUBLIC_A=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.1.0/24 --availability-zone us-east-1a \
  --query 'Subnet.SubnetId' --output text)

PUBLIC_B=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.2.0/24 --availability-zone us-east-1b \
  --query 'Subnet.SubnetId' --output text)

# Private subnets (for EC2/ECS — no public IPs)
PRIVATE_A=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.10.0/24 --availability-zone us-east-1a \
  --query 'Subnet.SubnetId' --output text)

PRIVATE_B=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.11.0/24 --availability-zone us-east-1b \
  --query 'Subnet.SubnetId' --output text)

# Database subnets (most restrictive)
DB_A=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.20.0/24 --availability-zone us-east-1a \
  --query 'Subnet.SubnetId' --output text)

DB_B=$(aws ec2 create-subnet --vpc-id $VPC_ID \
  --cidr-block 10.0.21.0/24 --availability-zone us-east-1b \
  --query 'Subnet.SubnetId' --output text)
```

## Step 4: Internet Gateway and Routing

```bash
# Create and attach Internet Gateway (for public subnets)
IGW=$(aws ec2 create-internet-gateway --query 'InternetGateway.InternetGatewayId' --output text)
aws ec2 attach-internet-gateway --vpc-id $VPC_ID --internet-gateway-id $IGW

# Create public route table
PUBLIC_RT=$(aws ec2 create-route-table --vpc-id $VPC_ID \
  --query 'RouteTable.RouteTableId' --output text)

# Add default route to IGW
aws ec2 create-route --route-table-id $PUBLIC_RT \
  --destination-cidr-block 0.0.0.0/0 --gateway-id $IGW

# Associate public subnets with public route table
aws ec2 associate-route-table --route-table-id $PUBLIC_RT --subnet-id $PUBLIC_A
aws ec2 associate-route-table --route-table-id $PUBLIC_RT --subnet-id $PUBLIC_B

# Enable auto-assign public IP on public subnets
aws ec2 modify-subnet-attribute --subnet-id $PUBLIC_A --map-public-ip-on-launch
aws ec2 modify-subnet-attribute --subnet-id $PUBLIC_B --map-public-ip-on-launch
```

## Step 5: NAT Gateway (for private subnet internet access)

```bash
# Elastic IP for NAT Gateway
EIP=$(aws ec2 allocate-address --domain vpc --query 'AllocationId' --output text)

# Create NAT Gateway in PUBLIC subnet (private instances use this to reach internet)
NAT_GW=$(aws ec2 create-nat-gateway --subnet-id $PUBLIC_A \
  --allocation-id $EIP --query 'NatGateway.NatGatewayId' --output text)

# Wait for NAT Gateway to be available (~1 min)
aws ec2 wait nat-gateway-available --nat-gateway-ids $NAT_GW

# Create private route table with NAT Gateway as default route
PRIVATE_RT=$(aws ec2 create-route-table --vpc-id $VPC_ID \
  --query 'RouteTable.RouteTableId' --output text)

aws ec2 create-route --route-table-id $PRIVATE_RT \
  --destination-cidr-block 0.0.0.0/0 --nat-gateway-id $NAT_GW

aws ec2 associate-route-table --route-table-id $PRIVATE_RT --subnet-id $PRIVATE_A
aws ec2 associate-route-table --route-table-id $PRIVATE_RT --subnet-id $PRIVATE_B
```

## Step 6: Route 53 — Register or Transfer Domain

```bash
# Check if a domain is available
aws route53domains check-domain-availability \
  --domain-name myapp.com \
  --region us-east-1

# Create a hosted zone for an existing domain
HOSTED_ZONE=$(aws route53 create-hosted-zone \
  --name myapp.com \
  --caller-reference $(date +%s) \
  --query 'HostedZone.Id' --output text)

# Get nameservers to set at your registrar
aws route53 get-hosted-zone --id $HOSTED_ZONE \
  --query 'DelegationSet.NameServers'
```

## Step 7: Create DNS Records

```bash
# A record: myapp.com → EC2 Elastic IP
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE \
  --change-batch '{
    "Changes": [{
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "api.myapp.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{"Value": "1.2.3.4"}]
      }
    }]
  }'

# CNAME: www.myapp.com → CloudFront domain
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE \
  --change-batch '{
    "Changes": [{
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "www.myapp.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{"Value": "d1234abcd.cloudfront.net"}]
      }
    }]
  }'
```
