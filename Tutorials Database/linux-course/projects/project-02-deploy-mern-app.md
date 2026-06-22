# Project 2: Deploy a MERN App on Linux

## Objective

Extend Project 1 into a full MERN stack deployment: MongoDB installed locally, an Express/Node API connecting to it, and a React frontend built and served as static files.

## Prerequisites

- Completed Project 1 (Node.js + PM2 working).
- Modules 03 (file operations), 05 (permissions), 14 (storage), 15 (Linux for Node.js).

## Step-by-Step Instructions

### 1. Install MongoDB (Module 08)

```bash
# Import MongoDB GPG key and repo
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

sudo apt update
sudo apt install -y mongodb-org

# Start and enable MongoDB (Module 10)
sudo systemctl start mongod
sudo systemctl enable mongod
sudo systemctl status mongod
```

### 2. Secure MongoDB (Module 13)

```bash
# Connect and create an admin user
mongosh

# Inside mongosh:
use admin
db.createUser({
  user: "admin",
  pwd: "CHANGE_THIS_PASSWORD",
  roles: [{ role: "userAdminAnyDatabase", db: "admin" }]
})
exit
```

```bash
# Enable authentication
sudo nano /etc/mongod.conf
# Add:
# security:
#   authorization: enabled

sudo systemctl restart mongod

# MongoDB should only listen on 127.0.0.1 by default - verify
sudo ss -tlnp | grep mongo
```

### 3. Build the backend API

```bash
mkdir -p ~/apps/mern-app/backend && cd ~/apps/mern-app/backend
npm init -y
npm install express mongoose dotenv cors

cat > .env << 'EOF'
PORT=5000
MONGO_URI=mongodb://admin:CHANGE_THIS_PASSWORD@127.0.0.1:27017/mernapp?authSource=admin
EOF

# Ensure .env is never committed (Module 15)
echo ".env" > .gitignore
echo "node_modules/" >> .gitignore

cat > server.js << 'EOF'
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const ItemSchema = new mongoose.Schema({ name: String, createdAt: { type: Date, default: Date.now } });
const Item = mongoose.model('Item', ItemSchema);

app.get('/api/items', async (req, res) => {
  const items = await Item.find().sort({ createdAt: -1 });
  res.json(items);
});

app.post('/api/items', async (req, res) => {
  const item = await Item.create({ name: req.body.name });
  res.status(201).json(item);
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    const server = app.listen(process.env.PORT, () => console.log(`API on :${process.env.PORT}`));
    process.on('SIGTERM', () => server.close(() => mongoose.connection.close(false, () => process.exit(0))));
  })
  .catch(err => { console.error('MongoDB connection failed:', err); process.exit(1); });
EOF

pm2 start server.js --name mern-api
pm2 save
```

### 4. Build the React frontend

```bash
cd ~/apps/mern-app
npx create-react-app frontend
cd frontend

# Point API calls to the backend (for now, same server)
cat > .env << 'EOF'
REACT_APP_API_URL=http://your-server-ip:5000
EOF

# Build for production (Module 16 will containerize this later)
npm run build

# The build/ directory now contains static files
ls build/
```

### 5. Serve the frontend (temporary - Project 3 replaces this with nginx)

```bash
sudo npm install -g serve
pm2 start "serve -s build -l 3000" --name mern-frontend
pm2 save
```

## Verification

```bash
# API
curl http://localhost:5000/health
curl -X POST http://localhost:5000/api/items -H "Content-Type: application/json" -d '{"name":"test item"}'
curl http://localhost:5000/api/items

# Frontend
curl -I http://localhost:3000
```

Open `http://your-server-ip:3000` in a browser — you should see the React app.

## Troubleshooting

- **Mongoose connection errors**: verify `mongod` is running (`systemctl status mongod`) and the connection string credentials match what you created with `db.createUser`.
- **CORS errors in browser**: confirm the `cors` middleware is applied and `REACT_APP_API_URL` matches your server's actual address.
- **`create-react-app` slow/fails on small instances**: building React apps is memory-intensive — a `t2.micro`/1GB RAM instance may need a swap file (`fdallocate`/`mkswap`, Module 14) to avoid OOM during `npm run build`.

## What You Learned

- Installing and securing a database service (Modules 08, 13)
- Environment variable management for multi-service apps (Module 15)
- Running multiple PM2-managed processes on one server
- Foundation for the reverse proxy setup in Project 3

**Previous:** [Project 1](./project-01-host-nodejs-api.md) | **Next:** [Project 3 — Configure Nginx Reverse Proxy](./project-03-nginx-reverse-proxy.md)
