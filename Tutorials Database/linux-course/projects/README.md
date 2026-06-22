# Hands-on Projects

These 10 projects apply concepts from all 20 modules, building from a single Node.js process on a bare server up to a full CI/CD pipeline deploying to AWS. Do them in order — each builds on infrastructure/skills from the previous one.

| # | Project | Builds On |
|---|---|---|
| 1 | [Host a Node.js API on Ubuntu Server](./project-01-host-nodejs-api.md) | Modules 01-06, 09, 10, 15 |
| 2 | [Deploy a MERN App on Linux](./project-02-deploy-mern-app.md) | Project 1, Modules 03, 05, 14, 15 |
| 3 | [Configure Nginx Reverse Proxy](./project-03-nginx-reverse-proxy.md) | Project 2, Modules 07, 15 |
| 4 | [Deploy SSL with Let's Encrypt](./project-04-ssl-letsencrypt.md) | Project 3, Modules 07, 13 |
| 5 | [Write an Automated Deployment Script](./project-05-deployment-script.md) | Project 4, Modules 09, 12, 15 |
| 6 | [Deploy the App via Docker](./project-06-docker-deployment.md) | Project 2, Modules 16 |
| 7 | [Deploy on AWS EC2](./project-07-aws-ec2-deployment.md) | Project 6, Module 18 |
| 8 | [Build a CI/CD Pipeline](./project-08-cicd-pipeline.md) | Project 7, Module 19 |
| 9 | [Set Up Linux Monitoring](./project-09-monitoring-setup.md) | Project 7/8, Module 11 |
| 10 | [Build a Production-Ready Linux Server](./project-10-production-ready-server.md) | All previous projects, Module 20 |

## How to Use These Projects

- Each project assumes you have a Linux environment available — a local VM (VirtualBox/UTM/Multipass), a cloud instance (AWS EC2 free tier, DigitalOcean droplet), or WSL2 for early projects.
- Projects 1-6 can be done on ANY Ubuntu 22.04 server/VM.
- Projects 7-10 require an AWS account (free tier is sufficient for learning, but watch resource usage to avoid charges).
- Each project includes: Objective, Prerequisites, Step-by-Step Instructions, Verification, Troubleshooting, and "What You Learned" linking back to course modules.
