# Enterprise Project: Ecommerce Automation System

## Overview

Build a comprehensive automation system for an ecommerce operation covering order management, inventory synchronization, customer support, marketing automation, and analytics. This integrates Shopify as the storefront with n8n orchestrating all backend automation.

## Requirements

### Functional
- Order lifecycle automation: new order → fulfillment → shipping → delivery → review request
- Inventory sync between Shopify, warehouse system, and supplier feeds
- Customer support bot: handle common queries (order status, returns, shipping) with AI
- Abandoned cart recovery: multi-step email sequence
- Review and UGC collection: post-delivery email sequence
- Marketing: segmented campaigns based on purchase history

### Non-Functional
- Process 1,000+ orders/day during peak (Black Friday)
- Sub-second webhook processing for order events
- Zero duplicate orders or inventory miscounts
- PCI-DSS awareness (never store card data in n8n)

### Tools
- **n8n** (self-hosted, queue mode) — orchestration
- **Shopify** — storefront and order management
- **Stripe** — payment processing (via Shopify)
- **SendGrid** — transactional and marketing email
- **Slack** — team notifications
- **Google Sheets** — reporting and inventory overflow
- **OpenAI** — customer support AI, review analysis
- **ShipStation / ShipBob API** — fulfillment
- **PostgreSQL** — analytics data warehouse

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                 Ecommerce Automation System                       │
│                                                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │ Shopify  │  │ ShipStn  │  │ Supplier │  │ Customer │       │
│  │ Webhooks │  │ Webhooks │  │ Feed     │  │ Emails   │       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
│       │              │              │              │              │
│       ▼              ▼              ▼              ▼              │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    n8n Cluster                             │   │
│  │                                                           │   │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────────────┐   │   │
│  │  │ Order      │ │ Inventory  │ │ Customer Support   │   │   │
│  │  │ Pipeline   │ │ Sync       │ │ AI Bot             │   │   │
│  │  └────────────┘ └────────────┘ └────────────────────┘   │   │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────────────┐   │   │
│  │  │ Abandoned  │ │ Marketing  │ │ Analytics          │   │   │
│  │  │ Cart       │ │ Campaigns  │ │ Pipeline           │   │   │
│  │  └────────────┘ └────────────┘ └────────────────────┘   │   │
│  └───────────────────────┬──────────────────────────────────┘   │
│                           │                                      │
│  ┌──────────┐  ┌─────────┴┐  ┌──────────┐  ┌──────────┐      │
│  │ SendGrid │  │PostgreSQL│  │  Slack   │  │  Sheets  │      │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘      │
└─────────────────────────────────────────────────────────────────┘
```

## Workflow Breakdown

### Workflow 1: Order Processing Pipeline

```
Shopify Webhook: orders/create
    │
    ▼
┌──────────────────┐
│ Validate Order   │─── Check: payment status, shipping address,
│ (Code node)      │    inventory availability, fraud signals
└──┬───────┬───────┘
   │       │
  Valid   Invalid
   │       │
   │       ▼
   │    Flag for manual review + Slack alert
   │
   ▼
┌──────────────────┐
│ Enrich Order     │─── Add: customer history (repeat buyer?),
│ Data             │    LTV, segment, shipping zone
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Route by Type    │
│ (Switch node)    │
└──┬────┬────┬─────┘
   │    │    │
 Digital Physical  Subscription
   │    │    │
   ▼    ▼    ▼

Digital:                Physical:                  Subscription:
  │                       │                          │
  ▼                       ▼                          ▼
Send download         Send to ShipStation        Activate in billing
link via email        via API                    system + send
  │                       │                      welcome series
  ▼                       ▼
Fulfill in            Wait for shipping
Shopify               confirmation webhook
  │                       │
  ▼                       ▼
Confirmation          Update Shopify with
email                 tracking number
                          │
                          ▼
                      Shipping notification
                      email to customer
```

**Order Validation Code Node:**

```javascript
const order = $json;

const checks = {
  payment_valid: order.financial_status === 'paid',
  has_address: !!order.shipping_address?.address1,
  not_test: !order.test,
  reasonable_total: order.total_price < 10000, // Flag orders > $10k
  valid_email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)
};

const allValid = Object.values(checks).every(v => v);

// Idempotency check: store order ID to prevent double-processing
const orderKey = `order_${order.id}`;

return [{
  json: {
    ...order,
    validation: checks,
    is_valid: allValid,
    order_key: orderKey,
    is_repeat_customer: order.customer?.orders_count > 1,
    customer_ltv: parseFloat(order.customer?.total_spent || 0)
  }
}];
```

### Workflow 2: Inventory Synchronization

```
Schedule: Every 30 minutes
    │
    ▼
