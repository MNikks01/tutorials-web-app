# Module 47: Disaster Recovery

## Introduction

Disaster recovery (DR) is the plan for restoring database operations after a catastrophic failure — datacenter outage, natural disaster, ransomware, or major hardware failure. While HA handles individual component failures, DR handles site-level failures.

## Why It Exists

In 2017, GitLab lost 6 hours of production data when a database maintenance procedure went wrong. Five out of five backup methods had failed or been misconfigured. DR planning prevents this.

## Core Concepts

### RPO and RTO

```mermaid
graph LR
    Incident["💥 Disaster"]
    
    subgraph "RPO (Recovery Point Objective)"
        LastBackup["Last Good Backup"] -->|"Data Loss Window"| Incident
    end
    
    subgraph "RTO (Recovery Time Objective)"
        Incident -->|"Downtime Window"| Recovery["Service Restored"]
    end
```

| Tier | RPO | RTO | Strategy | Cost |
|------|-----|-----|----------|------|
| **Tier 1** | 0 (no data loss) | Minutes | Synchronous replication + auto-failover | $$$$$ |
| **Tier 2** | < 1 minute | < 1 hour | Async replication + PITR | $$$ |
| **Tier 3** | < 1 hour | < 4 hours | Frequent backups + warm standby | $$ |
| **Tier 4** | < 24 hours | < 24 hours | Daily backups + cold restore | $ |

### DR Architectures

```mermaid
graph TD
    subgraph "Primary Region (us-east-1)"
        P[Primary DB]
        R1[Replica 1]
        R2[Replica 2]
    end
    
    subgraph "DR Region (us-west-2)"
        DR[DR Replica - Async]
        DRR[DR Read Replica]
    end
    
    P -->|"Async Replication (lag: 1-5s)"| DR
    DR --> DRR
    
    subgraph "Backup Storage (S3 Cross-Region)"
        B1[Daily Base Backups]
        B2[Continuous WAL Archives]
    end
    
    P -->|WAL Archive| B2
```

### DR Runbook Template

```markdown
# Database Disaster Recovery Runbook

## Trigger Conditions
- Primary region completely unavailable for > 15 minutes
- Data corruption detected on primary that has replicated
- Ransomware confirmed on primary infrastructure

## Decision Authority
- On-call DBA: Can initiate read-only DR
- Engineering Manager: Must approve read-write DR promotion

## Procedure
1. Verify primary is truly unavailable (not just monitoring failure)
2. Check DR replica lag — note exact replication position
3. Stop application writes (feature flag or maintenance mode)
4. Promote DR replica to primary
5. Update DNS/connection strings to point to DR
6. Verify application connectivity
7. Resume writes
8. Begin planning failback

## Estimated Timeline
- Detection: 5 minutes (automated alerting)
- Decision: 10 minutes (human verification)
- Promotion: 5 minutes (automated)
- DNS propagation: 5 minutes
- Verification: 10 minutes
- Total RTO: ~35 minutes

## Communication
- Slack #incident channel
- Status page update
- Customer notification if RTO > 1 hour
```

## Common Mistakes

1. **No DR testing** — annual DR drills are minimum
2. **DR replica too far behind** — monitor async replication lag
3. **No documented runbook** — panic decisions at 3 AM lead to mistakes
4. **Failing back without planning** — restoring the original primary after DR is a project
5. **Same-region DR** — regional outage takes out both primary and DR

## Best Practices

1. Define RPO and RTO per database based on business impact
2. Cross-region async replication for DR
3. Automated DR testing (monthly)
4. Documented runbook with clear decision authority
5. Separate DR backup storage from primary (different account/provider)
6. Practice failback procedures
7. Post-incident review after every DR event

## Summary

Disaster recovery is the plan you hope to never execute. But when a region goes down or data is corrupted, the quality of your DR plan determines whether you lose minutes of data or days. Define RPO/RTO, implement cross-region replication, document runbooks, and test regularly.
