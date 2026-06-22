# Interview Questions: AWS + Linux

---

**1. Explain the relationship between an EC2 instance, an AMI, and the Linux operating system running on it.**

> An AMI (Amazon Machine Image) is a TEMPLATE containing a pre-configured root filesystem snapshot (the OS, installed packages, and any customizations baked in), launch permissions, and a block device mapping. An EC2 INSTANCE is a RUNNING VIRTUAL MACHINE created FROM an AMI — AWS's hypervisor (Nitro, on modern instance types) allocates virtual CPU/memory/network resources and boots the instance using the AMI's root volume as a starting point (technically, EC2 creates an EBS volume from the AMI's snapshot for the instance's root device). Once running, the instance is a NORMAL LINUX SERVER from the OS's perspective — `uname -a`, `ps aux`, `systemctl`, etc. all work exactly as on any other Linux machine; AWS-specific aspects are exposed via the Instance Metadata Service (IMDS, `169.254.169.254`) rather than special kernel modifications. (Module 18)

---

**2. Compare three ways to grant an EC2 instance access to AWS services (e.g., S3): IAM roles, IAM user access keys, and SSH keys. Which is correct, and why are the others wrong/risky?**

> An IAM ROLE attached to the EC2 instance is the CORRECT approach: AWS automatically provides TEMPORARY, AUTO-ROTATING credentials to the instance via IMDS (`http://169.254.169.254/latest/meta-data/iam/security-credentials/`) — the AWS SDK/CLI on the instance retrieves these automatically, they expire and rotate every few hours, and there's NO long-lived secret stored anywhere on the instance or in code. IAM USER ACCESS KEYS (a long-lived `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` pair) hardcoded into application config or environment variables on the instance is RISKY: if the instance/code/repo is compromised, the credentials are LONG-LIVED (don't expire automatically) and must be MANUALLY rotated; they're also easy to accidentally commit to git (Module 15's `.env` lesson). SSH KEYS are for AUTHENTICATING TO THE INSTANCE itself (logging in via SSH, Module 12) — they have NOTHING to do with the instance's permissions to call AWS APIs; conflating "SSH access to a server" with "AWS API permissions" is a category error some candidates make. (Module 18)

---

**3. A developer reports they can't SSH into an EC2 instance that was working yesterday. Walk through your troubleshooting, covering both AWS-level and Linux-level possibilities.**

