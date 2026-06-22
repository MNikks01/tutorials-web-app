# Module 07 — Volumes

## Folder Structure

```
module-07-volumes/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Containers are ephemeral by design — but your data (MongoDB databases, uploaded files, logs) usually isn't. This module covers how Docker handles persistent storage: **named volumes**, **bind mounts**, and **tmpfs mounts**, with MongoDB as the running example.

---

## 2. Why This Topic Exists

Recall from Module 03: a container's writable layer lives in OverlayFS's `upperdir` and is deleted with the container. If MongoDB stored its data files there, every `docker rm` would destroy your database. Volumes exist to **decouple data lifecycle from container lifecycle**.

---

## 3. Problem It Solves

- "I removed my container and lost my database" → use a named volume for `/data/db`
- "I want to share config files from my host into the container" → bind mount
- "I need a temporary, in-memory scratch space that never touches disk" → tmpfs
- "I need to back up my database data independent of the container" → volumes are just directories on the host, easy to back up

---

## 4. Internal Architecture

```mermaid
graph TB
    subgraph "Container Filesystem (merged view)"
        Root["/"]
        DataDB["/data/db (MongoDB data dir)"]
    end
    subgraph "Host Filesystem"
        VolDir["/var/lib/docker/volumes/mongo-data/_data"]
        BindDir["/Users/nikhil/project/config (bind mount source)"]
        Tmpfs["tmpfs (RAM only, not on disk)"]
    end
    DataDB -->|"named volume mount"| VolDir
    Root -->|"bind mount"| BindDir
    Root -->|"tmpfs mount"| Tmpfs
```

| Type | Managed by | Location | Survives `docker rm`? | Use case |
|---|---|---|---|---|
| **Named volume** | Docker | `/var/lib/docker/volumes/<name>/_data` | Yes | Database data, persistent app state |
| **Bind mount** | You (host paths) | Anywhere on host | Yes (it's just a host directory) | Source code during dev, config files |
| **tmpfs** | Docker (kernel RAM) | RAM only, never written to disk | No (cleared on container stop) | Sensitive temp data, performance-critical scratch space |

---

## 5. Named Volumes

**Purpose:** Docker-managed persistent storage, decoupled from any specific host path, portable across hosts (with appropriate volume drivers for remote storage).

**Syntax:**
```bash
docker volume create <name>
docker volume ls
docker volume inspect <name>
docker volume rm <name>
docker run -v <name>:/path/in/container ...
docker run --mount type=volume,source=<name>,target=/path ...
```

**MongoDB example:**
```bash
docker volume create mongo-data
docker run -d --name mongo \
  -v mongo-data:/data/db \
  -p 27017:27017 \
  mongo:6
```

Even if you `docker rm -f mongo` and start a new container with the same volume, your data persists:

```bash
docker rm -f mongo
docker run -d --name mongo2 -v mongo-data:/data/db -p 27017:27017 mongo:6
```

---

## 6. Bind Mounts

**Purpose:** Mount a specific host path into the container — both sides see live changes.

**Syntax:**
```bash
docker run -v /host/path:/container/path ...
docker run -v "$(pwd)":/app ...
docker run --mount type=bind,source="$(pwd)",target=/app ...
```

**Use cases:**
```bash
# Live-reload development (Module 02 recap)
docker run -v "$(pwd)":/app -w /app -p 3000:3000 node:18-alpine npm run dev

# Mount a read-only config file
docker run -v "$(pwd)/nginx.conf":/etc/nginx/nginx.conf:ro nginx
```

**`-v` vs `--mount`:**
- `-v`/`--volume`: shorter syntax, creates the host path if it doesn't exist (can mask typos as new empty directories — dangerous)
- `--mount`: more verbose, explicit, fails loudly if the source doesn't exist — **preferred for production/scripts**

---

## 7. tmpfs Mounts

**Purpose:** Mount an in-memory filesystem — fast, and contents never persist to disk (cleared when container stops).

**Syntax:**
```bash
docker run --tmpfs /app/cache:rw,size=100m ...
docker run --mount type=tmpfs,destination=/app/cache,tmpfs-size=104857600 ...
```

**Use cases:**
- Storing session tokens or temporary credentials that should never hit disk
- High-throughput temp file processing (e.g., image resizing scratch space)

```bash
docker run -d --name secure-app \
  --tmpfs /app/tmp:rw,noexec,nosuid,size=64m \
  myapp:1.0
```

---

## 8. Data Persistence Patterns with MongoDB

### 8.1 Basic persistence

```bash
docker volume create mongo-data
docker run -d --name mongo \
  -v mongo-data:/data/db \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=secret \
  -p 27017:27017 \
  mongo:6
```

### 8.2 Separate volumes for data and config

```bash
docker volume create mongo-data
docker volume create mongo-config
docker run -d --name mongo \
  -v mongo-data:/data/db \
  -v mongo-config:/data/configdb \
  mongo:6
```

### 8.3 Bind mount for init scripts

```bash
docker run -d --name mongo \
  -v mongo-data:/data/db \
  -v "$(pwd)/init-scripts":/docker-entrypoint-initdb.d:ro \
  mongo:6
```

`init-scripts/init.js` runs once on first container startup (when `/data/db` is empty) — useful for seeding initial collections/users.

---

## 9. Backup Strategies

### 9.1 `mongodump`/`mongorestore` via `docker exec`

```bash
docker exec mongo mongodump --out /tmp/backup
docker cp mongo:/tmp/backup ./mongo-backup-$(date +%F)
```

### 9.2 Volume backup via a temporary container (filesystem-level)

```bash
docker run --rm \
  -v mongo-data:/data/db:ro \
  -v "$(pwd)":/backup \
  alpine \
  tar czf /backup/mongo-data-$(date +%F).tar.gz -C /data/db .
