// Project 1: Blog Platform — Express Server
// Stack: EC2 + MongoDB Atlas + S3 (images) + CloudFront (CDN)
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { getSecret } from './services/secrets.js';
import { postsRouter } from './routes/posts.js';
import { authRouter } from './routes/auth.js';
import { uploadRouter } from './routes/upload.js';
import { logger, requestLogger } from './utils/logger.js';

const app = express();
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", `https://${process.env.CDN_DOMAIN}`],
    },
  },
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || 'http://localhost:3000',
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

// Routes
app.use('/api/auth',   authRouter);
app.use('/api/posts',  postsRouter);
app.use('/api/upload', uploadRouter);

// Health check (no auth, used by ALB/Route53)
app.get('/api/health', (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;
  res.status(mongoOk ? 200 : 503).json({
    status: mongoOk ? 'healthy' : 'degraded',
    mongodb: mongoOk ? 'connected' : 'disconnected',
    uptime: Math.floor(process.uptime()),
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    requestId: req.requestId,
  });
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  const secret = await getSecret(process.env.SECRET_NAME);
  await mongoose.connect(secret.mongodbUri, { maxPoolSize: 10 });
  logger.info('MongoDB connected');

  const server = app.listen(process.env.PORT || 5000, '0.0.0.0', () => {
    logger.info('Blog API started', { port: process.env.PORT || 5000 });
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 25_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
}

start().catch(err => {
  console.error('Startup failed:', err);
  process.exit(1);
});
