# Module 08: VPC & Route 53 — Node.js Examples

## 1. Route 53 Health Check Endpoint

```javascript
// routes/health.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

/**
 * Health endpoint for Route 53 health checks, load balancers, and monitoring.
 * Returns 200 when healthy, 503 when degraded.
 *
 * Route 53 health checks call this every 30 seconds.
 * ALB target groups call this to decide which instances to route to.
 */
router.get('/', async (req, res) => {
  const checks = {};
  let healthy = true;

  // MongoDB connectivity check
  try {
    await mongoose.connection.db.admin().ping();
    checks.mongodb = 'ok';
  } catch {
    checks.mongodb = 'error';
    healthy = false;
  }

  // Memory check
  const used = process.memoryUsage();
  const heapPercent = (used.heapUsed / used.heapTotal) * 100;
  if (heapPercent > 90) {
    checks.memory = 'high';
    healthy = false;
  } else {
    checks.memory = `${Math.round(heapPercent)}%`;
  }

  checks.uptime = `${Math.round(process.uptime())}s`;
  checks.region = process.env.AWS_REGION || 'local';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    services: checks,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
```

## 2. VPC Metadata (IMDSv2)

```javascript
// services/ec2Metadata.js
const http = require('http');

/**
 * Fetch EC2 instance metadata via IMDSv2 (token-based, required on newer instances).
 * Useful for logging the instance ID, AZ, and region in your app.
 */
async function getMetadataToken() {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '169.254.169.254',
      path: '/latest/api/token',
      method: 'PUT',
      headers: { 'X-aws-ec2-metadata-token-ttl-seconds': '21600' },
      timeout: 1000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Metadata token request timed out')); });
    req.end();
  });
}

async function getInstanceMetadata() {
  // Not on EC2? Return local defaults
  if (process.env.NODE_ENV !== 'production') {
    return {
      instanceId: 'local',
      availabilityZone: 'local',
      region: process.env.AWS_REGION || 'us-east-1',
      privateIp: '127.0.0.1',
    };
  }

  try {
    const token = await getMetadataToken();

    const fetchMeta = (path) => new Promise((resolve, reject) => {
      const req = http.request({
        hostname: '169.254.169.254',
        path: `/latest/meta-data/${path}`,
        headers: { 'X-aws-ec2-metadata-token': token },
        timeout: 1000,
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(data));
      });
      req.on('error', reject);
      req.end();
    });

    const [instanceId, az, privateIp] = await Promise.all([
      fetchMeta('instance-id'),
      fetchMeta('placement/availability-zone'),
      fetchMeta('local-ipv4'),
    ]);

    return {
      instanceId,
      availabilityZone: az,
      region: az.slice(0, -1), // us-east-1a → us-east-1
      privateIp,
    };
  } catch {
    return { instanceId: 'unknown', availabilityZone: 'unknown', region: 'unknown', privateIp: 'unknown' };
  }
}

let cachedMetadata = null;

async function getEC2Info() {
  if (!cachedMetadata) {
    cachedMetadata = await getInstanceMetadata();
  }
  return cachedMetadata;
}

module.exports = { getEC2Info };
```

## 3. Internal Service Discovery (within VPC)

```javascript
// services/serviceDiscovery.js
// When running multiple microservices within a VPC,
// use Route 53 private hosted zones for service-to-service communication.

const { Route53Client, ListResourceRecordSetsCommand } = require('@aws-sdk/client-route-53');

/**
 * In a VPC with private hosted zone, services can call each other
 * using internal DNS names instead of hardcoded IPs.
 *
 * Example: instead of http://10.0.10.45:3000, use http://auth-service.internal:3000
 * Route 53 resolves auth-service.internal to the current private IP.
 */

// service-to-service call within VPC
const internalClient = axios.create({
  baseURL: 'http://auth-service.internal:5001',  // Private hosted zone DNS
  timeout: 5000,
  headers: { 'X-Internal-Service': 'mern-app' },
});

// Health check endpoint includes region for debugging multi-AZ issues
router.get('/health/detailed', async (req, res) => {
  const { getEC2Info } = require('./ec2Metadata');
  const ec2 = await getEC2Info();

  res.json({
    status: 'ok',
    instance: ec2.instanceId,
    az: ec2.availabilityZone,  // Helps debug when requests hit different AZs
    region: ec2.region,
    pid: process.pid,
    uptime: process.uptime(),
  });
});
```

## 4. Express Trust Proxy for ALB

```javascript
// server.js — critical for correct IP logging behind ALB
const app = express();

// Trust first proxy (ALB sets X-Forwarded-For header)
// Without this, req.ip returns ALB's internal IP (10.x.x.x), not client IP
app.set('trust proxy', 1);

// Verify the setting works
app.get('/api/my-ip', (req, res) => {
  res.json({
    ip: req.ip,                              // Client IP (via X-Forwarded-For)
    forwarded: req.headers['x-forwarded-for'], // Raw header from ALB
    proto: req.protocol,                     // 'https' (even if ALB did SSL termination)
  });
});
```
