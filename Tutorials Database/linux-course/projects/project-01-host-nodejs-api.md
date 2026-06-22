# Project 1: Host a Node.js API on Ubuntu Server

## Objective

Take a fresh Ubuntu server and run a simple Node.js Express API on it, accessible from the internet, kept alive with PM2 and surviving reboots.

## Prerequisites

- A fresh Ubuntu 22.04 server/VM with SSH access (Module 12).
- Basic familiarity with Modules 01-06 and 09-10.

## Step-by-Step Instructions

### 1. Initial server setup

```bash
ssh ubuntu@your-server-ip

# Update package lists and upgrade (Module 08)
sudo apt update && sudo apt upgrade -y

# Create a non-root user for app management (Module 05)
sudo adduser deploy
sudo usermod -aG sudo deploy

# Switch to the new user
su - deploy
```

### 2. Install Node.js (Module 08)

```bash
# Install Node.js 18 via NodeSource
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

node --version
npm --version
```

### 3. Create the API

```bash
mkdir -p ~/apps/my-api && cd ~/apps/my-api
npm init -y
npm install express

cat > server.js << 'EOF'
const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.json({ message: 'Hello from Ubuntu Server!' }));
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

// Graceful shutdown (Module 15)
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => process.exit(0));
});
EOF

# Test it runs
node server.js
# Ctrl+C to stop
```

### 4. Run with PM2 (Module 15)

```bash
sudo npm install -g pm2

cd ~/apps/my-api
pm2 start server.js --name my-api

# Verify
pm2 list
curl http://localhost:3000/health

# Configure PM2 to start on boot (Module 10 - systemd integration)
pm2 startup
# Run the command it outputs (will involve sudo)
pm2 save
```

### 5. Open the firewall (Module 13)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 3000/tcp
sudo ufw enable
sudo ufw status
```

### 6. Test from outside

```bash
# From your local machine
curl http://your-server-ip:3000/
curl http://your-server-ip:3000/health
```

## Verification

- `pm2 list` shows `my-api` as `online`.
- `curl http://your-server-ip:3000/health` returns JSON with `status: ok`.
- Reboot the server (`sudo reboot`), wait, SSH back in, and confirm `pm2 list` shows the app running again WITHOUT manual intervention.

## Troubleshooting

- **Connection refused from outside**: check `ufw status` (port 3000 open?) and that the app is listening on `0.0.0.0` not `127.0.0.1` (Express's default `app.listen(PORT)` listens on all interfaces).
- **PM2 doesn't survive reboot**: re-run `pm2 startup` and make sure you ran the EXACT command it printed (it's user/path-specific), then `pm2 save` again.
- **`node: command not found` after switching users**: Node installed via NodeSource should be in `/usr/bin` and available system-wide; if not, check `which node` and your `PATH`.

## What You Learned

- Server setup and user management (Modules 02, 05)
- Package installation (Module 08)
- Process management with PM2 and systemd integration (Modules 06, 10, 15)
- Firewall configuration (Module 13)
- Foundational deployment pattern used in all later projects

**Next:** [Project 2 — Deploy a MERN App on Linux](./project-02-deploy-mern-app.md)
