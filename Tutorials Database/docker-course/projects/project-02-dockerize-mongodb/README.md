# Project 02 — Dockerize MongoDB with Persistence

## Overview

Run MongoDB in a container correctly: named volumes for data persistence, an init script that creates a database/user, environment-based credentials, and a backup/restore workflow. This project is small but covers volume and data-safety concepts that trip up engineers in production.

**Primary Modules:** 06 (Dockerfile), 07 (Volumes)

## Requirements

- A MongoDB container (use the official `mongo` image — you don't need to build your own)
- A named volume for `/data/db`
- An initialization script (`docker-entrypoint-initdb.d`) that creates a database and an application user with limited privileges
- A backup script using `mongodump` and a restore script using `mongorestore`, both run via `docker exec` or a separate one-off container

## Acceptance Criteria

- [ ] `docker run` (or Compose) command using a **named volume**, not a bind mount, for `/data/db`
- [ ] Root credentials supplied via environment variables (`MONGO_INITDB_ROOT_USERNAME`/`PASSWORD`) — never hardcoded
- [ ] Init script creates an application-specific database and a user scoped to only that database (least privilege)
- [ ] Data survives `docker rm` of the container (prove it: write data, remove container, recreate, data still there)
- [ ] Backup script produces a `.gz` archive via `mongodump --archive --gzip`
- [ ] Restore script restores from that archive into a **fresh** container, and you verify the data is present
- [ ] README documents the volume name, backup/restore commands, and a warning about NOT using bind mounts for production databases (Module 07 lesson)

## Suggested Architecture

```mermaid
graph TB
    subgraph "Persistent"
        Vol[(Named Volume:<br/>project02-mongo-data)]
    end
    Container1[mongo container - run 1] --> Vol
    Container1 -.removed.-> X[ ]
    Container2[mongo container - run 2 - fresh] --> Vol
    Backup[Backup container - mongodump] --> Vol
    Backup --> Archive[backup.archive.gz]
    Archive --> Restore[Restore container - mongorestore]
    Restore --> Vol2[(New volume - verification)]
```

## Implementation Guide

1. Create the named volume: `docker volume create project02-mongo-data`
2. Write `init-mongo.js` (placed in a directory mounted to `/docker-entrypoint-initdb.d`) that runs `db.createUser({...})` scoped to an `appdb` database
3. Run MongoDB:
   ```bash
   docker run -d --name project02-mongo \
     -e MONGO_INITDB_ROOT_USERNAME=admin \
     -e MONGO_INITDB_ROOT_PASSWORD=changeme \
     -v project02-mongo-data:/data/db \
     -v $(pwd)/init-mongo.js:/docker-entrypoint-initdb.d/init-mongo.js:ro \
     -p 27017:27017 mongo:6
   ```
4. Connect with `mongosh` and insert test documents into `appdb`
5. **Prove persistence**: `docker rm -f project02-mongo`, re-run the same `docker run` command (volume already exists, init script won't re-run on existing volume — that's expected and worth explaining in your README), confirm data is intact
6. **Backup**: run a one-off container sharing the volume:
   ```bash
   docker run --rm -v project02-mongo-data:/data/db -v $(pwd)/backups:/backup mongo:6 \
     mongodump --archive=/backup/appdb.gz --gzip --db appdb
   ```
7. **Restore into a fresh volume**:
   ```bash
   docker volume create project02-mongo-data-restored
   docker run --rm -v project02-mongo-data-restored:/data/db -v $(pwd)/backups:/backup mongo:6 \
     mongod --fork --logpath /var/log/mongod.log && \
     mongorestore --archive=/backup/appdb.gz --gzip
   ```
8. Verify the restored volume has the same data by running a new container against it

## Stretch Goals

- Schedule automated backups via a `cron`-based sidecar container
- Encrypt backup archives before storing them
- Write the backup/restore process as a Docker Compose `profile` (so it doesn't run by default with `docker compose up`)
