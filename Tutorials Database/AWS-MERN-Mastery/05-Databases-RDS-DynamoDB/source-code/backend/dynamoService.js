/**
 * DynamoDB Service — CRUD operations for a MERN app
 * Module 05: Databases
 *
 * Uses AWS SDK v3 DynamoDB Document Client
 * IAM Role provides credentials automatically on EC2/Lambda
 */

const {
  DynamoDBClient,
} = require('@aws-sdk/client-dynamodb');

const {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  ScanCommand,
  BatchWriteCommand,
  BatchGetCommand,
  TransactWriteCommand,
} = require('@aws-sdk/lib-dynamodb');

const { v4: uuidv4 } = require('uuid');

// ============================================================
// Configuration
// ============================================================

const REGION = process.env.AWS_REGION || 'us-east-1';
const TABLE_PREFIX = process.env.DYNAMO_TABLE_PREFIX || 'mernapp';

const dynamoClient = new DynamoDBClient({ region: REGION });

// Document Client marshalls/unmarshalls JS objects automatically
const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,  // Remove undefined attributes (important!)
    convertEmptyValues: false,
  },
});

// Table names
const TABLES = {
  USERS: `${TABLE_PREFIX}-users`,
  SESSIONS: `${TABLE_PREFIX}-sessions`,
  PRODUCTS: `${TABLE_PREFIX}-products`,
  ORDERS: `${TABLE_PREFIX}-orders`,
};

// ============================================================
// Users Table Operations
// Table: {userId} (PK)
// GSI: emailIndex — email (PK)
// ============================================================

const usersService = {
  async create(userData) {
    const userId = uuidv4();
    const now = new Date().toISOString();

    const item = {
      userId,
      email: userData.email.toLowerCase(),
      name: userData.name,
      passwordHash: userData.passwordHash,
      createdAt: now,
      updatedAt: now,
      status: 'active',
      // TTL not set — users don't expire
    };

    await docClient.send(new PutCommand({
      TableName: TABLES.USERS,
      Item: item,
      // Prevent overwriting an existing user with same userId (shouldn't happen with UUID)
      ConditionExpression: 'attribute_not_exists(userId)',
    }));

    return item;
  },

  async findById(userId) {
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLES.USERS,
      Key: { userId },
    }));
    return Item || null;
  },

  async findByEmail(email) {
    // Uses GSI: emailIndex
    const { Items } = await docClient.send(new QueryCommand({
      TableName: TABLES.USERS,
      IndexName: 'emailIndex',
      KeyConditionExpression: 'email = :email',
      ExpressionAttributeValues: {
        ':email': email.toLowerCase(),
      },
      Limit: 1,
    }));
    return Items?.[0] || null;
  },

  async update(userId, updates) {
    const now = new Date().toISOString();

    // Build update expression dynamically
    const updateExpressionParts = ['updatedAt = :updatedAt'];
    const expressionAttributeValues = { ':updatedAt': now };
    const expressionAttributeNames = {};

    Object.entries(updates).forEach(([key, value]) => {
      if (key === 'userId') return; // Can't update PK
      const placeholder = `:${key}`;
      const namePlaceholder = `#${key}`;
      updateExpressionParts.push(`${namePlaceholder} = ${placeholder}`);
      expressionAttributeValues[placeholder] = value;
      expressionAttributeNames[namePlaceholder] = key;
    });

    const { Attributes } = await docClient.send(new UpdateCommand({
      TableName: TABLES.USERS,
      Key: { userId },
      UpdateExpression: `SET ${updateExpressionParts.join(', ')}`,
      ExpressionAttributeValues: expressionAttributeValues,
      ExpressionAttributeNames: Object.keys(expressionAttributeNames).length
        ? expressionAttributeNames : undefined,
      ConditionExpression: 'attribute_exists(userId)', // Fail if user doesn't exist
      ReturnValues: 'ALL_NEW',
    }));

    return Attributes;
  },

  async delete(userId) {
    await docClient.send(new DeleteCommand({
      TableName: TABLES.USERS,
      Key: { userId },
      ConditionExpression: 'attribute_exists(userId)',
    }));
    return { deleted: userId };
  },
};

// ============================================================
// Orders Table Operations
// Table: {userId} (PK), {orderId} (SK)
// Enables: get all orders for a user, get specific order
// GSI: statusIndex — status (PK), createdAt (SK)
// ============================================================

