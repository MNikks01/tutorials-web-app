// src/routes/cart.js — DynamoDB-backed shopping cart
// Single-table design: PK=USER#userId, SK=CART#productId
import express from 'express';
import { GetCommand, PutCommand, DeleteCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { dynamo } from '../server.js';
import { requireAuth } from '../middleware/auth.js';

export const cartRouter = express.Router();
const TABLE = process.env.CART_TABLE || 'mern-ecommerce-cart';

// GET /api/cart — get current user's cart
cartRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { Items } = await dynamo.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
      ExpressionAttributeValues: {
        ':pk': `USER#${req.user.sub}`,
        ':sk': 'CART#',
      },
    }));

    const items = Items.map(item => ({
      productId:  item.productId,
      productName:item.productName,
      price:      item.price,
      quantity:   item.quantity,
      imageUrl:   item.imageUrl,
      addedAt:    item.addedAt,
    }));

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    res.json({ items, total, itemCount: items.length });
  } catch (err) { next(err); }
});

// PUT /api/cart/:productId — add or update item
cartRouter.put('/:productId', requireAuth, async (req, res, next) => {
  try {
    const { quantity, productName, price, imageUrl } = req.body;
    if (quantity < 1) return res.status(400).json({ error: 'Quantity must be >= 1' });

    await dynamo.send(new PutCommand({
      TableName: TABLE,
      Item: {
        PK:          `USER#${req.user.sub}`,
        SK:          `CART#${req.params.productId}`,
        productId:   req.params.productId,
        productName,
        price:       parseFloat(price),
        quantity:    parseInt(quantity),
        imageUrl,
        addedAt:     new Date().toISOString(),
        TTL:         Math.floor(Date.now() / 1000) + 7 * 24 * 3600,  // 7-day TTL
      },
    }));

    res.json({ success: true });
  } catch (err) { next(err); }
});

// DELETE /api/cart/:productId
cartRouter.delete('/:productId', requireAuth, async (req, res, next) => {
  try {
    await dynamo.send(new DeleteCommand({
      TableName: TABLE,
      Key: {
        PK: `USER#${req.user.sub}`,
        SK: `CART#${req.params.productId}`,
      },
    }));
    res.status(204).end();
  } catch (err) { next(err); }
});
