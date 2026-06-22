output "instance_id" {
  description = "EC2 Instance ID"
  value       = aws_instance.api_server.id
}

output "elastic_ip" {
  description = "Elastic IP address — point your DNS A record here"
  value       = aws_eip.api_server.public_ip
}

output "public_dns" {
  description = "Public DNS of the instance"
  value       = aws_instance.api_server.public_dns
}

output "private_ip" {
  description = "Private IP (for internal communication)"
  value       = aws_instance.api_server.private_ip
}

output "security_group_id" {
  description = "Security Group ID"
  value       = aws_security_group.ec2_api.id
}

output "ami_used" {
  description = "Ubuntu AMI that was used"
  value       = data.aws_ami.ubuntu.id
}

output "ssh_command" {
  description = "SSH command to connect to the instance"
  value       = "ssh -i ~/.ssh/${var.project_name}-key.pem ubuntu@${aws_eip.api_server.public_ip}"
}
