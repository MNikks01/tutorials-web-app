# Project 04 — Compose Microservices Architecture

## Overview

Split a monolithic API into multiple microservices behind a gateway, each with its own datastore where appropriate, communicating over Docker networks. This project simulates the architecture you'll encounter at most mid-size companies: not a single API, but several small services.

**Primary Modules:** 08 (Networking), 09 (Compose)

## Requirements

Build at least three services:

- **`gateway`** — a lightweight reverse proxy/API gateway (Nginx or a small Express proxy) that routes `/users/*` to the users service and `/orders/*` to the orders service
- **`users-service`** — Express API with its own MongoDB (or reuse one Mongo instance with separate databases)
- **`orders-service`** — Express API with its own MongoDB database, and it calls `users-service` internally to validate a user exists before creating an order

## Acceptance Criteria

- [ ] At least 4 containers: `gateway`, `users-service`, `orders-service`, and database(s)
- [ ] `orders-service` makes an HTTP call to `users-service` using Compose's internal DNS (service name) — demonstrating service-to-service communication
- [ ] `gateway` is the only service exposed to the host (`ports:`); all other services communicate only over internal networks
- [ ] Each microservice has its own `Dockerfile` (multi-stage, non-root)
- [ ] A shared `internal-net` (no `ports:` published) for service-to-service and service-to-database traffic; gateway sits on both `internal-net` and a network with host port mapping
- [ ] Health checks for every service; `gateway` should not route to a service whose container is unhealthy (document how you'd achieve this — e.g., Compose `depends_on: condition: service_healthy`, even if full dynamic health-aware routing requires something like Traefik)
- [ ] A failure scenario test: stop `users-service`, attempt to create an order via `orders-service` — document the failure mode and how the API responds (should be a clean error, not a hang/crash)

## Suggested Architecture

```mermaid
graph TB
    User[Client] --> Gateway[gateway - Nginx - port 8080]
    Gateway -->|/users| Users[users-service]
    Gateway -->|/orders| Orders[orders-service]
    Orders -->|GET /internal/users/:id| Users
    Users --> UsersDB[(users-db)]
    Orders --> OrdersDB[(orders-db)]

    subgraph "internal-net (no published ports)"
        Users
        Orders
        UsersDB
        OrdersDB
    end
    Gateway -.also on internal-net.-> Users
    Gateway -.also on internal-net.-> Orders
```

## Implementation Guide

1. Scaffold `users-service`: `GET /users/:id`, `POST /users`, backed by its own Mongo database
2. Scaffold `orders-service`: `POST /orders` — before creating an order, call `http://users-service:3000/users/:userId`; if 404, return 400 to the client
3. Write `gateway`'s Nginx config (or Express `http-proxy-middleware` config) to route based on path prefix
4. Write `docker-compose.yml` with two networks: `edge-net` (gateway only, published) and `internal-net` (everyone)
5. Add `healthcheck:` to each service's Compose definition and `depends_on: condition: service_healthy` where appropriate
6. Bring up the stack, test the happy path: create a user, then create an order for that user via the gateway
7. Test the failure path: `docker compose stop users-service`, attempt to create an order — capture and document the error response and HTTP status code
8. Write up the architecture, the network topology, and the failure-handling behavior in your README

## Stretch Goals

- Add a message queue (RabbitMQ or Redis pub/sub) so `orders-service` publishes an "order created" event that a third `notifications-service` consumes
- Add retry logic with exponential backoff in `orders-service` for the call to `users-service`
- Replace the Nginx gateway with Traefik and use container labels for dynamic routing — research how Traefik's label-based config compares to static Nginx config