┌──────────────────┐
│ Fetch Shopify    │─── GET /admin/api/products.json
│ Inventory        │    (paginate through all products)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Fetch Warehouse  │─── ShipStation/warehouse API
│ Stock Levels     │    Get actual stock counts
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Compare &        │─── Code node: find mismatches
│ Reconcile        │    Track: Shopify qty vs warehouse qty
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Update Shopify   │─── PUT inventory levels for
│ Inventory        │    mismatched products
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Low Stock        │─── IF any product < reorder threshold:
│ Alerts           │    • Slack alert to ops team
│                  │    • Email to supplier (auto-reorder)
│                  │    • Update Google Sheet tracker
└──────────────────┘
```

**Inventory Reconciliation Code:**

```javascript
const shopifyProducts = $('Fetch Shopify Inventory').all();
const warehouseStock = $('Fetch Warehouse Stock').all();

const warehouseMap = {};
for (const item of warehouseStock) {
  warehouseMap[item.json.sku] = item.json.quantity;
}

const updates = [];
const alerts = [];

for (const product of shopifyProducts) {
  const sku = product.json.sku;
  const shopifyQty = product.json.inventory_quantity;
  const warehouseQty = warehouseMap[sku] || 0;
  
  if (shopifyQty !== warehouseQty) {
    updates.push({
      json: {
        inventory_item_id: product.json.inventory_item_id,
        location_id: product.json.location_id,
        available: warehouseQty,
        sku: sku,
        previous: shopifyQty,
        new: warehouseQty
      }
    });
  }
  
  if (warehouseQty < (product.json.reorder_point || 10)) {
    alerts.push({
      json: {
        sku: sku,
        product_name: product.json.title,
        current_stock: warehouseQty,
        reorder_point: product.json.reorder_point || 10,
        suggested_order: product.json.reorder_quantity || 50
      }
    });
  }
}

// Output 1: inventory updates, Output 2: low stock alerts
return [updates, alerts];
```

### Workflow 3: Abandoned Cart Recovery

```
Shopify Webhook: checkouts/create (then no orders/create within 1 hour)
    │
    ▼
┌──────────────────┐
│ Wait 1 Hour      │─── Check if order was placed
└──┬───────┬───────┘
   │       │
 Ordered  Abandoned
   │       │
   ▼       ▼
 Stop    Continue

Abandoned Cart Sequence:
    │
    ▼
┌──────────────────┐
│ Email 1          │─── "Did you forget something?"
│ (1 hour)         │    Include: cart items, images, checkout link
└────────┬─────────┘
         │
    ┌────▼────┐
    │ Ordered?│─── Check Shopify: did they complete checkout?
    └──┬───┬──┘
      No  Yes → Stop
       │
       ▼
┌──────────────────┐
│ Wait 24 Hours    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Email 2          │─── "Your cart is waiting"
│ (24 hours)       │    Include: cart items + 10% discount code
└────────┬─────────┘
         │
    ┌────▼────┐
    │ Ordered?│
    └──┬───┬──┘
      No  Yes → Stop
       │
       ▼
┌──────────────────┐
│ Wait 48 Hours    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Email 3          │─── "Last chance — 15% off expires tonight"
│ (72 hours total) │    Urgency + larger discount
└──────────────────┘
```

**Discount Code Generation (Code Node):**

```javascript
// Generate unique discount code via Shopify API
const code = `CART-${$json.checkout_token.slice(0, 8).toUpperCase()}`;

return [{
  json: {
    discount_code: code,
    discount_percent: $json.email_number === 2 ? 10 : 15,
    checkout_url: `${$json.abandoned_checkout_url}&discount=${code}`,
    expires: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
  }
}];
```

### Workflow 4: AI Customer Support Bot

```
Trigger: Customer email to support@store.com (Gmail webhook)
    │
    ▼
┌──────────────────┐
│ Parse Email      │─── Extract: sender, subject, body, order number
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Lookup Customer  │─── Shopify API: find customer by email
│ Context          │    Get: recent orders, open tickets, LTV
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ AI Agent         │─── OpenAI with tools:
│                  │    • lookup_order(order_number) → status, tracking
│                  │    • check_return_eligibility(order_id) → yes/no
│                  │    • get_shipping_estimate(zip) → days
│                  │    • check_inventory(product_id) → in stock?
│                  │
│                  │    System prompt: "You are a helpful customer
│                  │    support agent for [Store]. Be friendly,
│                  │    concise. If you can't resolve, say you'll
│                  │    escalate to a human."
└──┬───────┬───────┘
   │       │
Resolved  Needs human
   │       │
   ▼       ▼
Draft    Escalate:
reply    → Forward to human agent
email    → Slack alert #support
   │     → Tag in helpdesk
   ▼
┌──────────────────┐
│ Human Review     │─── Wait for approval (Slack button)
│ (optional)       │    OR auto-send if confidence > 0.9
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Send Reply       │─── Gmail: reply to thread
│                  │    Log: interaction in PostgreSQL
└──────────────────┘
```

### Workflow 5: Post-Purchase Marketing

```
Trigger: Shopify webhook orders/fulfilled
    │
    ▼
