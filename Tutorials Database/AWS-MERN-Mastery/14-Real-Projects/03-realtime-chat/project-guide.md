# Project 03: StreamChat — Real-time Chat App

WebSocket-based real-time chat using API Gateway WebSocket API + Lambda + DynamoDB. No EC2. No servers.

## Architecture

```
React Frontend (CloudFront + S3)
        │
    WebSocket        REST API
        │                │
┌───────▼────────┐  ┌────▼──────────┐
│ API Gateway    │  │ API Gateway   │
│ WebSocket API  │  │ HTTP API      │
└───────┬────────┘  └────┬──────────┘
        │                │
  ┌─────▼────────────────▼──────┐
  │           Lambda            │
  │  wsHandler.js (connect/     │
  │  disconnect/message)        │
  │  httpHandler.js (REST ops)  │
  └─────────────┬───────────────┘
                │
  ┌─────────────▼───────────────────────────────┐
  │                DynamoDB                     │
  │                                             │
  │  connections table:                         │
  │    PK: connectionId                         │
  │    SK: roomId                               │
  │    TTL: auto-expire disconnected conns      │
  │                                             │
  │  messages table:                            │
  │    PK: roomId                               │
  │    SK: timestamp#messageId                  │
  │    GSI: userId (for user's message history) │
  │                                             │
  │  rooms table:                               │
  │    PK: roomId                               │
  │    members: Set<userId>                     │
  └─────────────────────────────────────────────┘
```

## WebSocket Connection Flow

```
1. User opens React app
   └─> GET /api/rooms (HTTP API) — fetch room list

2. User clicks into a room
   └─> WebSocket connect: wss://xyz.execute-api.us-east-1.amazonaws.com/prod
       Headers: Authorization: Bearer <Cognito JWT>

3. API Gateway invokes Lambda ($connect route)
   └─> Verify JWT with aws-jwt-verify
   └─> Store connectionId + userId + roomId in DynamoDB connections table
   └─> Set TTL = now + 2 hours (auto-cleanup)

4. User sends message
   └─> WebSocket sendMessage: { action: "sendMessage", roomId: "room1", text: "Hello!" }
   └─> API Gateway invokes Lambda (sendMessage route)
   └─> Lambda:
       a. Save message to DynamoDB messages table
       b. Query all connectionIds for this roomId
       c. Call API Gateway Management API to push message to each connection

5. User disconnects
   └─> API Gateway invokes Lambda ($disconnect route)
   └─> Delete connectionId from DynamoDB
```

## Lambda Handler

```javascript
// lambda/wsHandler.js
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, DeleteCommand, QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { ApiGatewayManagementApiClient, PostToConnectionCommand } = require('@aws-sdk/client-apigatewaymanagementapi');
const { CognitoJwtVerifier } = require('aws-jwt-verify');

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const jwtVerifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  tokenUse: 'access',
});

exports.handler = async (event) => {
  const { routeKey, connectionId, domainName, stage } = event.requestContext;

  const apiGw = new ApiGatewayManagementApiClient({
    endpoint: `https://${domainName}/${stage}`,
  });

  try {
    switch (routeKey) {
      case '$connect':
        return await handleConnect(event, connectionId);

      case '$disconnect':
        return await handleDisconnect(connectionId);

      case 'sendMessage':
        const body = JSON.parse(event.body);
        return await handleSendMessage(connectionId, body, apiGw);

      case 'joinRoom':
        return await handleJoinRoom(connectionId, JSON.parse(event.body));

      default:
        return { statusCode: 400, body: 'Unknown route' };
    }
  } catch (error) {
    console.error(JSON.stringify({ error: error.message, routeKey, connectionId }));
    return { statusCode: 500, body: 'Internal error' };
  }
};

async function handleConnect(event, connectionId) {
  // Verify JWT from query string (WebSocket can't set Authorization header easily)
  const token = event.queryStringParameters?.token;
  if (!token) return { statusCode: 401, body: 'Unauthorized' };

  const payload = await jwtVerifier.verify(token);
  const userId = payload.sub;
  const roomId = event.queryStringParameters?.roomId || 'general';

  await ddb.send(new PutCommand({
    TableName: process.env.CONNECTIONS_TABLE,
    Item: {
      connectionId,
      userId,
      roomId,
      connectedAt: Date.now(),
      ttl: Math.floor(Date.now() / 1000) + 7200, // 2-hour TTL
    },
  }));

  console.log(JSON.stringify({ event: 'connect', connectionId, userId, roomId }));
  return { statusCode: 200, body: 'Connected' };
}

