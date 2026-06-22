# Module 07: Secrets Manager — Production Best Practices

## Naming Convention

```
/<project>/<environment>/<service>

mern-app/prod/mongodb
mern-app/prod/rds
mern-app/prod/jwt
mern-app/prod/stripe
mern-app/prod/cognito-triggers

Benefits:
- IAM policy can grant access to mern-app/prod/* (all prod secrets)
- Easy to audit which secrets belong to which environment
- Works with GetParametersByPath for bulk loading
```

## Minimal IAM Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": [
        "arn:aws:secretsmanager:us-east-1:ACCOUNT:secret:mern-app/prod/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["kms:Decrypt"],
      "Resource": "arn:aws:kms:us-east-1:ACCOUNT:key/KEY_ID",
      "Condition": {
        "StringEquals": {
          "kms:ViaService": "secretsmanager.us-east-1.amazonaws.com"
        }
      }
    }
  ]
}
```

## Production Checklist

- [ ] All secrets have environment prefix in name (`mern-app/prod/`)
- [ ] KMS Customer Managed Key (CMK) used for encryption (not AWS managed)
- [ ] CMK rotation enabled (annual by default)
- [ ] IAM policies grant minimum permissions (specific ARNs, not `*`)
- [ ] SecretCache implemented (1hr TTL minimum)
- [ ] Secrets loaded once at startup, not per-request
- [ ] No secrets in `.env` files on EC2 instances
- [ ] No secrets in Terraform state (`ignore_changes` on `secret_string`)
- [ ] CloudTrail logging enabled (auto-on for management events)
- [ ] Secrets have `recovery_window_in_days = 7` (prevent accidental delete)
- [ ] RDS/Redshift secrets have automatic rotation configured
- [ ] SNS alert when secret fails to rotate
- [ ] Separate secrets per environment (dev/staging/prod)
- [ ] `REACT_APP_*` env vars contain zero sensitive data
