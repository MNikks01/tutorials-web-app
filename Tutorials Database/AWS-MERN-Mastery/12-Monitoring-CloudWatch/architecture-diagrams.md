# Module 12: Monitoring & CloudWatch — Architecture Diagrams

## 1. Observability Stack

```
MERN Application
    │
    ├── Backend (ECS)
    │   ├── Structured logs → stdout
    │   │   └── awslogs driver → CloudWatch Logs
    │   │       └── /ecs/mern-api
    │   │           ├── Logs Insights (query)
    │   │           └── Metric Filters (count errors)
    │   │               └── CloudWatch Metrics → Alarms → SNS
    │   │
    │   └── Custom metrics → PutMetricData
    │       └── MERN/Application namespace
    │
    └── Frontend (React)
        ├── ErrorBoundary → POST /api/errors/frontend
        └── Performance timing → POST /api/metrics/frontend

CloudWatch
    ├── Dashboards (visual overview)
    ├── Alarms (trigger notifications)
    └── Logs Insights (ad-hoc queries)

SNS Topic: mern-alerts
    ├── Email subscription
    ├── Slack (via Lambda)
    └── PagerDuty (on-call)
```

## 2. Alarm → Notification Flow

```
CloudWatch Metric (e.g. ECS CPUUtilization)
    │
    │  Threshold: avg > 80% for 3 minutes
    ▼
CloudWatch Alarm
    │ State change: OK → ALARM
    ▼
SNS Topic: mern-alerts
    │
    ├──────────────────────────────┐
    ▼                              ▼
Email Subscription           Lambda Function
(your-email@domain.com)      (Slack notifier)
                                   │
                                   ▼
                             Slack Channel: #alerts
                             "🚨 ECS CPU > 80%"
```

## 3. Log Processing Pipeline

```
ECS Task
    │ console.log(JSON.stringify({level:'ERROR',...}))
    ▼
CloudWatch Logs Group: /ecs/mern-api
    │
    ├── Logs Insights queries (manual investigation)
    │
    └── Metric Filter
        Pattern: { $.level = "ERROR" }
        → Metric: MERN/Logs → ErrorCount
            └── Alarm: ErrorCount > 10/min → SNS
```

## 4. CloudWatch Dashboard Layout

```
┌─────────────────────────────────────────────────────────────┐
│ MERN Production Dashboard                              [24h] │
├───────────────────────┬─────────────────────────────────────┤
│ ECS CPU %             │ ECS Memory %                        │
│ ████░░░░░░ 45%       │ ██████░░░░ 62%                     │
├───────────────────────┼─────────────────────────────────────┤
│ ALB Request Rate      │ ALB 5xx Errors                      │
│  ⣿⣿⣿⣀⣀⣿⣿⣿          │  ⣀⣀⣀⣀⣀⣀⣀ 0                       │
│  (req/min over time)  │  (errors/min over time)             │
├───────────────────────┼─────────────────────────────────────┤
│ P95 Response Time     │ Error Log Count                     │
│  248ms               │  2 in last hour                     │
├───────────────────────┴─────────────────────────────────────┤
│ Recent Errors (Logs Insights)                               │
│ 13:42 ERROR DB connection timeout userId=abc123             │
│ 12:15 ERROR JWT verification failed                         │
└─────────────────────────────────────────────────────────────┘
```

## 5. Custom Metric Dimensions

```
Namespace: MERN/Application
    │
    ├── MetricName: UserRegistrations
    │   Dimensions: Environment=production
    │
    ├── MetricName: ApiLatency
    │   Dimensions: Environment=production, Endpoint=/api/users
    │
    └── MetricName: FrontendErrors
        Dimensions: Environment=production, ErrorType=React

Benefits:
- Filter by environment (production vs staging)
- Filter by endpoint (find slow routes)
- Set alarms on business metrics (not just infra)
```
