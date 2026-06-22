/**
 * Module 12: CloudWatch Monitoring — Node.js Integration
 *
 * Features:
 * - Custom metrics publishing (request count, latency, error rate)
 * - Structured logging with Winston
 * - Express middleware for automatic request tracking
 * - Health check enrichment
 */

const { CloudWatchClient, PutMetricDataCommand } = require('@aws-sdk/client-cloudwatch');
const winston = require('winston');

// ============================================================
// CloudWatch Client
// ============================================================
const cloudwatch = new CloudWatchClient({
  region: process.env.AWS_REGION || 'us-east-1',
  // Credentials auto-detected from IAM Role (ECS Task Role or EC2 Instance Profile)
});

const NAMESPACE = `MERN/${process.env.PROJECT_NAME || 'TaskFlow'}`;
const ENVIRONMENT = process.env.NODE_ENV || 'production';

// ============================================================
// Structured Logger (Winston)
// ============================================================
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()  // CloudWatch Log Insights parses JSON automatically
  ),
  defaultMeta: {
    service: process.env.PROJECT_NAME || 'taskflow-api',
    environment: ENVIRONMENT,
    version: process.env.APP_VERSION || '1.0.0',
  },
  transports: [
    new winston.transports.Console(),  // ECS/Lambda captures stdout → CloudWatch Logs
  ],
});

// In development, pretty print
if (ENVIRONMENT === 'development') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// ============================================================
// Metrics Buffer (batch publishes to reduce API calls)
// ============================================================
class MetricsBuffer {
  constructor() {
    this.buffer = [];
    this.flushInterval = 60000; // Flush every 60 seconds
    this.maxBuffer = 20;        // Or when buffer hits 20 metrics

    // Flush on interval
    this.timer = setInterval(() => this.flush(), this.flushInterval);

    // Flush on graceful shutdown
    process.on('SIGTERM', () => this.flush());
    process.on('SIGINT', () => this.flush());
  }

  add(metricName, value, unit = 'Count', dimensions = []) {
    this.buffer.push({
      MetricName: metricName,
      Value: value,
      Unit: unit,
      Timestamp: new Date(),
      Dimensions: [
        { Name: 'Environment', Value: ENVIRONMENT },
        ...dimensions,
      ],
    });

    if (this.buffer.length >= this.maxBuffer) {
      this.flush();
    }
  }

  async flush() {
    if (this.buffer.length === 0) return;

    const metrics = [...this.buffer];
    this.buffer = [];

    try {
      // CloudWatch accepts max 20 metrics per API call
      for (let i = 0; i < metrics.length; i += 20) {
        await cloudwatch.send(new PutMetricDataCommand({
          Namespace: NAMESPACE,
          MetricData: metrics.slice(i, i + 20),
        }));
      }
    } catch (error) {
      // Don't crash the app if CloudWatch is unavailable
      logger.warn('Failed to publish metrics to CloudWatch', { error: error.message });
    }
  }

  destroy() {
    clearInterval(this.timer);
  }
}

const metricsBuffer = new MetricsBuffer();

// ============================================================
// Express Middleware: Request Tracking
// ============================================================
const requestTrackingMiddleware = (req, res, next) => {
  const startTime = Date.now();
  const requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Attach to request for use in controllers
  req.requestId = requestId;
  req.startTime = startTime;
  req.logger = logger.child({ requestId, method: req.method, path: req.path });

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const { statusCode } = res;
    const isError = statusCode >= 500;
    const isClientError = statusCode >= 400 && statusCode < 500;

    // Structured log entry
    const logEntry = {
      type: 'request',
      requestId,
      method: req.method,
      path: req.path,
      statusCode,
      duration,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      userId: req.user?.id,  // If auth middleware sets req.user
    };

    if (isError) {
      logger.error('Request failed', logEntry);
    } else if (duration > 2000) {
      logger.warn('Slow request', logEntry);
    } else {
      logger.info('Request completed', logEntry);
    }

    // Publish metrics to CloudWatch (batched)
    const endpoint = `${req.method} ${req.route?.path || req.path}`;

    metricsBuffer.add('RequestCount', 1, 'Count', [
      { Name: 'Endpoint', Value: endpoint },
    ]);

    metricsBuffer.add('RequestDuration', duration, 'Milliseconds', [
      { Name: 'Endpoint', Value: endpoint },
    ]);

    if (isError) {
      metricsBuffer.add('ErrorCount', 1, 'Count', [
        { Name: 'Endpoint', Value: endpoint },
        { Name: 'StatusCode', Value: String(statusCode) },
      ]);
    }
  });

  next();
};