async function handleDisconnect(connectionId) {
  await ddb.send(new DeleteCommand({
    TableName: process.env.CONNECTIONS_TABLE,
    Key: { connectionId },
  }));
  return { statusCode: 200, body: 'Disconnected' };
}

async function handleSendMessage(connectionId, body, apiGw) {
  const { roomId, text } = body;
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const timestamp = new Date().toISOString();

  // Get sender info
  const conn = await ddb.send(new QueryCommand({
    TableName: process.env.CONNECTIONS_TABLE,
    KeyConditionExpression: 'connectionId = :cid',
    ExpressionAttributeValues: { ':cid': connectionId },
  }));
  const { userId } = conn.Items[0];

  // Save message to DynamoDB
  const message = { messageId, roomId, userId, text, timestamp };
  await ddb.send(new PutCommand({
    TableName: process.env.MESSAGES_TABLE,
    Item: {
      roomId,
      sortKey: `${timestamp}#${messageId}`,
      ...message,
      ttl: Math.floor(Date.now() / 1000) + (30 * 24 * 3600), // 30-day TTL
    },
  }));

  // Get all connections in this room
  const connections = await ddb.send(new QueryCommand({
    TableName: process.env.CONNECTIONS_TABLE,
    IndexName: 'roomId-index',
    KeyConditionExpression: 'roomId = :rid',
    ExpressionAttributeValues: { ':rid': roomId },
  }));

  // Broadcast to all connections in room
  const payload = JSON.stringify({ type: 'message', ...message });

  await Promise.allSettled(
    connections.Items.map(async (conn) => {
      try {
        await apiGw.send(new PostToConnectionCommand({
          ConnectionId: conn.connectionId,
          Data: Buffer.from(payload),
        }));
      } catch (err) {
        // Connection gone (410) — clean up stale connection
        if (err.$metadata?.httpStatusCode === 410) {
          await ddb.send(new DeleteCommand({
            TableName: process.env.CONNECTIONS_TABLE,
            Key: { connectionId: conn.connectionId },
          }));
        }
      }
    })
  );

  return { statusCode: 200, body: 'Message sent' };
}
```

## React WebSocket Hook

```javascript
// frontend/src/hooks/useChat.js
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './useAuth';

export function useChat(roomId) {
  const { accessToken } = useAuth();
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectRef = useRef(null);

  const connect = useCallback(() => {
    const wsUrl = `${process.env.REACT_APP_WS_URL}?token=${accessToken}&roomId=${roomId}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setConnected(true);
      clearTimeout(reconnectRef.current);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'message') {
        setMessages(prev => [...prev, data]);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      // Auto-reconnect after 3 seconds
      reconnectRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = (err) => console.error('WebSocket error', err);
    wsRef.current = ws;
  }, [accessToken, roomId]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const sendMessage = useCallback((text) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'sendMessage', roomId, text }));
    }
  }, [roomId]);

  return { messages, connected, sendMessage };
}
```

## DynamoDB Table Design

```hcl
# terraform — connections table
resource "aws_dynamodb_table" "connections" {
  name         = "chat-connections"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "connectionId"

  attribute { name = "connectionId"; type = "S" }
  attribute { name = "roomId";       type = "S" }

  global_secondary_index {
    name            = "roomId-index"
    hash_key        = "roomId"
    projection_type = "ALL"
  }

  ttl { attribute_name = "ttl"; enabled = true }
}

# messages table
resource "aws_dynamodb_table" "messages" {
  name         = "chat-messages"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "roomId"
  range_key    = "sortKey"  # "timestamp#messageId" enables time-based pagination

  attribute { name = "roomId";  type = "S" }
  attribute { name = "sortKey"; type = "S" }

  ttl { attribute_name = "ttl"; enabled = true }  # Auto-delete old messages
}
```

## Cost at Scale

At 1000 concurrent users (1000 open WebSocket connections):

| Service | Cost |
|---------|------|
| API Gateway WebSocket ($1.29/million connection-minutes) | ~$93/month |
| Lambda (1M messages/day, 50ms avg) | $4/month |
| DynamoDB (on-demand, messages + connections) | $15/month |
| **Total** | **~$112/month** |

vs. EC2 with Socket.io: t3.medium = $30/month, handles ~2000 concurrent connections. For < 500 concurrent, EC2 Socket.io is cheaper. For spiky/unpredictable load, WebSocket API wins.
