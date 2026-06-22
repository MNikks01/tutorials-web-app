import { randomUUID } from 'crypto';
function log(level, msg, meta = {}) { process.stdout.write(JSON.stringify({ level, message: msg, timestamp: new Date().toISOString(), service: 'ecommerce-api', ...meta }) + '\n'); }
export const logger = { info: (m, x) => log('INFO', m, x), warn: (m, x) => log('WARN', m, x), error: (m, x) => log('ERROR', m, x) };
export function requestLogger(req, res, next) {
  const id = randomUUID(); const t = Date.now(); req.requestId = id;
  res.on('finish', () => logger.info('HTTP', { requestId: id, method: req.method, path: req.path, statusCode: res.statusCode, duration: Date.now() - t, userId: req.user?.sub }));
  next();
}
