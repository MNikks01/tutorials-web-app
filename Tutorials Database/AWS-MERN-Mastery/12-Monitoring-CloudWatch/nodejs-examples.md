# Module 12: Monitoring & CloudWatch — Node.js Examples

## Structured Logger (Production-Ready)

```javascript
// src/utils/logger.js
import { randomUUID } from 'crypto';

const LOG_LEVEL_PRIORITY = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
const MIN_LEVEL = LOG_LEVEL_PRIORITY[process.env.LOG_LEVEL?.toUpperCase() || 'INFO'];

function log(level, message, meta = {}) {
  if (LOG_LEVEL_PRIORITY[level] < MIN_LEVEL) return;

  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    service: process.env.SERVICE_NAME || 'mern-api',
    environment: process.env.NODE_ENV || 'production',
    ...meta,
  };

  // Remove undefined values
  Object.keys(entry).forEach(k => entry[k] === undefined && delete entry[k]);

  // CloudWatch: one JSON object per line
  process.stdout.write(JSON.stringify(entry) + '\n');
}

export const logger = {
  debug: (msg, meta) => log('DEBUG', msg, meta),
  info:  (msg, meta) => log('INFO',  msg, meta),
  warn:  (msg, meta) => log('WARN',  msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta),
};

// Middleware: add requestId to every log for a request
export function requestLogger(req, res, next) {
  const requestId = randomUUID();
  const start = Date.now();

  req.requestId = requestId;

  res.on('finish', () => {
    logger.info('HTTP request', {
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: Date.now() - start,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      userId: req.user?.sub,
    });
  });

  next();
}
```

## Custom Metrics Publisher

```javascript
// src/utils/metrics.js
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';

const client = new CloudWatchClient({ region: process.env.AWS_REGION });
const NAMESPACE = 'MERN/Application';

// Buffer metrics and flush in batches (max 20 per PutMetricData call)
let buffer = [];

async function flush() {
  if (buffer.length === 0) return;

  const batch = buffer.splice(0, 20);
  try {
    await client.send(new PutMetricDataCommand({
      Namespace: NAMESPACE,
      MetricData: batch,
    }));
  } catch (err) {
    // Don't throw — metrics failure should never break business logic
    console.error(JSON.stringify({ level: 'WARN', message: 'Metrics flush failed', error: err.message }));
  }
}

// Flush every 60 seconds
setInterval(flush, 60_000);

// Also flush on process exit
process.on('SIGTERM', flush);

export function recordMetric(metricName, value, unit = 'Count', dimensions = {}) {
  const dims = Object.entries({
    Environment: process.env.NODE_ENV || 'production',
    ...dimensions,
  }).map(([Name, Value]) => ({ Name, Value }));

  buffer.push({
    MetricName: metricName,
    Value: value,
    Unit: unit,
    Timestamp: new Date(),
    Dimensions: dims,
  });

  // Flush immediately if buffer is full
  if (buffer.length >= 20) flush();
}

// Convenience functions
export const metrics = {
  increment:  (name, dims) => recordMetric(name, 1, 'Count', dims),
  gauge:      (name, value, dims) => recordMetric(name, value, 'None', dims),
  timing:     (name, ms, dims) => recordMetric(name, ms, 'Milliseconds', dims),
};
```

## React Error Boundary (for Frontend Error Tracking)

```jsx
// src/components/ErrorBoundary.jsx
import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // Send to your backend error logging endpoint
    this.reportError(error, errorInfo);
  }

  async reportError(error, errorInfo) {
    try {
      await fetch('/api/errors/frontend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error.message,
          stack: error.stack,
          componentStack: errorInfo.componentStack,
          userAgent: navigator.userAgent,
          url: window.location.href,
          timestamp: new Date().toISOString(),
        }),
      });
    } catch {
      // Silently fail — error reporting should never cause more errors
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Something went wrong</h1>
            <p className="text-gray-600 mb-4">
              The error has been reported. Please try refreshing the page.
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Try again
            </button>
            {process.env.NODE_ENV === 'development' && (
              <pre className="mt-4 text-left text-xs bg-gray-100 p-3 rounded overflow-auto">
                {this.state.error?.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Usage in App.jsx:
// <ErrorBoundary>
//   <App />
// </ErrorBoundary>
```

## Express Error Logging Endpoint

```javascript
// src/routes/errors.js
import express from 'express';
import { logger, metrics } from '../utils/index.js';

export const errorsRouter = express.Router();

errorsRouter.post('/frontend', (req, res) => {
  const { message, stack, componentStack, url, userAgent } = req.body;

  logger.error('Frontend error', {
    errorMessage: message,
    stack,
    componentStack,
    url,
    userAgent,
    userId: req.user?.sub,
  });

  metrics.increment('FrontendErrors', { ErrorType: 'React' });

  res.status(204).end();
});
```

## CloudWatch Logs Insights Queries (save as reference)

```javascript
// src/utils/log-insights-queries.js
// Reference queries for CloudWatch Logs Insights

export const queries = {
  errors: `
    fields @timestamp, level, message, errorCode, userId
    | filter level = "ERROR"
    | sort @timestamp desc
    | limit 100
  `,

  slowRequests: `
    fields @timestamp, method, path, duration, statusCode
    | filter duration > 1000
    | sort duration desc
    | limit 50
  `,

  requestsByPath: `
    fields path, method, statusCode, duration
    | filter ispresent(path)
    | stats count() as requests, avg(duration) as avgMs, pct(duration, 95) as p95Ms by path, method
    | sort requests desc
  `,

  userActivity: `
    fields @timestamp, userId, method, path
    | filter ispresent(userId)
    | stats count() as actions by userId
    | sort actions desc
    | limit 20
  `,

  coldStarts: `
    filter @type = "REPORT"
    | fields @requestId, @duration, @billedDuration, @initDuration
    | filter ispresent(@initDuration)
    | sort @timestamp desc
  `,
};
```
