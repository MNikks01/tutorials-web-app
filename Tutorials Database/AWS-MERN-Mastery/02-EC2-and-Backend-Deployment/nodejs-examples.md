# Module 02: EC2 & Backend Deployment — Node.js Examples

## 1. Production Express Server Setup

```javascript
// server.js — production-hardened Express
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const app = express();

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS — only allow your frontend origins
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));

// Request logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Trust proxy (required behind Nginx / ALB)
app.set('trust proxy', 1);

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

app.use('/api/', generalLimiter);
app.use('/api/auth/', authLimiter);

// Routes
app.use('/api/users', require('./routes/users'));
app.use('/api/uploads', require('./routes/uploads'));

// Health check — used by ALB, ECS, monitoring
app.get('/health', async (req, res) => {
  const dbState = ['disconnected','connected','connecting','disconnecting'];
  res.json({
    status: 'healthy',
    db: dbState[mongoose.connection.readyState],
    uptime: Math.floor(process.uptime()),
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + 'MB',
    },
    pid: process.pid,
    version: process.env.npm_package_version,
  });
});

// 404
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Global error handler
app.use((err, req, res, next) => {
  console.error({ message: err.message, stack: err.stack, url: req.url });

  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(409).json({ error: `${field} already exists` });
  }
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid token' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
  }
  if (err.message?.includes('CORS')) {
    return res.status(403).json({ error: err.message });
  }

  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// MongoDB connection with retry
async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not set');

  await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
  console.log('MongoDB connected');
}

// Graceful shutdown
function setupGracefulShutdown(server) {
  const shutdown = async (signal) => {
    console.log(`${signal} received — shutting down gracefully`);
    server.close(async () => {
      await mongoose.connection.close();
      console.log('Server and DB connections closed');
      process.exit(0);
    });
    // Force exit after 30s
    setTimeout(() => process.exit(1), 30000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Start
const PORT = process.env.PORT || 3000;
connectDB()
  .then(() => {
    const server = app.listen(PORT, () =>
      console.log(`Server running on port ${PORT} [PID ${process.pid}]`)
    );
    setupGracefulShutdown(server);
  })
  .catch(err => {
    console.error('Failed to connect to DB:', err);
    process.exit(1);
  });

module.exports = app;
```

## 2. PM2 Ecosystem Config

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'mern-api',
    script: 'server.js',
    instances: 'max',       // Use all CPU cores
    exec_mode: 'cluster',   // Share port across workers
    watch: false,           // Never watch in production
    max_memory_restart: '400M',

    env: {
      NODE_ENV: 'development',
      PORT: 3000,
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000,
    },

    // Logging
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    error_file: '/var/log/pm2/mern-api-error.log',
    out_file: '/var/log/pm2/mern-api-out.log',
    merge_logs: true,

    // Restart policy
    restart_delay: 4000,
    max_restarts: 10,
    min_uptime: '10s',

    // Graceful reload settings
    kill_timeout: 5000,       // Wait 5s for graceful shutdown
    listen_timeout: 8000,     // Wait 8s for app to be ready
    shutdown_with_message: true,
  }],
};
```

## 3. Mongoose User Model

```javascript
// models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [100, 'Name cannot exceed 100 characters'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false,  // Never return password in queries
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  avatar: String,
  isActive: { type: Boolean, default: true },
  lastLoginAt: Date,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      delete ret.password;
      delete ret.__v;
      return ret;
    },
  },
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ createdAt: -1 });

// Hash password before save
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Virtual: full name initials (example virtual field)
userSchema.virtual('initials').get(function() {
  return this.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
});

const User = mongoose.model('User', userSchema);
module.exports = User;
```

## 4. Auth Middleware

```javascript
// middleware/authenticate.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Optionally fetch user from DB (needed if you want to check isActive)
    const user = await User.findById(decoded.userId).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User not found or deactivated' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
```

## 5. JWT Token Utilities

```javascript
// utils/jwt.js
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

function generateTokens(userId, role) {
  const accessToken = jwt.sign(
    { userId, role },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );

  const refreshToken = jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  );

  return { accessToken, refreshToken };
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET || JWT_SECRET);
}

module.exports = { generateTokens, verifyAccessToken, verifyRefreshToken };
```

## 6. IMDSv2 — Detect Running Environment

```javascript
// utils/ec2Metadata.js
// Detect if running on EC2 and get instance info

const http = require('http');

function httpRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(1000, () => { req.destroy(); reject(new Error('timeout')); });
    if (postData) req.write(postData);
    req.end();
  });
}

async function getIMDSv2Token() {
  return httpRequest({
    hostname: '169.254.169.254',
    path: '/latest/api/token',
    method: 'PUT',
    headers: { 'X-aws-ec2-metadata-token-ttl-seconds': '21600' },
  });
}

async function getInstanceMetadata(path) {
  const token = await getIMDSv2Token();
  return httpRequest({
    hostname: '169.254.169.254',
    path: `/latest/meta-data/${path}`,
    headers: { 'X-aws-ec2-metadata-token': token },
  });
}

async function isRunningOnEC2() {
  try {
    await getIMDSv2Token();
    return true;
  } catch {
    return false;
  }
}

async function getInstanceInfo() {
  if (!await isRunningOnEC2()) {
    return { environment: 'local' };
  }
  const [instanceId, instanceType, availabilityZone] = await Promise.all([
    getInstanceMetadata('instance-id'),
    getInstanceMetadata('instance-type'),
    getInstanceMetadata('placement/availability-zone'),
  ]);
  return { instanceId, instanceType, availabilityZone, environment: 'ec2' };
}

module.exports = { getInstanceInfo, isRunningOnEC2 };
```
