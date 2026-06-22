# Project 02: ShopWave — Production E-Commerce API

A complete e-commerce backend using the full MERN stack on AWS. Covers the patterns you'll use in 80% of real production apps.

## What You'll Build

```
React Frontend (CloudFront + S3)
        │
        ▼
   ALB (HTTPS)
        │
   ECS Fargate
   Express API
        │
   ┌────┼────────────────────────────────────────┐
   ▼    ▼                    ▼                   ▼
  RDS  ElastiCache        S3 (product       SQS → Lambda
 (PG)  Redis              images)           (order emails
  │    (cart +             │                 via SES)
  │    sessions)           ▼
  │                   CloudFront
  ▼                   (image CDN)
Secrets Manager
```

## AWS Services Used

- **ECS Fargate** — containerized Node.js API, auto-scaling
- **RDS PostgreSQL** — products, orders, users (relational data)
- **ElastiCache Redis** — shopping cart, rate limiting, session store
- **S3 + CloudFront** — product image storage and CDN delivery
- **SQS + Lambda** — async order confirmation emails (via SES)
- **Cognito** — customer authentication
- **Secrets Manager** — DB credentials, Stripe secret key
- **GitHub Actions** — CI/CD pipeline

## API Endpoints

```
Auth (Cognito-backed):
  POST /api/auth/register
  POST /api/auth/login
  POST /api/auth/refresh

Products:
  GET  /api/products              - list with pagination/filters
  GET  /api/products/:id          - single product
  POST /api/products              - create (admin only)
  PUT  /api/products/:id          - update (admin only)
  POST /api/products/:id/images   - upload product image

Cart (Redis-backed):
  GET  /api/cart                  - get current cart
  POST /api/cart/items            - add item
  PUT  /api/cart/items/:id        - update quantity
  DELETE /api/cart/items/:id      - remove item
  DELETE /api/cart                - clear cart

Orders:
  POST /api/orders                - create order (validates stock → deducts → creates)
  GET  /api/orders                - list user's orders
  GET  /api/orders/:id            - order detail
  POST /api/orders/:id/pay        - process payment (Stripe)

Admin:
  GET  /api/admin/orders          - all orders with filters
  PUT  /api/admin/orders/:id/status - update order status
  GET  /api/admin/analytics       - sales metrics
```

## Key Implementation Patterns

### Shopping Cart in Redis
```javascript
// services/cartService.js
const { createClient } = require('redis');

const redis = createClient({
  url: process.env.REDIS_URL,
  socket: { tls: true }  // ElastiCache requires TLS
});

const CART_TTL = 7 * 24 * 60 * 60; // 7 days

const cartService = {
  async getCart(userId) {
    const data = await redis.get(`cart:${userId}`);
    return data ? JSON.parse(data) : { items: [], total: 0 };
  },

  async addItem(userId, productId, quantity) {
    const cart = await this.getCart(userId);
    const existingItem = cart.items.find(i => i.productId === productId);

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      // Get product from DB to validate and get price
      const product = await Product.findByPk(productId);
      if (!product || product.stock < quantity) {
        throw new Error('Product unavailable or insufficient stock');
      }
      cart.items.push({
        productId,
        name: product.name,
        price: product.price,
        quantity,
        imageUrl: product.imageUrl,
      });
    }

    cart.total = cart.items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    await redis.setEx(`cart:${userId}`, CART_TTL, JSON.stringify(cart));
    return cart;
  },

  async clearCart(userId) {
    await redis.del(`cart:${userId}`);
  }
};
```

### Atomic Order Creation (PostgreSQL transaction)
```javascript
// services/orderService.js
async function createOrder(userId, cartItems, paymentIntentId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Lock product rows to prevent race conditions
    const productIds = cartItems.map(i => i.productId);
    const { rows: products } = await client.query(
      `SELECT id, stock, price FROM products WHERE id = ANY($1) FOR UPDATE`,
      [productIds]
    );

    // Validate stock for all items
    for (const item of cartItems) {
      const product = products.find(p => p.id === item.productId);
      if (!product || product.stock < item.quantity) {
        throw new Error(`Insufficient stock for product ${item.productId}`);
      }
    }

    // Deduct stock for all items
    for (const item of cartItems) {
      await client.query(
        `UPDATE products SET stock = stock - $1 WHERE id = $2`,
        [item.quantity, item.productId]
      );
    }

    // Create order
    const total = cartItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    const { rows: [order] } = await client.query(
      `INSERT INTO orders (user_id, status, total, payment_intent_id)
       VALUES ($1, 'confirmed', $2, $3) RETURNING *`,
      [userId, total, paymentIntentId]
    );

    // Create order items
    for (const item of cartItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, item.productId, item.quantity, item.price]
      );
    }

    await client.query('COMMIT');

    // Async: send confirmation email via SQS
    await sqsClient.send(new SendMessageCommand({
      QueueUrl: process.env.ORDER_QUEUE_URL,
      MessageBody: JSON.stringify({ orderId: order.id, userId }),
    }));

    return order;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
```