┌──────────────────┐
│ Wait for         │─── Estimated delivery + 2 days
│ Delivery         │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Review Request   │─── SendGrid: "How was your order?"
│ Email            │    Include: product images, review link,
│                  │    photo upload incentive
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Wait 14 Days     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Cross-Sell       │─── AI recommends related products
│ Email            │    based on purchase history
│                  │    "Customers who bought X also loved Y"
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Segment Update   │─── Update customer tags in Shopify:
│                  │    repeat_buyer, high_value, product_category
│                  │    Used for future campaign targeting
└──────────────────┘
```

**AI Product Recommendation (Code Node):**

```javascript
const customer = $json;
const purchasedProducts = customer.orders.flatMap(o => 
  o.line_items.map(li => ({
    product_id: li.product_id,
    title: li.title,
    category: li.vendor
  }))
);

const purchasedIds = new Set(purchasedProducts.map(p => p.product_id));
const categories = [...new Set(purchasedProducts.map(p => p.category))];

// Fetch products in same categories not yet purchased
// (This would be an HTTP request to Shopify in practice)
return [{
  json: {
    customer_email: customer.email,
    purchased_categories: categories,
    exclude_product_ids: [...purchasedIds],
    prompt: `Based on purchases in categories: ${categories.join(', ')}. 
             Suggest 3 complementary products. Customer has spent $${customer.total_spent} total.`
  }
}];
```

### Workflow 6: Analytics Pipeline

```
Schedule: Daily at 3 AM UTC
    │
    ▼
┌──────────────────┐
│ Fetch Yesterday  │─── Shopify API: orders, customers, products
│ Data             │    for date range: yesterday 00:00 to 23:59
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Calculate        │─── Code node: compute KPIs
│ Metrics          │    • Revenue, AOV, order count
│                  │    • New vs returning customers
│                  │    • Top products, categories
│                  │    • Conversion rate (if traffic data available)
│                  │    • Cart abandonment rate
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Store in         │─── PostgreSQL: INSERT INTO daily_metrics
│ PostgreSQL       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Update Google    │─── Append row to shared reporting sheet
│ Sheet            │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Daily Summary    │─── Slack #ecommerce-metrics:
│ to Slack         │    Revenue: $X | Orders: Y | AOV: $Z
│                  │    vs yesterday: +/-% 
│                  │    Top product: [name]
└──────────────────┘
```

## Testing Strategy

| Test | Method |
|------|--------|
| Order processing | Use Shopify test mode, create test orders |
| Inventory sync | Mock warehouse API, verify reconciliation |
| Abandoned cart | Create test checkout, verify email sequence timing |
| AI support bot | Send test emails, verify response quality |
| Load test | Simulate Black Friday: 100 orders/minute for 30 min |
| Failure modes | Kill ShipStation API, verify graceful degradation |

## Deployment

```yaml
# Key n8n settings for ecommerce
environment:
  - EXECUTIONS_MODE=queue
  - QUEUE_BULL_REDIS_HOST=redis
  - N8N_METRICS=true
  - EXECUTIONS_DATA_PRUNE=true
  - EXECUTIONS_DATA_MAX_AGE=336  # 14 days
  
  # Shopify webhook verification
  - SHOPIFY_WEBHOOK_SECRET=${SHOPIFY_SECRET}
```

**Shopify Webhook Verification (Code Node at start of every Shopify workflow):**

```javascript
const crypto = require('crypto');
const hmac = crypto.createHmac('sha256', process.env.SHOPIFY_WEBHOOK_SECRET);
hmac.update($json.rawBody);
const calculated = hmac.digest('base64');

if (calculated !== $json.headers['x-shopify-hmac-sha256']) {
  throw new Error('Invalid Shopify webhook signature');
}

return [$json];
```

## Common Issues

1. **Shopify webhook ordering** — Events can arrive out of order. An `orders/updated` may arrive before `orders/create`. Use database state to handle this.
2. **Inventory race conditions** — Two orders for the last item can both pass validation. Use database-level locks or Shopify's inventory reservation API.
3. **SendGrid rate limits** — 100 emails/second on most plans. Queue emails during flash sales.
4. **Abandoned cart false positives** — Customer may have multiple tabs open. Check order status right before sending each recovery email.
5. **Discount code abuse** — Set single-use, minimum order value, and expiry on generated codes.

## Extensions

- Add SMS notifications via Twilio for shipping updates
- Build a returns portal with RMA number generation
- Add product recommendation engine using collaborative filtering
- Create a supplier portal that auto-generates POs when stock is low
- Build a dynamic pricing engine that adjusts based on inventory levels and demand

## Further Reading

- [Shopify Admin API](https://shopify.dev/docs/api/admin-rest)
- [Shopify Webhooks](https://shopify.dev/docs/apps/webhooks)
- [ShipStation API](https://www.shipstation.com/docs/api/)
- [SendGrid Dynamic Templates](https://docs.sendgrid.com/ui/sending-email/how-to-send-an-email-with-dynamic-templates)
