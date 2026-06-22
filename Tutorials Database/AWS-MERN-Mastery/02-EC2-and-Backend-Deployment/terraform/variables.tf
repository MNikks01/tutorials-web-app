variable "aws_region" {
  default = "us-east-1"
}

variable "project_name" {
  default = "mern-app"
}

variable "environment" {
  default = "production"
}

variable "instance_type" {
  description = "EC2 instance type"
  default     = "t3.small"
}

variable "root_volume_size_gb" {
  description = "Size of root EBS volume in GB"
  default     = 30
}

variable "allowed_ssh_cidrs" {
  description = "CIDR blocks allowed SSH access — use your IP"
  type        = list(string)
  default     = ["0.0.0.0/0"]  # CHANGE THIS to your IP in production!
}

variable "ec2_public_key" {
  description = "SSH public key content (content of ~/.ssh/id_rsa.pub)"
  type        = string
  sensitive   = true
}

variable "github_repo_url" {
  description = "GitHub repo URL to clone on first boot"
  default     = "https://github.com/YOUR_ORG/YOUR_REPO.git"
}

variable "alarm_sns_topic_arn" {
  description = "SNS topic ARN for CloudWatch alarms (optional)"
  default     = ""
}
