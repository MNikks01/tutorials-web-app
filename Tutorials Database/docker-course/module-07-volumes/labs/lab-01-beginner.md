# Lab 01 (Beginner) — Named Volumes vs No Volume with MongoDB

## Objectives

- Demonstrate data loss without a volume
- Demonstrate persistence with a named volume

## Steps

### Step 1: Run MongoDB WITHOUT a volume

```bash
docker run -d --name mongo-novolume -p 27017:27017 mongo:6
docker exec -it mongo-novolume mongosh --eval '
  db.getSiblingDB("testdb").users.insertOne({name: "Nikhil"})
'
docker exec -it mongo-novolume mongosh --eval '
  db.getSiblingDB("testdb").users.find()
'
```

### Step 2: Remove and recreate

```bash
docker rm -f mongo-novolume
docker run -d --name mongo-novolume -p 27017:27017 mongo:6
docker exec -it mongo-novolume mongosh --eval '
  db.getSiblingDB("testdb").users.find()
'
```

**Expected:** empty result — data is gone.

### Step 3: Run MongoDB WITH a named volume

```bash
docker volume create mongo-data
docker run -d --name mongo-volume -p 27018:27017 -v mongo-data:/data/db mongo:6
docker exec -it mongo-volume mongosh --eval '
  db.getSiblingDB("testdb").users.insertOne({name: "Nikhil"})
'
```

### Step 4: Remove and recreate, reusing the volume

```bash
docker rm -f mongo-volume
docker run -d --name mongo-volume -p 27018:27017 -v mongo-data:/data/db mongo:6
sleep 3
docker exec -it mongo-volume mongosh --eval '
  db.getSiblingDB("testdb").users.find()
'
```

**Expected:** the `Nikhil` document is still there.

### Step 5: Inspect the volume

```bash
docker volume inspect mongo-data
docker volume ls
```

## Expected Output

- Step 2: empty `find()` result (data lost)
- Step 4: `find()` returns `{ name: "Nikhil" }` (data persisted)
- `docker volume inspect` shows `Mountpoint` under `/var/lib/docker/volumes/mongo-data/_data`

## Verification Checklist

- [ ] Confirmed data loss without a volume
- [ ] Confirmed data persistence with a named volume
- [ ] Located the volume's mountpoint via `docker volume inspect`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `mongosh: command not found` | Older mongo image without mongosh | Use `mongo` instead of `mongosh` for `mongo:4` images |
| Connection refused on exec | Mongo still starting | `sleep 3-5` before running queries |

## Cleanup

```bash
docker rm -f mongo-novolume mongo-volume
docker volume rm mongo-data
```