### SQS → Lambda Order Email
```javascript
// lambda/order-notifications/handler.js
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
const ses = new SESClient({ region: process.env.AWS_REGION });

exports.handler = async (event) => {
  for (const record of event.Records) {
    const { orderId, userId } = JSON.parse(record.body);

    // Fetch order details from DB
    const order = await getOrderWithItems(orderId);
    const user = await getUserById(userId);

    // Send confirmation email
    await ses.send(new SendEmailCommand({
      Source: 'orders@shopwave.com',
      Destination: { ToAddresses: [user.email] },
      Message: {
        Subject: { Data: `Order #${orderId} Confirmed!` },
        Body: {
          Html: { Data: buildOrderEmailHTML(order) }
        }
      }
    }));

    console.log(JSON.stringify({ orderId, email: user.email, status: 'sent' }));
  }
};
```

### Product Image Upload Flow
```javascript
// Frontend: React component uploads directly to S3
// Backend: generates presigned URL with image constraints

// POST /api/products/:id/images
async function getProductImageUploadUrl(req, res) {
  const { productId } = req.params;
  const { contentType, fileName } = req.body;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
    return res.status(400).json({ error: 'Only JPEG, PNG, WebP allowed' });
  }

  const key = `products/${productId}/${Date.now()}-${fileName}`;

  const command = new PutObjectCommand({
    Bucket: process.env.PRODUCT_IMAGES_BUCKET,
    Key: key,
    ContentType: contentType,
    Metadata: { productId, uploadedBy: req.user.id },
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
  const publicUrl = `${process.env.CLOUDFRONT_URL}/${key}`;

  res.json({ uploadUrl, publicUrl, key });
}
```

## Database Schema (PostgreSQL)

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cognito_sub VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  role VARCHAR(50) DEFAULT 'customer',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  category VARCHAR(100),
  images JSONB DEFAULT '[]',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_price ON products(price);
CREATE INDEX idx_products_metadata ON products USING GIN(metadata);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  status VARCHAR(50) DEFAULT 'pending',
  total DECIMAL(10,2) NOT NULL,
  payment_intent_id VARCHAR(255),
  shipping_address JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id),
  product_id UUID REFERENCES products(id),
  quantity INTEGER NOT NULL,
  price DECIMAL(10,2) NOT NULL
);
```

## Deployment Steps

```bash
# 1. Infrastructure
cd terraform && terraform init && terraform apply

# 2. Database migrations
docker run --rm \
  -e DATABASE_URL=$DATABASE_URL \
  shopwave-api:latest node migrate.js

# 3. Build and push image
docker build -t shopwave-api .
aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_URL
docker tag shopwave-api:latest $ECR_URL/shopwave-api:latest
docker push $ECR_URL/shopwave-api:latest

# 4. Deploy to ECS
aws ecs update-service \
  --cluster shopwave-cluster \
  --service shopwave-api \
  --force-new-deployment

# 5. Verify
curl https://api.shopwave.com/health
```

## Production Checklist

- [ ] Rate limiting on all endpoints (general: 100/15min, auth: 10/15min)
- [ ] Stripe webhook signature verification
- [ ] Idempotency keys on order creation (prevent double-charging)
- [ ] Cart TTL configured in Redis (items expire after 7 days)
- [ ] Stock deduction uses DB transaction (prevents overselling)
- [ ] Product images validated (type + size) before presigned URL issued
- [ ] Admin endpoints protected by Cognito group check (`Admins` group)
- [ ] SQS dead-letter queue for failed order emails
- [ ] CloudWatch alarms: error rate, latency, DB connections, SQS queue depth
