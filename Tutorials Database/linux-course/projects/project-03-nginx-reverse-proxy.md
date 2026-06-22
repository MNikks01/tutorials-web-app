# Project 3: Configure Nginx Reverse Proxy

## Objective

Replace the ad-hoc `serve` + exposed port 5000 setup from Project 2 with a proper nginx reverse proxy: nginx serves the React build directly and proxies `/api/*` requests to the Express backend, all on standard port 80.

## Prerequisites

- Completed Project 2.
- Module 07 (networking), Module 15 (nginx reverse proxy architecture).

## Step-by-Step Instructions

### 1. Install nginx

```bash
sudo apt update
sudo apt install -y nginx
sudo systemctl enable nginx
sudo systemctl status nginx
```

### 2. Stop the temporary frontend server

```bash
pm2 delete mern-frontend
pm2 save
```

### 3. Bind the API to localhost only (Module 15 security pattern)

Since nginx will be the only public-facing entry point, the API doesn't need to be reachable directly from the internet.

```bash
cd ~/apps/mern-app/backend
nano .env
# PORT=5000 stays the same - express's app.listen(PORT) without a host
# binds to all interfaces by default; we'll restrict access via firewall instead
```

```bash
# Close direct access to port 5000 from outside (Module 13)
sudo ufw delete allow 5000/tcp 2>/dev/null || true
sudo ufw status
```

### 4. Configure nginx

```bash
sudo nano /etc/nginx/sites-available/mern-app
```

```nginx
server {
    listen 80;
    server_name your-server-ip;  # replace with domain in Project 4

    # Serve React build as static files
    root /home/deploy/apps/mern-app/frontend/build;
    index index.html;

    location / {
        try_files $uri /index.html;  # support React Router client-side routing
    }

    # Proxy API requests to Express backend
    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /health {
        proxy_pass http://127.0.0.1:5000/health;
    }
}
```

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/mern-app /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default

# Test config syntax (Module 15)
sudo nginx -t

# Reload (zero-downtime config reload)
sudo systemctl reload nginx
```

### 5. Update the firewall

```bash
sudo ufw allow 'Nginx Full'   # allows 80 and 443
sudo ufw status
```

### 6. Update the React app's API URL

```bash
cd ~/apps/mern-app/frontend
nano .env
# REACT_APP_API_URL=  (leave empty - use relative paths since nginx proxies /api)

# Update fetch calls in src/ to use relative paths: fetch('/api/items')
# Then rebuild
npm run build
```

## Verification

```bash
curl http://your-server-ip/
curl http://your-server-ip/api/items
curl http://your-server-ip/health
```

Open `http://your-server-ip` in a browser — the React app should load AND successfully fetch from the API, all on port 80, with the backend not directly reachable.

```bash
# Confirm port 5000 is NOT reachable externally (run from your local machine)
curl --max-time 3 http://your-server-ip:5000/health
# Should time out or be refused
```

## Troubleshooting

- **502 Bad Gateway**: usually means nginx can't reach the backend — check `pm2 list` (is `mern-api` running?) and `curl http://127.0.0.1:5000/health` from ON the server.
- **React routes return 404 on refresh**: ensure `try_files $uri /index.html;` is present — without it, nginx looks for a literal file matching the React route path and returns 404.
- **`nginx -t` fails**: read the error carefully — usually a missing semicolon or unmatched brace; nginx config errors point to the exact line number.
- **Changes not taking effect**: did you run `sudo systemctl reload nginx` (or `nginx -s reload`) after editing the config? Reload re-reads config without dropping connections (Module 15).

## What You Learned

- nginx as a reverse proxy and static file server (Module 15)
- Reducing attack surface by binding services to localhost and using a single public entry point (Module 13)
- React Router + nginx `try_files` pattern
- Zero-downtime config reloads

**Previous:** [Project 2](./project-02-deploy-mern-app.md) | **Next:** [Project 4 — Deploy SSL with Let's Encrypt](./project-04-ssl-letsencrypt.md)
