# Volumes and Storage Cheatsheet

## Storage types

| Type | Managed by | Use case | Survives `docker compose down`? |
|---|---|---|---|
| **Named volume** | Docker | Database data, persistent app state | Yes (unless `-v`/`--volumes`) |
| **Bind mount** | You (host filesystem) | Source code in dev, config files | N/A — it's a host path |
| **tmpfs** | Docker (in-memory) | Temporary/sensitive data that shouldn't touch disk | No — gone on container stop |
| **Anonymous volume** | Docker (auto-named) | Implicit via `VOLUME` in Dockerfile | Yes, but hard to reference later — avoid |

## Commands

```bash
docker volume create mydata
docker volume ls
docker volume inspect mydata
docker volume rm mydata
docker volume prune                       # remove unused volumes
```

## Using volumes

```bash
# Named volume
docker run -v mydata:/var/lib/postgresql/data postgres

# Bind mount (absolute path required)
docker run -v $(pwd)/src:/app/src myapp

# tmpfs (in-memory, no persistence)
docker run --tmpfs /tmp:size=64m myapp

# Read-only bind mount
docker run -v $(pwd)/config:/etc/myapp/config:ro myapp
```

## Compose syntax

```yaml
services:
  db:
    image: postgres:16
    volumes:
      - dbdata:/var/lib/postgresql/data        # named volume
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro  # bind mount, read-only

volumes:
  dbdata:        # must be declared at top level
```

## Backup and restore (named volume)

```bash
# Backup: tar the volume contents to a file on the host
docker run --rm -v dbdata:/data -v $(pwd):/backup alpine \
  tar czf /backup/dbdata-backup.tar.gz -C /data .

# Restore: extract into a (new or existing) volume
docker run --rm -v dbdata:/data -v $(pwd):/backup alpine \
  sh -c "cd /data && tar xzf /backup/dbdata-backup.tar.gz"
```

## Database-specific dump/restore (preferred for DBs)

```bash
# MongoDB
docker exec <mongo-container> mongodump --out /dump
docker cp <mongo-container>:/dump ./dump
docker cp ./dump <mongo-container>:/dump
docker exec <mongo-container> mongorestore /dump

# Postgres
docker exec <pg-container> pg_dump -U postgres mydb > backup.sql
docker exec -i <pg-container> psql -U postgres mydb < backup.sql
```

## Removing volumes

```bash
docker compose down            # stops containers, KEEPS named volumes
docker compose down -v         # stops containers, REMOVES named volumes (data loss!)
docker volume rm mydata         # remove a specific volume (must not be in use)
```

## Common mistakes

- Using a bind mount for database data directories (permission issues, performance, portability problems) — use named volumes.
- Running `docker compose down -v` in production muscle-memory from local dev — irreversible data loss.
- Forgetting volumes are NOT included in `docker save`/image exports — they're separate from images entirely.
- Storing secrets in bind-mounted config files committed to git.
- Anonymous volumes accumulating via `docker volume prune` neglect — check `docker system df` periodically.
