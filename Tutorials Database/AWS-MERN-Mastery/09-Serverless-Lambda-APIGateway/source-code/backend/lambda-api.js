/**
 * Express.js API running on AWS Lambda via API Gateway
 * Module 09: Serverless — Lambda & API Gateway
 *
 * Uses @vendia/serverless-express to run Express on Lambda
 * Can run the same code locally AND on Lambda
 */

'use strict';

const serverlessExpress = require('@vendia/serverless-express');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

// ============================================================
// App Setup
// ============================================================

const app = express();

app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

// ============================================================
// Database — reuse connection across warm invocations
// ============================================================

let isConnected = false;

async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) return;

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 5, // Small pool — Lambda has many parallel instances
  });

  isConnected = true;
  console.log('MongoDB connected');
}

// Connect before handling requests
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(503).json({ error: 'Database unavailable' });
  }
});

// ============================================================
// Routes
// ============================================================

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    lambda: {
      functionName: process.env.AWS_LAMBDA_FUNCTION_NAME,
      region: process.env.AWS_REGION,
      memoryLimit: process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE,
    },
  });
});

app.get('/api/users', async (req, res) => {
  const User = mongoose.model('User');
  const users = await User.find().select('-password').limit(20);
  res.json({ users });
});

app.post('/api/users', async (req, res) => {
  const User = mongoose.model('User');
  const user = await User.create(req.body);
  res.status(201).json({ user });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: `${req.method} ${req.path} not found` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Lambda error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ============================================================
// Lambda Handler
// ============================================================

// serverless-express converts Lambda event → Express request
const handler = serverlessExpress({ app });

exports.handler = async (event, context) => {
  // Prevent Lambda from waiting for event loop to drain
  // (important for MongoDB connections)
  context.callbackWaitsForEmptyEventLoop = false;

  // Log request for debugging (remove in high-traffic production)
  console.log('Event:', JSON.stringify({
    httpMethod: event.httpMethod || event.requestContext?.http?.method,
    path: event.path || event.rawPath,
    queryStringParameters: event.queryStringParameters,
  }));

  return handler(event, context);
};

// ============================================================
// Local Development
// ============================================================

if (require.main === module) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`Lambda API running locally on port ${PORT}`);
  });
}
