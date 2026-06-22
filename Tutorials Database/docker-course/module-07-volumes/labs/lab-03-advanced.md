# Lab 03 (Advanced) — Backup and Restore a MongoDB Volume

## Objectives

- Perform a logical backup (`mongodump`) and a filesystem-level backup
- Restore both ways into a fresh volume
- Compare trade-offs

## Steps

### Step 1: Set up MongoDB with data

```bash
docker volume create mongo-prod-data
docker run -d --name mongo-prod -v mongo-prod-data:/data/db -p 27017:27017 mongo:6
sleep 3
docker exec mongo-prod mongosh --eval '
  db.getSiblingDB("shop").products.insertMany([
    {name: "Laptop", price: 999},
    {name: "Mouse", price: 25}
  ])
'
```

### Step 2: Logical backup with mongodump

```bash
docker exec mongo-prod mongodump --db shop --out /tmp/backup
docker cp mongo-prod:/tmp/backup ./mongo-logical-backup
ls mongo-logical-backup/shop
```

### Step 3: Filesystem-level backup of the volume

```bash
docker run --rm \
  -v mongo-prod-data:/data/db:ro \
  -v "$(pwd)":/backup \
  alpine \
  tar czf /backup/mongo-fs-backup.tar.gz -C /data/db .
ls -lh mongo-fs-backup.tar.gz
```

### Step 4: Simulate disaster — remove everything

```bash
docker rm -f mongo-prod
docker volume rm mongo-prod-data
```

### Step 5a: Restore via filesystem backup (full data dir restore)

```bash
docker volume create mongo-restored-fs
docker run --rm \
  -v mongo-restored-fs:/data/db \
  -v "$(pwd)":/backup \
  alpine \
  sh -c "cd /data/db && tar xzf /backup/mongo-fs-backup.tar.gz"

docker run -d --name mongo-restored-fs -v mongo-restored-fs:/data/db -p 27018:27017 mongo:6
sleep 3
docker exec mongo-restored-fs mongosh --eval 'db.getSiblingDB("shop").products.find()'
```

### Step 5b: Restore via mongorestore (logical, into a fresh empty volume)

```bash
docker volume create mongo-restored-logical
docker run -d --name mongo-restored-logical -v mongo-restored-logical:/data/db -p 27019:27017 mongo:6
sleep 3
docker cp ./mongo-logical-backup/shop mongo-restored-logical:/tmp/shop
docker exec mongo-restored-logical mongorestore --db shop /tmp/shop
docker exec mongo-restored-logical mongosh --eval 'db.getSiblingDB("shop").products.find()'
```

## Expected Output

- Step 1: 2 documents inserted into `shop.products`
- Step 2: `mongo-logical-backup/shop/` contains `.bson` and `.json` metadata files
- Step 3: `mongo-fs-backup.tar.gz` created, several MB in size
- Step 5a & 5b: both restored databases show the same 2 products

## Verification Checklist

- [ ] Both backup methods completed without errors
- [ ] Both restore methods recover the original 2 documents
- [ ] Understand that filesystem backup restores the ENTIRE data directory (all DBs), while `mongodump`/`mongorestore` is per-database/collection and works across MongoDB versions

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `tar: file changed as we read it` warning during fs backup | MongoDB still writing while backup runs | For production, stop writes (or use `mongodump` for hot backups, or filesystem snapshots with proper locking via `db.fsyncLock()`) |
| `mongorestore` fails with version mismatch | Restoring fs backup across different MongoDB major versions can break (binary format differences) | Prefer `mongodump`/`mongorestore` for cross-version migrations; fs backup only for same-version disaster recovery |

## Cleanup

```bash
docker rm -f mongo-restored-fs mongo-restored-logical
docker volume rm mongo-restored-fs mongo-restored-logical
rm -rf mongo-logical-backup mongo-fs-backup.tar.gz
```

## Why This Matters

In production, you'll be asked: "How do we back up the database?" and "How do we recover from a corrupted volume?" This lab gives you both the **logical** (portable, version-tolerant, selective) and **filesystem** (fast, full, version-sensitive) approaches — and the judgment to pick the right one.
