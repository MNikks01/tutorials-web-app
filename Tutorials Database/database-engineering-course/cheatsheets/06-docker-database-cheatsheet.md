# Docker Database Cheatsheet

## Quick Start Commands
```bash
# PostgreSQL
docker run -d --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 -v pgdata:/var/lib/postgresql/data postgres:16-alpine

# MongoDB
docker run -d --name mongo -p 27017:27017 -v mongodata:/data/db mongo:7

# Redis
docker run -d --name redis -p 6379:6379 -v redisdata:/data redis:7-alpine redis-server --appendonly yes

# Elasticsearch
docker run -d --name es -p 9200:9200 -e discovery.type=single-node -e xpack.security.enabled=false elasticsearch:8.12.0

# MySQL
docker run -d --name mysql -e MYSQL_ROOT_PASSWORD=secret -p 3306:3306 -v mysqldata:/var/lib/mysql mysql:8
```

## Docker Compose Template
```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: myapp
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: pg_isready -U postgres
      interval: 10s
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    volumes: [redisdata:/data]
volumes:
  pgdata:
  redisdata:
```

## Backup/Restore
```bash
# PostgreSQL
docker exec pg pg_dump -U postgres myapp > backup.sql
cat backup.sql | docker exec -i pg psql -U postgres myapp

# MongoDB
docker exec mongo mongodump --out /tmp/backup
docker cp mongo:/tmp/backup ./backup
docker cp ./backup mongo:/tmp/backup
docker exec mongo mongorestore /tmp/backup

# Redis
docker exec redis redis-cli BGSAVE
docker cp redis:/data/dump.rdb ./dump.rdb
```
