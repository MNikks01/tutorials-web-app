# Module 22: Redis Pub/Sub

## Introduction

Redis Pub/Sub (Publish/Subscribe) is a messaging system where publishers send messages to channels without knowing who will receive them, and subscribers listen to channels without knowing who is sending. It enables real-time communication between services.

## Why It Exists

In a microservices architecture, services need to communicate asynchronously. Instead of service A calling service B directly, A publishes an event, and any interested service subscribes to it. This decouples services and enables real-time features.

## Internal Architecture

```mermaid
graph LR
    Pub1[Publisher: Order Service] -->|"channel: order.created"| Redis[Redis Pub/Sub]
    Pub2[Publisher: Payment Service] -->|"channel: payment.confirmed"| Redis
    
    Redis -->|"order.created"| Sub1[Subscriber: Email Service]
    Redis -->|"order.created"| Sub2[Subscriber: Analytics Service]
    Redis -->|"payment.confirmed"| Sub3[Subscriber: Order Service]
    Redis -->|"payment.confirmed"| Sub1
```

**Key characteristics:**
- **Fire and forget**: Messages are not persisted. If no subscriber is listening, the message is lost.
- **At-most-once delivery**: Messages are delivered to current subscribers only.
- **No message history**: New subscribers don't receive past messages.
- **Pattern matching**: Subscribe to `order.*` to receive all order-related messages.

## Core Concepts

### Basic Pub/Sub

```javascript
// Publisher
const Redis = require('ioredis');
const publisher = new Redis();

async function publishOrderCreated(order) {
  await publisher.publish('orders:created', JSON.stringify({
    orderId: order.id,
    userId: order.userId,
    total: order.total,
    timestamp: Date.now()
  }));
}

// Subscriber
const subscriber = new Redis();

subscriber.subscribe('orders:created', 'payments:confirmed');

subscriber.on('message', (channel, message) => {
  const data = JSON.parse(message);
  switch (channel) {
    case 'orders:created':
      sendOrderConfirmationEmail(data);
      break;
    case 'payments:confirmed':
      updateOrderStatus(data);
      break;
  }
});

// Pattern subscription
subscriber.psubscribe('orders:*');
subscriber.on('pmessage', (pattern, channel, message) => {
  console.log(`Pattern ${pattern} matched channel ${channel}: ${message}`);
});
```

### Real-Time Notifications with WebSocket + Redis Pub/Sub

```javascript
const WebSocket = require('ws');
const Redis = require('ioredis');

const wss = new WebSocket.Server({ port: 8080 });
const subscriber = new Redis();

// Map of userId to WebSocket connections
const userConnections = new Map();

wss.on('connection', (ws, req) => {
  const userId = req.headers['x-user-id'];
  userConnections.set(userId, ws);
  
  ws.on('close', () => userConnections.delete(userId));
});

// Subscribe to user notification channels
subscriber.psubscribe('notifications:*');
subscriber.on('pmessage', (pattern, channel, message) => {
  const userId = channel.split(':')[1];
  const ws = userConnections.get(userId);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(message);
  }
});

// From any service: publish a notification
await publisher.publish('notifications:user_123', JSON.stringify({
  type: 'order_shipped',
  message: 'Your order has been shipped!'
}));
```

## Pub/Sub Limitations

| Limitation | Implication |
|-----------|-------------|
| No persistence | Messages lost if no subscriber is listening |
| No acknowledgment | No way to know if subscriber processed the message |
| No replay | New subscribers can't read historical messages |
| No consumer groups | Can't distribute work across multiple instances of a service |

**For durable messaging, use Redis Streams (Module 23) or a dedicated message broker (Kafka, RabbitMQ).**

## Common Mistakes

1. **Using Pub/Sub for critical events** — messages are lost if the subscriber is down
2. **Blocking the subscriber connection** — a Redis connection in subscribe mode can only do subscribe operations
3. **Not handling reconnection** — if the subscriber Redis connection drops, you miss messages
4. **Using Pub/Sub as a job queue** — no acknowledgment, no retry, no persistence

## Best Practices

1. Use Pub/Sub for real-time, ephemeral messaging (notifications, live updates, chat)
2. Use Redis Streams for durable event processing
3. Keep separate Redis connections for Pub/Sub and regular commands
4. Implement reconnection logic with automatic resubscription
5. Keep messages small — Pub/Sub is not for large payloads

## Interview Questions

1. **Q: What is Redis Pub/Sub and when would you use it?**
   A: Pub/Sub is a fire-and-forget messaging system where publishers send messages to channels and subscribers receive them in real time. Use it for real-time notifications, live dashboards, chat messages, and event broadcasting where message loss is acceptable. Don't use it for critical events that must be processed — use Redis Streams or Kafka instead.

2. **Q: What are the limitations of Redis Pub/Sub?**
   A: No persistence (messages lost without subscribers), no acknowledgment (no delivery guarantee), no replay (no message history), no consumer groups (can't distribute load). These make it unsuitable for critical event processing. Redis Streams addresses all of these limitations.

## Summary

Redis Pub/Sub is ideal for real-time, ephemeral communication — WebSocket notifications, live updates, inter-service events where occasional message loss is acceptable. For anything that needs guaranteed delivery, message history, or consumer groups, use Redis Streams.
