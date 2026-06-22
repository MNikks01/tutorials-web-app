// Project 3: Real-Time Chat
// Stack: ECS (multiple tasks) + Socket.io + Redis Adapter (pub/sub across tasks) + DynamoDB (message history)
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import cors from 'cors';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { getSecret } from './services/secrets.js';

const app    = express();
const server = createServer(app);

app.set('trust proxy', 1);
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
app.use(express.json());

const dynamo = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: process.env.AWS_REGION }),
  { marshallOptions: { removeUndefinedValues: true } }
);

const TABLE = process.env.MESSAGES_TABLE || 'chat-messages';

// Cognito verifier
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'healthy' }));

// REST: Get message history for a room
app.get('/api/rooms/:roomId/messages', async (req, res, next) => {
  try {
    const { Items } = await dynamo.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'roomId = :r',
      ExpressionAttributeValues: { ':r': req.params.roomId },
      ScanIndexForward: false,   // newest first
      Limit: 50,
    }));
    res.json(Items.reverse());   // return oldest-first for display
  } catch (err) { next(err); }
});

async function start() {
  const secret = await getSecret(process.env.SECRET_NAME);
  const redisUrl = secret.redisUrl || process.env.REDIS_URL;

  // Redis adapter: broadcasts Socket.io events across multiple ECS tasks
  // Without this, users connected to Task 1 can't receive messages from users on Task 2
  const pubClient = new Redis(redisUrl);
  const subClient = pubClient.duplicate();

  const io = new Server(server, {
    cors: { origin: process.env.ALLOWED_ORIGINS?.split(','), credentials: true },
    adapter: createAdapter(pubClient, subClient),
  });

  // Socket.io auth middleware
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Missing token'));
    try {
      socket.user = await verifier.verify(token);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.user.sub}`);

    // Join a chat room
    socket.on('join:room', (roomId) => {
      socket.join(roomId);
      socket.currentRoom = roomId;
      socket.to(roomId).emit('user:joined', {
        userId: socket.user.sub,
        name:   socket.user.name || socket.user.email,
      });
    });

    // Send a message
    socket.on('message:send', async ({ content, roomId }) => {
      const room = roomId || socket.currentRoom;
      if (!room) return;

      const message = {
        id:        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        roomId:    room,
        userId:    socket.user.sub,
        userName:  socket.user.name || socket.user.email,
        content:   content.slice(0, 2000),  // 2000 char limit
        timestamp: new Date().toISOString(),
        TTL:       Math.floor(Date.now() / 1000) + 30 * 24 * 3600,  // 30 days
      };

      // Persist to DynamoDB
      await dynamo.send(new PutCommand({ TableName: TABLE, Item: message })).catch(console.error);

      // Broadcast to room (via Redis adapter — reaches all ECS tasks)
      io.to(room).emit('message:received', message);
    });

    // Typing indicators
    socket.on('typing:start', (roomId) => {
      socket.to(roomId || socket.currentRoom).emit('user:typing', {
        userId: socket.user.sub,
        name:   socket.user.name || socket.user.email,
      });
    });

    socket.on('disconnect', () => {
      if (socket.currentRoom) {
        socket.to(socket.currentRoom).emit('user:left', { userId: socket.user.sub });
      }
    });
  });

  server.listen(5000, '0.0.0.0', () => console.log('Chat server started on :5000'));

  process.on('SIGTERM', () => {
    server.close(() => {
      pubClient.quit();
      subClient.quit();
      process.exit(0);
    });
  });
}

start().catch(err => { console.error(err); process.exit(1); });
