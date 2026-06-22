// src/routes/orders.js — PostgreSQL order management with transactions
import express from 'express';
import { db } from '../server.js';
import { requireAuth } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

export const ordersRouter = express.Router();

// POST /api/orders — create order from cart (atomic transaction)
ordersRouter.post('/', requireAuth, async (req, res, next) => {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const { items, shippingAddress } = req.body;
    if (!items?.length) return res.status(400).json({ error: 'No items in order' });

    // Verify stock and lock rows
    for (const item of items) {
      const { rows } = await client.query(
        `SELECT id, stock_count, price FROM products WHERE id = $1 FOR UPDATE`,
        [item.productId]
      );
      if (!rows[0]) throw Object.assign(new Error(`Product ${item.productId} not found`), { status: 404 });
      if (rows[0].stock_count < item.quantity) throw Object.assign(new Error(`Insufficient stock for ${item.productId}`), { status: 409 });
    }

    // Calculate total
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    // Create order
    const { rows: [order] } = await client.query(
      `INSERT INTO orders (user_id, total, status, shipping_address, created_at)
       VALUES ($1, $2, 'pending', $3, NOW()) RETURNING id`,
      [req.user.sub, total, JSON.stringify(shippingAddress)]
    );

    // Insert order items
    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, item.productId, item.quantity, item.price]
      );
      // Decrement stock
      await client.query(
        `UPDATE products SET stock_count = stock_count - $1 WHERE id = $2`,
        [item.quantity, item.productId]
      );
    }

    await client.query('COMMIT');

    logger.info('Order created', { orderId: order.id, userId: req.user.sub, total });
    res.status(201).json({ orderId: order.id, total, status: 'pending' });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/orders — current user's orders
ordersRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT o.id, o.total, o.status, o.created_at,
              json_agg(json_build_object(
                'productId', oi.product_id,
                'quantity', oi.quantity,
                'price', oi.price
              )) as items
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.user.sub]
    );
    res.json(rows);
  } catch (err) { next(err); }
});