> AWS-level checks first (Module 18's SSH troubleshooting decision tree): (1) Is the instance RUNNING? (`aws ec2 describe-instances` — check `State.Name`). (2) Has the PUBLIC IP changed? (If using a dynamically-assigned public IP and the instance was stopped/started — not just rebooted — the public IP changes unless an Elastic IP is attached). (3) Does the SECURITY GROUP still allow port 22 from the developer's current IP? (IPs change, especially for home/mobile connections — `curl ifconfig.me` to check current IP vs the SG rule). (4) Is there a NETWORK ACL on the subnet blocking traffic? Linux-level checks (if AWS-level looks fine, requires console/SSM access to the instance): (5) Is `sshd` running? (`systemctl status sshd` via EC2 Instance Connect or Session Manager as a fallback access method). (6) Has `/etc/ssh/sshd_config` been modified (e.g., `PermitRootLogin`/`PasswordAuthentication`/`AllowUsers` changes from a config management tool) in a way that locks out this user? (7) Is the HOST FIREWALL (`ufw`/`iptables`, Module 13) blocking port 22 — perhaps from a recent hardening change? (8) Check disk space (`df -h`) — a FULL DISK can prevent SSH (and other services) from functioning correctly, including failing to write session/lock files. (9) Check the SSH key itself — was the developer's PUBLIC key removed from `~/.ssh/authorized_keys` (e.g., during a user account cleanup)?

---

**4. Explain how Security Groups differ from a host-based firewall like `ufw`, and why production environments often use BOTH.**

> A SECURITY GROUP is a STATEFUL, VIRTUAL firewall operating at the AWS NETWORKING LAYER (hypervisor level) — it controls traffic BEFORE it reaches the instance's network interface at all; "stateful" means a rule allowing INBOUND traffic on a port automatically allows the corresponding OUTBOUND response traffic without a separate rule. `ufw`/`iptables` (Module 13) is a HOST-BASED firewall — Linux kernel rules (`netfilter`) that filter traffic AFTER it has already reached the instance's network stack. Using BOTH provides DEFENSE IN DEPTH (Module 18): if a Security Group is MISCONFIGURED too permissively (e.g., accidentally `0.0.0.0/0` on a sensitive port), the host firewall provides a SECOND LAYER of protection; conversely, if someone disables/misconfigures `ufw` on the instance, the Security Group still provides network-level protection. They also serve different OPERATIONAL purposes: Security Groups are managed centrally via AWS (IaC tools like Terraform, consistent across many instances), while `ufw` rules are PER-INSTANCE and might be tuned for that specific instance's role. Neither alone is "enough" for a defense-in-depth posture — relying solely on Security Groups means a single AWS console misconfiguration removes ALL protection.

---

**5. Walk through resizing a production EBS volume from 20GB to 50GB on a running Linux instance, with NO downtime.**

> (Module 14, Module 18) (1) In the AWS Console/CLI, MODIFY the volume: `aws ec2 modify-volume --volume-id vol-xxx --size 50` — this can be done on a RUNNING, IN-USE volume; AWS handles the underlying resize without detaching. (2) Wait for the modification to complete: `aws ec2 describe-volumes-modifications --volume-id vol-xxx` until `ModificationState` is `optimizing` or `completed` (the volume is usable during `optimizing`). (3) On the instance, the BLOCK DEVICE shows the new size (`lsblk`) but the PARTITION and FILESYSTEM don't automatically use the extra space yet. (4) If the volume has a PARTITION TABLE (common for root volumes), grow the partition: `sudo growpart /dev/xvda 1` (extends partition 1 to fill available space) — this is also done LIVE without unmounting. (5) Finally, grow the FILESYSTEM to use the new partition size: for ext4, `sudo resize2fs /dev/xvda1`; for XFS, `sudo xfs_growfs /` (XFS can ONLY grow, and must be done while MOUNTED, which conveniently fits the no-downtime requirement). (6) Verify: `df -h` shows the new size. The KEY INSIGHT is that EBS modification, partition growth, and ext4's `resize2fs` (or XFS's `xfs_growfs`) can ALL be done on a LIVE, MOUNTED, IN-USE filesystem — shrinking, by contrast, generally CANNOT be done live and often requires creating a new smaller volume and migrating data.

---

**6. A teammate suggests storing database credentials directly in EC2 User Data so they're available when the instance boots. What's wrong with this, and what's the better approach?**

> (Module 18) EC2 User Data is: (1) STORED IN PLAINTEXT and retrievable by ANY process on the instance via IMDS (`curl http://169.254.169.254/latest/user-data`) — any code running on the instance, including a compromised dependency in the application, can read it. (2) VISIBLE in the AWS Console/CLI to anyone with `ec2:DescribeInstanceAttribute` permission — potentially a BROADER set of people than those who should know database credentials. (3) often left in CloudFormation/Terraform templates or launch configurations, potentially ending up in VERSION CONTROL. Better approach: store credentials in AWS SECRETS MANAGER (or Parameter Store with SecureString), and grant the EC2 instance's IAM ROLE permission to retrieve THAT specific secret — the application fetches the credential at startup via the AWS SDK using the instance's role-based temporary credentials (point 2 from the earlier question). This provides: AUDIT LOGGING of who/what accessed the secret (CloudTrail), automatic ROTATION support, and the secret is never persisted in plaintext in User Data, instance metadata logs, or IaC templates.

---

**7. How would you write an AWS CLI command to find the public IP addresses of all RUNNING EC2 instances tagged with `Environment=production`?**

> ```bash
> aws ec2 describe-instances \
>   --filters "Name=tag:Environment,Values=production" "Name=instance-state-name,Values=running" \
>   --query "Reservations[*].Instances[*].[InstanceId,PublicIpAddress,Tags[?Key=='Name'].Value|[0]]" \
>   --output table
> ```
> `--filters` narrows results SERVER-SIDE (more efficient than fetching everything and filtering client-side) — `tag:Environment=production` matches the tag, `instance-state-name=running` excludes stopped/terminated instances. `--query` uses JMESPath to extract just the fields needed (instance ID, public IP, and the "Name" tag value) from the deeply-nested JSON response (`Reservations` containing `Instances` arrays). `--output table` formats for human readability; `--output json` would be used if PIPING to `jq` or a script for further processing (Module 18's deployment script example).

---

**8. Explain IMDSv2 and why it's considered more secure than IMDSv1.**

> IMDSv1 allows ANY process on the instance to retrieve instance metadata (including IAM role temporary credentials) via a SIMPLE GET request: `curl http://169.254.169.254/latest/meta-data/...` — no authentication required. This is a problem if the instance has a SERVER-SIDE REQUEST FORGERY (SSRF) vulnerability in its application — an attacker who can make the application fetch an arbitrary URL could trick it into requesting the IMDS endpoint and exfiltrating the IAM role's credentials, even WITHOUT direct access to the instance. IMDSv2 requires a SESSION-ORIENTED approach: first, a `PUT` request to `/latest/api/token` (with a `X-aws-ec2-metadata-token-ttl-seconds` header) returns a session TOKEN; subsequent metadata requests must include this token as a header (`X-aws-ec2-metadata-token: TOKEN`). Critically, the `PUT` request for the token has a LOW TTL on the HTTP hop limit by default and (more importantly) most basic SSRF vulnerabilities only allow GET requests with attacker-controlled URLs but NOT attacker-controlled HEADERS or the ability to first make a PUT request — making the simplest class of SSRF-to-credential-theft attacks much harder against IMDSv2. AWS allows DISABLING IMDSv1 entirely (`--metadata-options "HttpTokens=required"`) — a security best practice for new instances. (Module 18)
