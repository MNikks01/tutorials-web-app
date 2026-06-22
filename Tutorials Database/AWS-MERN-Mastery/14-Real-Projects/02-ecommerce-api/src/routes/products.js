// src/routes/products.js — PostgreSQL-backed product catalog
import express from 'express';
import { db } from '../server.js';
import { requireAuth } from '../middleware/auth.js';

export const productsRouter = express.Router();

// GET /api/products?page=1&limit=20&category=electronics&minPrice=0&maxPrice=1000
productsRouter.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, category, minPrice, maxPrice, search } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const params = [];
    const conditions = ['p.active = true'];

    if (category) { params.push(category); conditions.push(`p.category = $${params.length}`); }
    if (minPrice)  { params.push(parseFloat(minPrice)); conditions.push(`p.price >= $${params.length}`); }
    if (maxPrice)  { params.push(parseFloat(maxPrice)); conditions.push(`p.price <= $${params.length}`); }
    if (search)    { params.push(`%${search}%`); conditions.push(`p.name ILIKE $${params.length}`); }

    const where = conditions.join(' AND ');
    params.push(parseInt(limit), offset);

    const { rows: products } = await db.query(
      `SELECT p.id, p.name, p.slug, p.price, p.compare_at_price,
              p.category, p.images[1] as thumbnail, p.stock_count,
              p.rating_avg, p.rating_count
       FROM products p
       WHERE ${where}
       ORDER BY p.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const { rows: [{ count }] } = await db.query(
      `SELECT COUNT(*) FROM products p WHERE ${where}`,
      params.slice(0, -2)
    );

    res.json({ products, total: parseInt(count), page: parseInt(page) });
  } catch (err) { next(err); }
});

// GET /api/products/:slug
productsRouter.get('/:slug', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT * FROM products WHERE slug = $1 AND active = true`,
      [req.params.slug]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// POST /api/products (admin only)
productsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    if (!req.user['cognito:groups']?.includes('admin')) {
      return res.status(403).json({ error: 'Admin required' });
    }

    const { name, description, price, category, images, stockCount } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const { rows: [product] } = await db.query(
      `INSERT INTO products (name, slug, description, price, category, images, stock_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [name, slug, description, price, category, images || [], stockCount || 0]
    );

    res.status(201).json(product);
  } catch (err) { next(err); }
});
