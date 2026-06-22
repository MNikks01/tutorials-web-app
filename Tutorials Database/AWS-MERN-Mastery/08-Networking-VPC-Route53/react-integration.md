# Module 08: VPC & Route 53 — React Integration

## 1. Environment-Based API URLs

```javascript
// src/config/env.js
// Routes change between environments based on Route 53 DNS setup

const config = {
  development: {
    apiUrl: 'http://localhost:5000',
    cdnUrl: 'http://localhost:5000',
  },
  production: {
    apiUrl: process.env.REACT_APP_API_URL,   // https://api.myapp.com (Route 53 → ALB)
    cdnUrl: process.env.REACT_APP_CDN_URL,  // https://cdn.myapp.com (Route 53 → CloudFront)
  },
};

export default config[process.env.NODE_ENV] || config.development;
```

## 2. Health Check Display Component

```jsx
// src/components/SystemStatus.jsx
import { useEffect, useState } from 'react';
import apiClient from '../api/client';

export default function SystemStatus() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    apiClient.get('/api/health').then(r => setHealth(r.data)).catch(() => {
      setHealth({ status: 'unreachable' });
    });
  }, []);

  if (!health) return null;

  return (
    <div className={`text-xs px-2 py-1 rounded-full ${
      health.status === 'healthy' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
    }`}>
      {health.status === 'healthy' ? '● All systems operational' : '● Service issues detected'}
    </div>
  );
}
```

## 3. API Base URL with Subdomain Strategy

```
Production DNS setup (Route 53):

  myapp.com         → CloudFront → S3 (React build)
  www.myapp.com     → CNAME to myapp.com
  api.myapp.com     → ALB → EC2/ECS (Express)
  cdn.myapp.com     → CloudFront → S3 (uploads/assets)

React .env.production:
  REACT_APP_API_URL=https://api.myapp.com
  REACT_APP_CDN_URL=https://cdn.myapp.com
```

```jsx
// src/api/client.js
import axios from 'axios';

export default axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  withCredentials: true,  // Sends cookies to api.myapp.com from myapp.com (same domain)
  // Note: withCredentials requires CORS to have specific origin (not *)
});
```

## 4. CORS Configuration for Subdomains

```javascript
// backend: middleware/cors.js
const cors = require('cors');

const allowedOrigins = [
  'https://myapp.com',
  'https://www.myapp.com',
  'http://localhost:3000',   // dev
];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked for origin: ${origin}`));
    }
  },
  credentials: true,              // Allow cookies from same-parent-domain origins
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
};

module.exports = cors(corsOptions);
```