// ============================================================
// Manual Metric Helpers (use in your controllers)
// ============================================================
const metrics = {
  // Track DB query performance
  dbQuery: (operation, collection, durationMs) => {
    metricsBuffer.add('DBQueryDuration', durationMs, 'Milliseconds', [
      { Name: 'Operation', Value: operation },
      { Name: 'Collection', Value: collection },
    ]);

    if (durationMs > 1000) {
      logger.warn('Slow DB query detected', { operation, collection, duration: durationMs });
    }
  },

  // Track business events
  userRegistered: () => metricsBuffer.add('UserRegistrations', 1, 'Count'),

  fileUploaded: (sizeBytes) => {
    metricsBuffer.add('FileUploads', 1, 'Count');
    metricsBuffer.add('UploadSize', sizeBytes, 'Bytes');
  },

  authFailure: (reason) => {
    metricsBuffer.add('AuthFailures', 1, 'Count', [
      { Name: 'Reason', Value: reason },
    ]);
  },

  cacheHit: (cacheType) => metricsBuffer.add('CacheHits', 1, 'Count', [
    { Name: 'CacheType', Value: cacheType },
  ]),

  cacheMiss: (cacheType) => metricsBuffer.add('CacheMisses', 1, 'Count', [
    { Name: 'CacheType', Value: cacheType },
  ]),

  // Publish immediately (for critical events)
  publishImmediate: async (metricName, value, unit = 'Count', dimensions = []) => {
    try {
      await cloudwatch.send(new PutMetricDataCommand({
        Namespace: NAMESPACE,
        MetricData: [{
          MetricName: metricName,
          Value: value,
          Unit: unit,
          Timestamp: new Date(),
          Dimensions: [
            { Name: 'Environment', Value: ENVIRONMENT },
            ...dimensions,
          ],
        }],
      }));
    } catch (error) {
      logger.warn('Failed to publish immediate metric', { error: error.message });
    }
  },
};

// ============================================================
// Health Check Data (for /health endpoint)
// ============================================================
class AppHealthTracker {
  constructor() {
    this.requestCount = 0;
    this.errorCount = 0;
    this.startTime = Date.now();
    this.lastError = null;
  }

  trackRequest(isError = false) {
    this.requestCount++;
    if (isError) {
      this.errorCount++;
      this.lastError = new Date().toISOString();
    }
  }

  getHealth() {
    const uptime = Date.now() - this.startTime;
    const errorRate = this.requestCount > 0
      ? ((this.errorCount / this.requestCount) * 100).toFixed(2)
      : '0.00';

    return {
      uptime: Math.floor(uptime / 1000),
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      errorRate: `${errorRate}%`,
      lastError: this.lastError,
    };
  }
}

const healthTracker = new AppHealthTracker();

// ============================================================
// Usage Example in Express app
// ============================================================
/*
const express = require('express');
const { requestTrackingMiddleware, metrics, logger, healthTracker } = require('./monitoring');

const app = express();

// Apply middleware early (before routes)
app.use(requestTrackingMiddleware);

// In controllers:
async function createUser(req, res) {
  const queryStart = Date.now();
  const user = await User.create(req.body);
  metrics.dbQuery('insert', 'users', Date.now() - queryStart);
  metrics.userRegistered();

  req.logger.info('User created', { userId: user._id });
  res.status(201).json({ user });
}

// Enhanced /health endpoint
app.get('/health', async (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const memUsage = process.memoryUsage();

  res.json({
    status: 'healthy',
    db: dbStatus,
    ...healthTracker.getHealth(),
    memory: {
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + 'MB',
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + 'MB',
    },
    pid: process.pid,
    version: process.env.APP_VERSION,
  });
});
*/

module.exports = {
  logger,
  metrics,
  requestTrackingMiddleware,
  healthTracker,
  metricsBuffer,
};