```

### 9.3 Restore from a tarball backup

```bash
docker volume create mongo-data-restored
docker run --rm \
  -v mongo-data-restored:/data/db \
  -v "$(pwd)":/backup \
  alpine \
  sh -c "cd /data/db && tar xzf /backup/mongo-data-2026-06-11.tar.gz"
```

### 9.4 Production approach

In production, prefer:
- Managed databases (MongoDB Atlas, AWS DocumentDB, RDS) where the cloud provider handles backups, OR
- If self-hosting on EC2/EKS, use EBS snapshot automation on the volume's underlying disk, combined with periodic `mongodump` for logical backups

---

## 10. Real-World Use Cases

- A local dev Compose stack uses named volumes for MongoDB and Redis so `docker compose down && docker compose up` doesn't wipe data, but `docker compose down -v` does (for a clean slate)
- CI test suites use tmpfs-backed Postgres/Mongo containers for speed (no disk I/O) since test data is throwaway

---

## 11. Production Use Cases

- Stateful services in Kubernetes use `PersistentVolumeClaims` (PVCs) backed by cloud disks (EBS, GCE PD) — conceptually the same idea as Docker named volumes, but cluster-aware
- File upload services mount a volume (or, more commonly in cloud-native setups, write directly to S3) instead of the container's writable layer
- Log files written to a shared volume that a separate log-shipping sidecar container tails and forwards (Module 14)

---

## 12. Common Mistakes

1. Storing database files in the container's writable layer (no volume) — data loss on container removal
2. Using bind mounts for production database storage with inconsistent host paths across deployment targets
3. Forgetting `docker compose down -v` removes volumes — accidentally wiping "persistent" dev databases
4. Mounting the entire project directory (`-v $(pwd):/app`) in production images — unnecessary and can leak host files
5. Not setting `:ro` (read-only) on mounts that don't need write access (e.g., config files, init scripts)

---

## 13. Best Practices

- Use **named volumes** for database data directories
- Use **bind mounts** for local development source code and read-only configs
- Use **tmpfs** for sensitive or high-churn temporary data
- Always back up volumes before destructive operations (`docker compose down -v`, `docker volume rm`)
- Use `--mount` syntax in scripts/Compose for clarity and safety

---

## 14. Security Considerations

- Bind-mounting sensitive host paths (`/`, `/etc`, `/var/run/docker.sock`) into a container can grant the container (and anything that compromises it) access to the host — `/var/run/docker.sock` mounts in particular grant root-equivalent control over the host via the Docker API
- Use `:ro` wherever write access isn't needed
- Volume data is **not encrypted at rest by default** — for sensitive data, use encrypted host filesystems (LUKS) or cloud-provider-encrypted volumes (EBS encryption)

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Named volumes vs no volume with MongoDB
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Bind mounts for live development + read-only config
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Backup and restore a MongoDB volume

---

## 16. Assignments

1. Run MongoDB without a volume, insert data, remove the container, start a new one — confirm data loss. Repeat with a named volume and confirm persistence.
2. Explain the difference between `-v host_path:/container/path` and `-v volume_name:/container/path` — how does Docker tell them apart?
3. Write a backup script (bash) that backs up a named volume to a timestamped tarball and uploads it to S3 (pseudo-code for the S3 part is fine).
4. Design a volume strategy for a MERN app with: MongoDB data, Redis cache (does it need persistence?), and user-uploaded images. Justify each choice.

---

## 17. Interview Questions

**Q1: What's the difference between a named volume and a bind mount?**
> A named volume is managed entirely by Docker, stored under `/var/lib/docker/volumes/`, and referenced by name — portable and decoupled from host filesystem layout. A bind mount maps a specific host path directly into the container — useful for development but ties the container to that host's filesystem structure.

**Q2: Why shouldn't a database store its data in a container's writable layer?**
> The writable layer is deleted when the container is removed (it's part of OverlayFS's per-container `upperdir`). Database data must persist independently of the container lifecycle — hence named volumes (or bind mounts to durable storage).

**Q3: When would you use tmpfs instead of a volume?**
> When data is sensitive (shouldn't touch disk) or purely transient/performance-critical (e.g., temp files during processing) and doesn't need to survive container restarts.

**Q4: How do you back up data in a Docker named volume?**
> Run a temporary container that mounts the volume (read-only) alongside a host directory, and use `tar` to archive the volume's contents to the host — or use database-native tools (`mongodump`) via `docker exec` + `docker cp`.

**Q5: Why is mounting `/var/run/docker.sock` into a container a security risk?**
> It gives the container full access to the Docker daemon's API — effectively root access to the host, since the container could create new privileged containers, mount the host filesystem, etc.

---

## Advanced Concepts

- **Volume drivers**: plugins enabling volumes backed by NFS, EBS, Azure Files, etc. (`docker volume create -d <driver>`)
- **Volume `--volumes-from`**: share volumes between containers (legacy pattern, mostly superseded by Compose/K8s shared volumes)
- **`docker run --read-only` + tmpfs for `/tmp`**: hardened containers with an immutable root filesystem and only specific writable tmpfs mounts

---

## Summary

- Named volumes for persistent data (databases), bind mounts for development, tmpfs for sensitive/temporary data
- Volumes decouple data lifecycle from container lifecycle — central to the "containers are disposable" philosophy
- MongoDB's `/data/db` must always be on a volume in any non-throwaway setup
- Backup strategies: `mongodump`+`docker cp`, or filesystem-level tarball via a temporary container

**Next:** [Module 08 — Networking](../module-08-networking/README.md) — bridge, host, overlay networks, DNS, and port mapping.
