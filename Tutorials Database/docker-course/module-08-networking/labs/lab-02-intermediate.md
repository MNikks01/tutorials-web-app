# Lab 02 (Intermediate) — DNS Resolution, iptables NAT, and Network Isolation

## Objectives

- Inspect Docker's embedded DNS server from inside a container
- Inspect the iptables DNAT rule created by `-p`
- Demonstrate that containers on different networks cannot resolve each other

## Prerequisites

- Linux host (or Docker Desktop with a way to access the VM, e.g. `docker run --privileged --pid=host ...` for iptables inspection — note this step may not work identically on Mac/Windows)

## Steps

### Step 1: Create two networks and containers

```bash
docker network create net-a
docker network create net-b

docker run -d --name app-a --network net-a nginx
docker run -d --name app-b --network net-b nginx
docker run -d --name app-both --network net-a nginx
docker network connect net-b app-both
```

### Step 2: Inspect embedded DNS

```bash
docker exec app-a cat /etc/resolv.conf
docker exec app-a getent hosts app-a
```

**Expected:** `nameserver 127.0.0.11` in `resolv.conf`.

### Step 3: Test resolution across networks

```bash
docker exec app-a getent hosts app-b   # should FAIL
docker exec app-both getent hosts app-a  # should SUCCEED
docker exec app-both getent hosts app-b  # should SUCCEED
```

### Step 4: Inspect the bridge networks

```bash
docker network inspect net-a --format '{{json .Containers}}' | python3 -m json.tool
docker network inspect net-b --format '{{json .Containers}}' | python3 -m json.tool
```

### Step 5: Inspect iptables DNAT rules (Linux host)

```bash
docker run -d --name web -p 8080:80 nginx
sudo iptables -t nat -L DOCKER -n
```

**Expected:** a line similar to:
```
DNAT  tcp  --  0.0.0.0/0  0.0.0.0/0  tcp dpt:8080 to:172.x.x.x:80
```

## Expected Output

- Step 2: `resolv.conf` shows `127.0.0.11`
- Step 3: `app-a` cannot resolve `app-b`; `app-both` resolves both
- Step 5: DNAT rule mapping host port 8080 → container's bridge IP:80

## Verification Checklist

- [ ] Confirmed embedded DNS at `127.0.0.11`
- [ ] Confirmed cross-network name resolution fails without explicit `network connect`
- [ ] Confirmed `app-both` (connected to both networks) can resolve containers on both
- [ ] Located the DNAT rule for the published port

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `getent hosts` returns nothing for any name (even same network) | `getent`/`nsswitch` not installed in minimal image | Use `nginx` (Debian-based) as in this lab, or `docker exec ... nslookup <name>` if available |
| `iptables: command not found` / permission denied | Docker Desktop VM, not direct Linux host | Run `docker run --rm --net=host --privileged --pid=host justincormack/nsenter1 iptables -t nat -L DOCKER -n` to enter the VM's namespace, or skip on Mac/Windows and note the concept |

## Cleanup

```bash
docker rm -f app-a app-b app-both web
docker network rm net-a net-b
```
