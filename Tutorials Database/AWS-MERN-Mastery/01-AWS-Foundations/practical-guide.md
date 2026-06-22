# Module 01: Practical Guide — AWS Console Steps

## Step 1: Create Your AWS Account

1. Go to https://aws.amazon.com
2. Click **Create an AWS Account**
3. Enter email (use your main email — this is the root account)
4. Choose a strong password
5. Select **Personal** account type for learning (or **Business** for company)
6. Enter credit card details
7. Complete phone verification
8. Choose **Basic Support** (free)

**After creation:**
- You are now logged in as **root**
- First thing to do: enable MFA on root

---

## Step 2: Enable MFA on Root Account

1. Log in to AWS Console
2. Click your account name (top right) → **Security credentials**
3. Expand **Multi-factor authentication (MFA)**
4. Click **Assign MFA device**
5. Select **Authenticator app**
6. Name it: `root-mfa`
7. Open Google Authenticator or Authy on your phone
8. Scan the QR code
9. Enter two consecutive 6-digit codes
10. Click **Add MFA**

**Verify it works:**
- Log out
- Log back in with email + password
- Enter the MFA code when prompted

---

## Step 3: Create Your First IAM User (Admin)

> Never use root account for daily work.

1. In AWS Console, search for **IAM** → Open IAM
2. Left sidebar → **Users** → **Create user**
3. **User name:** `nikhil-admin` (your name)
4. ✅ Check **Provide user access to the AWS Management Console**
5. Select **I want to create an IAM user**
6. Set password (or auto-generate)
7. ✅ Uncheck "User must create a new password at next sign-in" (for yourself)
8. Click **Next**
9. **Permissions:** Select **Attach policies directly**
10. Search and select: `AdministratorAccess`
11. Click **Next** → **Create user**

**Download credentials:**
- Click **Download .csv file** (save this safely)

**Get your sign-in URL:**
- IAM → Dashboard → Copy the **Account ID** (12-digit number)
- Console login URL: `https://YOUR-ACCOUNT-ID.signin.aws.amazon.com/console`

> ✅ From now on, use this IAM user — NOT the root account.

---

## Step 4: Enable MFA on IAM Admin User

1. Log in with your new IAM user
2. Top right → Click your username → **Security credentials**
3. **Multi-factor authentication (MFA)** → **Assign MFA device**
4. Same steps as root — scan QR, enter two codes
5. Click **Add MFA**

---

## Step 5: Configure AWS CLI

1. In IAM → Users → Click your user → **Security credentials**
2. **Access keys** → **Create access key**
3. Choose **Command Line Interface (CLI)**
4. ✅ Check the acknowledgment → **Next** → **Create access key**
5. **Download .csv file** (or copy both keys)

```bash
# On your local machine
aws configure

AWS Access Key ID [None]: AKIA...YOUR...KEY
AWS Secret Access Key [None]: wJalr...YOUR...SECRET
Default region name [None]: us-east-1
Default output format [None]: json
```

**Test it:**
```bash
aws sts get-caller-identity
```
Expected output:
```json
{
    "UserId": "AIDBCDEFGHIJK...",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/nikhil-admin"
}
```

---

## Step 6: Create IAM Groups and Policies

### Create a Developer Group

1. IAM → **User groups** → **Create group**
2. **Group name:** `Developers`
3. **Attach permission policies:**
   - Search: `AmazonS3ReadOnlyAccess` → ✅ select
   - Search: `CloudWatchReadOnlyAccess` → ✅ select
4. Click **Create group**

### Create a Custom Policy (Least Privilege)

1. IAM → **Policies** → **Create policy**
2. Click **JSON** tab
3. Paste:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3UploadsReadWrite",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::myapp-uploads",
        "arn:aws:s3:::myapp-uploads/*"
      ]
    }
  ]
}
```
4. Click **Next** → Name: `S3UploadsReadWrite` → **Create policy**

---

## Step 7: Create an IAM Role for EC2

(You'll use this when you launch an EC2 instance in Module 02)

1. IAM → **Roles** → **Create role**
2. **Trusted entity type:** AWS service
3. **Service:** EC2
4. Click **Next**
5. Attach policy: `AmazonS3ReadOnlyAccess` (we'll customize later)
6. Click **Next**
7. **Role name:** `EC2-NodeAPI-Role`
8. Click **Create role**

---

## Step 8: Set Up Billing Alerts

### Enable Billing Alerts

1. Top right → Account name → **Account**
2. Scroll to **IAM user and role access to Billing information** → **Edit** → ✅ Enable → **Update**
3. Search for **Billing** → Open Billing console
4. Left sidebar → **Billing preferences**
5. Under **Alert preferences** → ✅ **Receive Free Tier alerts** → enter your email
6. ✅ **Receive CloudWatch billing alerts** → **Save preferences**

### Create a Budget Alert

1. Search for **AWS Budgets** → Open
2. Click **Create budget**
3. Use a template: **Monthly cost budget**
4. **Budget name:** `MERN-Learning-Budget`
5. **Budgeted amount:** `$20`
6. **Email address:** your email
7. Click **Create budget**

### Enable Cost Explorer

1. Search for **Cost Explorer** → Open
2. Click **Enable Cost Explorer**
3. (Takes up to 24 hours to show data)

---

## Step 9: Tag Your Resources (Good Habit from Day 1)

When creating ANY AWS resource, always add these tags:

| Key | Value |
|-----|-------|
| Environment | development |
| Project | mern-learning |
| Owner | your-name |

Example: When you launch an EC2 instance, before clicking "Launch":
- Scroll to **Tags**
- Click **Add tag**
- Add the three tags above

---

## Step 10: Explore the IAM Policy Simulator

This is a hidden gem — test policies before applying them.

1. Search for **IAM Policy Simulator** → Open (or go to https://policysim.aws.amazon.com)
2. Select a user or role
3. Choose a service (e.g., S3)
4. Choose an action (e.g., s3:DeleteObject)
5. Specify a resource ARN
6. Click **Run Simulation**
7. See if the action would be **Allowed** or **Denied**

Use this to verify your custom policies work correctly before deploying.

---

## Verification Checklist

After completing these steps, verify:

- [ ] Root account has MFA enabled
- [ ] IAM admin user created (not using root daily)
- [ ] IAM admin user has MFA enabled
- [ ] AWS CLI configured and `aws sts get-caller-identity` works
- [ ] Billing alerts set up ($20 budget)
- [ ] Cost Explorer enabled
- [ ] IAM group `Developers` created
- [ ] IAM role `EC2-NodeAPI-Role` created
- [ ] You understand the difference between Users, Groups, and Roles

If all checked — you're ready for Module 02!