const ordersService = {
  async create(userId, orderData) {
    const orderId = `ORDER#${uuidv4()}`;
    const now = new Date().toISOString();

    const item = {
      userId,
      orderId,
      status: 'pending',
      items: orderData.items,
      total: orderData.total,
      shippingAddress: orderData.shippingAddress,
      createdAt: now,
      updatedAt: now,
      // TTL: auto-delete old orders after 2 years
      ttl: Math.floor(Date.now() / 1000) + (2 * 365 * 24 * 60 * 60),
    };

    await docClient.send(new PutCommand({
      TableName: TABLES.ORDERS,
      Item: item,
    }));

    return item;
  },

  async getOrder(userId, orderId) {
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLES.ORDERS,
      Key: { userId, orderId },
    }));
    return Item || null;
  },

  async getUserOrders(userId, options = {}) {
    const { limit = 20, lastKey = null, status = null } = options;

    const params = {
      TableName: TABLES.ORDERS,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: false, // Newest first
      Limit: limit,
      ExclusiveStartKey: lastKey,
    };

    // Filter by status if provided
    if (status) {
      params.FilterExpression = '#status = :status';
      params.ExpressionAttributeNames = { '#status': 'status' };
      params.ExpressionAttributeValues[':status'] = status;
    }

    const { Items, LastEvaluatedKey, Count } = await docClient.send(
      new QueryCommand(params)
    );

    return {
      orders: Items || [],
      count: Count,
      nextKey: LastEvaluatedKey, // Pass to next request for pagination
    };
  },

  async updateStatus(userId, orderId, newStatus) {
    const { Attributes } = await docClient.send(new UpdateCommand({
      TableName: TABLES.ORDERS,
      Key: { userId, orderId },
      UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':status': newStatus,
        ':updatedAt': new Date().toISOString(),
        ':currentStatus': 'pending', // Optimistic locking
      },
      ConditionExpression: '#status = :currentStatus',
      ReturnValues: 'ALL_NEW',
    }));
    return Attributes;
  },
};

// ============================================================
// Transactions (atomically update multiple items)
// ============================================================

async function processOrderPayment(userId, orderId, inventoryUpdates) {
  // Atomically: mark order as paid + update inventory
  await docClient.send(new TransactWriteCommand({
    TransactItems: [
      // Update order status
      {
        Update: {
          TableName: TABLES.ORDERS,
          Key: { userId, orderId },
          UpdateExpression: 'SET #status = :paid',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':paid': 'paid' },
          ConditionExpression: '#status = :pending',
          ExpressionAttributeValues: { ':paid': 'paid', ':pending': 'pending' },
        },
      },
      // Update product inventory (for each product in the order)
      ...inventoryUpdates.map(({ productId, quantityToReduce }) => ({
        Update: {
          TableName: TABLES.PRODUCTS,
          Key: { productId },
          UpdateExpression: 'SET stock = stock - :qty',
          ExpressionAttributeValues: { ':qty': quantityToReduce, ':min': 0 },
          ConditionExpression: 'stock >= :qty AND stock > :min',
        },
      })),
    ],
  }));
}

// ============================================================
// Batch Operations
// ============================================================

async function batchGetUsers(userIds) {
  // DynamoDB batch get — up to 100 items per call
  const { Responses } = await docClient.send(new BatchGetCommand({
    RequestItems: {
      [TABLES.USERS]: {
        Keys: userIds.map(userId => ({ userId })),
      },
    },
  }));

  return Responses?.[TABLES.USERS] || [];
}

// ============================================================
// Session Management (with TTL)
// ============================================================

const sessionsService = {
  async create(userId, sessionData) {
    const sessionId = uuidv4();
    const expiresAt = Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60); // 7 days

    await docClient.send(new PutCommand({
      TableName: TABLES.SESSIONS,
      Item: {
        sessionId,
        userId,
        ...sessionData,
        createdAt: new Date().toISOString(),
        ttl: expiresAt, // DynamoDB auto-deletes expired sessions
      },
    }));

    return sessionId;
  },

  async get(sessionId) {
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLES.SESSIONS,
      Key: { sessionId },
    }));
    return Item || null;
  },

  async delete(sessionId) {
    await docClient.send(new DeleteCommand({
      TableName: TABLES.SESSIONS,
      Key: { sessionId },
    }));
  },
};

module.exports = {
  usersService,
  ordersService,
  sessionsService,
  processOrderPayment,
  batchGetUsers,
  TABLES,
};
