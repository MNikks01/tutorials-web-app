# Lab 01 (Beginner) — Install Docker & Run Your First Containers

## Objectives

- Verify Docker is installed and working
- Run containers in foreground and background
- Observe that containers are isolated processes

## Prerequisites

- Docker Desktop (Mac/Windows) or Docker Engine (Linux) installed

## Steps

### Step 1: Verify installation

```bash
docker --version
docker info
```

### Step 2: Run your first container

```bash
docker run hello-world
```

**Expected output:** A message starting with `Hello from Docker!` explaining the steps Docker just performed (pulled image, created container, ran it, container exited).

### Step 3: Run an interactive Ubuntu container

```bash
docker run -it ubuntu bash
```

Inside the container:

```bash
cat /etc/os-release
ps aux
hostname
exit
```

### Step 4: Compare with your host machine

On your host (outside the container), run the same commands:

```bash
cat /etc/os-release   # (or `sw_vers` on macOS)
ps aux
hostname
```

### Step 5: Run nginx in the background

```bash
docker run -d --name my-nginx -p 8080:80 nginx
```

Open `http://localhost:8080` in your browser.

### Step 6: List and stop

```bash
docker ps
docker stop my-nginx
docker rm my-nginx
```

## Expected Output

- `hello-world` prints a success message
- Inside Ubuntu container, `/etc/os-release` shows `Ubuntu`, while your host may show macOS/Windows/different Linux distro
- `ps aux` inside the container shows only container processes (very few), while your host shows hundreds
- `hostname` inside the container is a random hex ID (e.g., `a1b2c3d4e5f6`), different from your machine's hostname
- nginx welcome page loads at `localhost:8080`

## Verification Checklist

- [ ] `docker --version` returns a version number
- [ ] `hello-world` container ran successfully
- [ ] Ubuntu container's `/etc/os-release` differs from host OS
- [ ] `ps aux` inside container shows a minimal process list (proof of PID namespace isolation)
- [ ] nginx is reachable on `localhost:8080`
- [ ] `docker ps -a` shows the stopped/removed containers appropriately

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker: command not found` | Docker not installed or not in PATH | Reinstall Docker Desktop / Engine, restart terminal |
| `Cannot connect to the Docker daemon` | Docker daemon not running | Start Docker Desktop, or `sudo systemctl start docker` on Linux |
| `port is already allocated` on `-p 8080:80` | Port 8080 already in use | Use a different host port, e.g. `-p 8081:80` |
| `permission denied` on Linux | User not in `docker` group | `sudo usermod -aG docker $USER` then log out/in |
