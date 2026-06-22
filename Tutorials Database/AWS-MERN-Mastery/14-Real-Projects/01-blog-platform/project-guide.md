# Project 01: TaskFlow — Full-Stack Project Management App

The capstone of the first half of the course. Brings together Modules 1–7.

## What You'll Build

A Trello-like project management app with:
- User auth via Cognito
- Projects, boards, tasks (MongoDB)
- File attachments (S3 presigned upload)
- Frontend on CloudFront
- API on EC2 (upgrade to ECS in Part 2)

## AWS Services Used

| Service | Purpose |
|---------|---------|
| EC2 t3.small | Node.js API |
| S3 | Task attachments |
| CloudFront | React frontend CDN |
| Route 53 | Domain routing |
| ACM | HTTPS |
| Cognito | User auth |
| Secrets Manager | MongoDB URI, JWT secret |
| CloudWatch | Logs + basic alarm |

## API Structure

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh

GET    /api/projects              — list user's projects
POST   /api/projects              — create project
GET    /api/projects/:id          — project detail with boards
DELETE /api/projects/:id          — delete project

POST   /api/projects/:id/boards   — create board
GET    /api/boards/:id/tasks      — list tasks
POST   /api/boards/:id/tasks      — create task
PUT    /api/tasks/:id             — update task (move, edit)
DELETE /api/tasks/:id             — delete task

POST   /api/tasks/:id/attachments — get presigned upload URL
GET    /api/tasks/:id/attachments — list attachments (presigned download URLs)
```

## MongoDB Data Model

```javascript
// Project
{
  _id: ObjectId,
  name: String,
  ownerId: String,  // Cognito sub
  members: [String], // Cognito subs
  createdAt: Date
}

// Board (belongs to Project)
{
  _id: ObjectId,
  projectId: ObjectId,
  name: String,   // "To Do", "In Progress", "Done"
  order: Number,
  createdAt: Date
}

// Task (belongs to Board)
{
  _id: ObjectId,
  boardId: ObjectId,
  projectId: ObjectId,
  title: String,
  description: String,
  assigneeId: String,
  priority: String,  // low | medium | high
  dueDate: Date,
  attachments: [{ key: String, name: String, size: Number, uploadedAt: Date }],
  order: Number,
  createdAt: Date
}
```

## Deployment Steps

1. Terraform: VPC + EC2 + S3 + CloudFront + Cognito + Secrets Manager
2. SSH to EC2, install Node.js + PM2 + Nginx
3. Clone repo, `npm ci`, configure `.env` from Secrets Manager
4. PM2 cluster mode (2 workers), Nginx reverse proxy
5. Upload React build to S3, CloudFront distribution points to S3
6. Route 53: `api.taskflow.com` → EC2 Elastic IP, `app.taskflow.com` → CloudFront

## Key Learning Points

- Presigned URL upload pattern (3-step: get URL → PUT to S3 → confirm)
- Cognito JWT verification in Express middleware
- MongoDB queries with projection and pagination
- PM2 graceful reload (zero-downtime on EC2)
- Nginx security headers + gzip
- CloudFront SPA routing (404 → index.html via CloudFront Function)
