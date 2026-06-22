// src/utils/logger.js — Structured JSON logger for CloudWatch
import { randomUUID } from 'crypto';

function log(level, message, meta = {}) {
  process.stdout.write(JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    service: 'blog-api',
    ...meta,
  }) + '\n');
}

export const logger = {
  info:  (msg, meta) => log('INFO',  msg, meta),
  warn:  (msg, meta) => log('WARN',  msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta),
};

export function requestLogger(req, res, next) {
  const requestId = randomUUID();
  const start = Date.now();
  req.requestId = requestId;

  res.on('finish', () => {
    logger.info('HTTP', {
      requestId,
      method:     req.method,
      path:       req.path,
      statusCode: res.statusCode,
      duration:   Date.now() - start,
      userId:     req.user?.sub,
      ip:         req.ip,
    });
  });

  next();
}
