# Module 08: VPC & Route 53 — AWS CLI Examples

## VPC Commands

```bash
# List VPCs
aws ec2 describe-vpcs --query 'Vpcs[*].{Id:VpcId,CIDR:CidrBlock,Default:IsDefault,Name:Tags[?Key==`Name`].Value|[0]}'

# List subnets
aws ec2 describe-subnets \
  --filters Name=vpc-id,Values=$VPC_ID \
  --query 'Subnets[*].{Id:SubnetId,AZ:AvailabilityZone,CIDR:CidrBlock,Public:MapPublicIpOnLaunch}'

# Describe route tables
aws ec2 describe-route-tables \
  --filters Name=vpc-id,Values=$VPC_ID \
  --query 'RouteTables[*].{Id:RouteTableId,Routes:Routes[*].{Dest:DestinationCidrBlock,GW:GatewayId,NAT:NatGatewayId}}'

# Describe internet gateways
aws ec2 describe-internet-gateways \
  --filters Name=attachment.vpc-id,Values=$VPC_ID

# Describe NAT gateways
aws ec2 describe-nat-gateways \
  --filter Name=vpc-id,Values=$VPC_ID \
  --query 'NatGateways[*].{Id:NatGatewayId,State:State,SubnetId:SubnetId,PublicIP:NatGatewayAddresses[0].PublicIp}'

# Create VPC endpoint for S3 (free gateway endpoint)
aws ec2 create-vpc-endpoint \
  --vpc-id $VPC_ID \
  --service-name com.amazonaws.us-east-1.s3 \
  --vpc-endpoint-type Gateway \
  --route-table-ids $PRIVATE_RT

# Create VPC endpoint for Secrets Manager (interface endpoint — requires PrivateLink)
aws ec2 create-vpc-endpoint \
  --vpc-id $VPC_ID \
  --service-name com.amazonaws.us-east-1.secretsmanager \
  --vpc-endpoint-type Interface \
  --subnet-ids $PRIVATE_A $PRIVATE_B \
  --security-group-ids $SG_ID \
  --private-dns-enabled
```

## Security Groups

```bash
# Create security group
SG=$(aws ec2 create-security-group \
  --group-name mern-app-sg \
  --description "MERN app security group" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

# Allow HTTPS from internet (for ALB)
aws ec2 authorize-security-group-ingress \
  --group-id $SG --protocol tcp --port 443 --cidr 0.0.0.0/0

# Allow HTTP (for redirect to HTTPS)
aws ec2 authorize-security-group-ingress \
  --group-id $SG --protocol tcp --port 80 --cidr 0.0.0.0/0

# Allow app port from within VPC only
aws ec2 authorize-security-group-ingress \
  --group-id $SG --protocol tcp --port 5000 --cidr 10.0.0.0/16

# List security group rules
aws ec2 describe-security-groups --group-ids $SG \
  --query 'SecurityGroups[0].{Name:GroupName,IngressRules:IpPermissions}'

# Delete a rule
aws ec2 revoke-security-group-ingress \
  --group-id $SG --protocol tcp --port 22 --cidr 0.0.0.0/0
```

## Route 53 DNS Commands

```bash
# List hosted zones
aws route53 list-hosted-zones \
  --query 'HostedZones[*].{Name:Name,Id:Id,Records:ResourceRecordSetCount}'

# List all records in a zone
aws route53 list-resource-record-sets --hosted-zone-id $HOSTED_ZONE \
  --query 'ResourceRecordSets[*].{Name:Name,Type:Type,TTL:TTL}'

# Test DNS resolution
aws route53 test-dns-answer \
  --hosted-zone-id $HOSTED_ZONE \
  --record-name api.myapp.com \
  --record-type A

# Create Alias record for ALB (no extra TTL cost, follows IP changes)
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE \
  --change-batch '{
    "Changes": [{
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "myapp.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z35SXDOTRQ7X7K",
          "DNSName": "my-alb-1234567890.us-east-1.elb.amazonaws.com",
          "EvaluateTargetHealth": true
        }
      }
    }]
  }'

# Health check for Route 53 routing policies
aws route53 create-health-check \
  --caller-reference $(date +%s) \
  --health-check-config '{
    "IPAddress": "1.2.3.4",
    "Port": 443,
    "Type": "HTTPS",
    "ResourcePath": "/api/health",
    "FullyQualifiedDomainName": "api.myapp.com",
    "RequestInterval": 30,
    "FailureThreshold": 3
  }'

# Check propagation of DNS changes
dig +short api.myapp.com @8.8.8.8
nslookup api.myapp.com
```
