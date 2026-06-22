/**
 * RDS PostgreSQL Service
 * Module 05: Databases — RDS
 *
 * Uses pg (node-postgres) with connection pooling
 * Password retrieved from AWS Secrets Manager (see Module 07)
 */

const { Pool } = require('pg');

// ============================================================
// Connection Pool Setup
// ============================================================

let pool = null;

async function getPool() {
  if (pool) return pool;

  // In production, get password from Secrets Manager (Module 07)
  // For now, using environment variables
  pool = new Pool({
    host:     process.env.RDS_HOST,      // RDS endpoint (from Terraform output)
    port:     parseInt(process.env.RDS_PORT) || 5432,
    database: process.env.RDS_DATABASE,
    user:     process.env.RDS_USERNAME,
    password: process.env.RDS_PASSWORD,  // Use Secrets Manager in production!

    // Connection pool settings
    max: 20,                     // Max connections (watch RDS limits!)
    min: 2,                      // Keep min alive
    idleTimeoutMillis: 30000,    // Close idle connections after 30s
    connectionTimeoutMillis: 5000, // Fail fast if can't connect

    // SSL — ALWAYS use in production
    ssl: process.env.NODE_ENV === 'production' ? {
      rejectUnauthorized: true,
      // Download from: https://truststore.pki.rds.amazonaws.com/
      ca: process.env.RDS_SSL_CERT,
    } : false,
  });

  // Test connection on startup
  const client = await pool.connect();
  console.log('✅ PostgreSQL connected');
  client.release();

  // Handle pool errors
  pool.on('error', (err) => {
    console.error('Unexpected PG pool error:', err.message);
  });

  return pool;
}

// ============================================================
// Helper: Execute a query
// ============================================================

async function query(text, params = []) {
  const db = await getPool();
  const start = Date.now();

  try {
    const result = await db.query(text, params);
    const duration = Date.now() - start;

    if (duration > 1000) {
      console.warn('Slow query detected:', { text, duration, rows: result.rowCount });
    }

    return result;
  } catch (err) {
    console.error('Query error:', { text, params, error: err.message });
    throw err;
  }
}

// ============================================================
// Helper: Transaction wrapper
// ============================================================

async function withTransaction(fn) {
  const db = await getPool();
  const client = await db.connect();

  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================
// Schema Setup (run once on deployment)
// ============================================================

async function runMigrations() {
  console.log('Running database migrations...');

  // Enable UUID extension
  await query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

  // Users table
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name        VARCHAR(255) NOT NULL,
      email       VARCHAR(255) UNIQUE NOT NULL,
      password    VARCHAR(255) NOT NULL,
      avatar_url  TEXT,
      status      VARCHAR(50) DEFAULT 'active',
      created_at  TIMESTAMPTZ DEFAULT NOW(),
      updated_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // Indexes
  await query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
  await query('CREATE INDEX IF NOT EXISTS idx_users_status ON users(status)');

  // Products table (example)
  await query(`
    CREATE TABLE IF NOT EXISTS products (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name        VARCHAR(500) NOT NULL,
      description TEXT,
      price       DECIMAL(10,2) NOT NULL,
      stock       INTEGER DEFAULT 0,
      category    VARCHAR(100),
      images      TEXT[],
      metadata    JSONB DEFAULT '{}',
      created_at  TIMESTAMPTZ DEFAULT NOW(),
      updated_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await query('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)');
  await query('CREATE INDEX IF NOT EXISTS idx_products_metadata ON products USING gin(metadata)');

  // Auto-update updated_at
  await query(`
    CREATE OR REPLACE FUNCTION update_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
    $$ LANGUAGE plpgsql
  `);

  await query(`
    DROP TRIGGER IF EXISTS users_updated_at ON users;
    CREATE TRIGGER users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION update_updated_at()
  `);

  console.log('✅ Migrations complete');
}

// ============================================================
// Users CRUD
// ============================================================

const usersRDS = {
  async create({ name, email, password }) {
    const { rows } = await query(
      `INSERT INTO users (name, email, password) VALUES ($1, $2, $3)
       RETURNING id, name, email, status, created_at`,
      [name, email.toLowerCase(), password]
    );
    return rows[0];
  },

  async findByEmail(email) {
    const { rows } = await query(
      'SELECT * FROM users WHERE email = $1 LIMIT 1',
      [email.toLowerCase()]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await query(
      'SELECT id, name, email, avatar_url, status, created_at FROM users WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  },

  async update(id, updates) {
    const allowed = ['name', 'avatar_url'];
    const fields = Object.keys(updates).filter(k => allowed.includes(k));
    if (!fields.length) throw new Error('No valid fields to update');

    const setClause = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
    const values = fields.map(f => updates[f]);

    const { rows } = await query(
      `UPDATE users SET ${setClause} WHERE id = $1
       RETURNING id, name, email, avatar_url, status, updated_at`,
      [id, ...values]
    );
    return rows[0];
  },

  async paginate({ page = 1, limit = 20, status = 'active' }) {
    const offset = (page - 1) * limit;
    const [{ rows }, { rows: countRows }] = await Promise.all([
      query(
        'SELECT id, name, email, status, created_at FROM users WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [status, limit, offset]
      ),
      query('SELECT COUNT(*) FROM users WHERE status = $1', [status]),
    ]);

    return {
      users: rows,
      total: parseInt(countRows[0].count),
      page,
      pages: Math.ceil(parseInt(countRows[0].count) / limit),
    };
  },
};

// ============================================================
// Transaction example: Create order with inventory check
// ============================================================

async function createOrderTransaction(userId, orderItems) {
  return withTransaction(async (client) => {
    // 1. Verify and lock inventory
    for (const item of orderItems) {
      const { rows } = await client.query(
        'SELECT stock FROM products WHERE id = $1 FOR UPDATE',
        [item.productId]
      );

      if (!rows[0] || rows[0].stock < item.quantity) {
        throw new Error(`Insufficient stock for product ${item.productId}`);
      }
    }

    // 2. Deduct inventory
    for (const item of orderItems) {
      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2',
        [item.quantity, item.productId]
      );
    }

    // 3. Create order
    const { rows: [order] } = await client.query(
      `INSERT INTO orders (user_id, items, status, total)
       VALUES ($1, $2, 'pending', $3) RETURNING *`,
      [userId, JSON.stringify(orderItems), orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0)]
    );

    return order;
  });
}

module.exports = {
  query,
  withTransaction,
  runMigrations,
  usersRDS,
  createOrderTransaction,
  getPool,
};
