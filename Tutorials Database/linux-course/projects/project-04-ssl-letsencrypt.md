# Project 4: Deploy SSL with Let's Encrypt

## Objective

Add HTTPS to the nginx setup from Project 3 using Let's Encrypt's free SSL certificates via `certbot`, with automatic renewal.

## Prerequisites

- Completed Project 3 (nginx reverse proxy working on port 80).
- A registered DOMAIN NAME pointed at your server's IP address (an A record). Let's Encrypt cannot issue certificates for bare IP addresses.
- Module 07 (DNS), Module 13 (security/firewall).

## Step-by-Step Instructions

### 1. Point your domain at the server

Before starting, configure DNS:

```bash
# Verify DNS propagation (Module 07)
dig +short yourdomain.com
nslookup yourdomain.com
# Should return your server's public IP
```

### 2. Update nginx config to use the domain name

```bash
sudo nano /etc/nginx/sites-available/mern-app
```

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;  # changed from IP

    root /home/deploy/apps/mern-app/frontend/build;
    index index.html;

    location / {
        try_files $uri /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /health {
        proxy_pass http://127.0.0.1:5000/health;
    }
}
```

```bash
sudo nginx -t
sudo systemctl reload nginx

# Verify the domain serves the app over HTTP first
curl http://yourdomain.com
```

### 3. Install certbot

```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
```

### 4. Obtain and install the certificate

```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# certbot will:
# 1. Verify domain ownership (HTTP-01 challenge via port 80)
# 2. Obtain the certificate from Let's Encrypt
# 3. Automatically modify the nginx config to add SSL configuration
# 4. Offer to redirect HTTP -> HTTPS (choose YES)
```

### 5. Inspect what certbot changed

```bash
sudo cat /etc/nginx/sites-available/mern-app
```

You'll see certbot added something like:

```nginx
    listen 443 ssl;
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparam.pem;
```

And a new `server` block redirecting HTTP to HTTPS:

```nginx
server {
    if ($host = yourdomain.com) {
        return 301 https://$host$request_uri;
    }
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 404;
}
```

### 6. Verify automatic renewal (Module 09 - cron/systemd timers)

```bash
# certbot installs a systemd timer for renewal automatically
systemctl list-timers | grep certbot

# Test renewal without actually renewing (dry run)
sudo certbot renew --dry-run
```

### 7. Update firewall

```bash
sudo ufw allow 'Nginx Full'   # ensures both 80 (for renewal challenges) and 443 are open
sudo ufw status
```

## Verification

```bash
curl -I https://yourdomain.com
curl -I http://yourdomain.com   # should return 301 redirect to https

# Check certificate details
echo | openssl s_client -connect yourdomain.com:443 -servername yourdomain.com 2>/dev/null | openssl x509 -noout -dates
```

Open `https://yourdomain.com` in a browser — should show a valid padlock/certificate.

## Troubleshooting

- **Certbot fails the HTTP-01 challenge**: ensure port 80 is open (`ufw status`) and DNS has fully propagated (`dig`) — Let's Encrypt's servers must be able to reach `http://yourdomain.com/.well-known/acme-challenge/...`.
- **"Too many certificates already issued" error**: Let's Encrypt has rate limits (5 certs per domain per week) — use the `--staging` flag while testing to avoid hitting production rate limits.
- **Mixed content warnings in browser**: if the React app's `REACT_APP_API_URL` was hardcoded to `http://...`, rebuild with relative paths (Project 3) or `https://`.
- **Renewal fails silently**: check `sudo certbot renew --dry-run` output and `journalctl -u certbot.timer` (Module 11) for errors — common cause is the nginx config being manually edited in a way that breaks certbot's expected structure.

## What You Learned

- TLS/SSL certificate issuance and automatic renewal (extends Module 13)
- nginx SSL termination configuration
- HTTP-to-HTTPS redirects
- DNS verification commands (Module 07)

**Previous:** [Project 3](./project-03-nginx-reverse-proxy.md) | **Next:** [Project 5 — Automated Deployment Script](./project-05-deployment-script.md)
