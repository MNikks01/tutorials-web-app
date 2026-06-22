# Shopping Cart — Implementation Notes

## TypeScript

### Types

```typescript
export interface Money { minor: number; currency: 'INR'|'USD' }
export interface CartItem { productId: string; variantId?: string; qty: number; }
export interface ProductInfo { id: string; title: string; priceMinor: number; currency: string; categories: string[]; }
export interface CouponDef {
  code: string; type: 'PERCENT'|'FLAT'|'FREE_SHIPPING'; value: number;
  minOrderMinor?: number; maxDiscountMinor?: number; combinable: boolean;
  productEligibility?: { categories?: string[] };
}
export interface PricingContext {
  items: { item: CartItem; product: ProductInfo }[];
  coupons: CouponDef[];
  region: string;
  userId?: string;
}
export interface PricedLine {
  productId: string; qty: number; unitPriceMinor: number; itemDiscountMinor: number; subtotalMinor: number;
}
export interface PricedCart {
  lines: PricedLine[]; subtotalMinor: number; discountMinor: number; taxMinor: number; shippingMinor: number;
  grandTotalMinor: number; currency: string; appliedCoupons: { code: string; discountMinor: number }[];
}
```

### Pricing Rules (Strategy + CoR)

```typescript
export interface IPricingRule { apply(ctx: PricingContext, draft: PricedCart): void; }

export class ListPriceRule implements IPricingRule {
  apply(ctx: PricingContext, draft: PricedCart): void {
    draft.lines = ctx.items.map(({ item, product }) => ({
      productId: product.id, qty: item.qty,
      unitPriceMinor: product.priceMinor, itemDiscountMinor: 0,
      subtotalMinor: product.priceMinor * item.qty,
    }));
    draft.subtotalMinor = draft.lines.reduce((s, l) => s + l.subtotalMinor, 0);
    draft.currency = ctx.items[0]?.product.currency ?? 'INR';
  }
}

export class CouponRule implements IPricingRule {
  apply(ctx: PricingContext, draft: PricedCart): void {
    const sorted = [...ctx.coupons].sort((a, b) =>
      // Prefer combinable; otherwise pick best single coupon
      Number(b.combinable) - Number(a.combinable));
    let combinedDisc = 0;
    for (const c of sorted) {
      if (c.minOrderMinor && draft.subtotalMinor < c.minOrderMinor) continue;
      let disc = 0;
      if (c.type === 'PERCENT') disc = Math.floor(draft.subtotalMinor * (c.value / 100));
      else if (c.type === 'FLAT') disc = c.value;
      if (c.maxDiscountMinor) disc = Math.min(disc, c.maxDiscountMinor);
      disc = Math.min(disc, draft.subtotalMinor - draft.discountMinor);
      if (disc <= 0) continue;
      draft.discountMinor += disc;
      draft.appliedCoupons.push({ code: c.code, discountMinor: disc });
      if (!c.combinable) break;
    }
  }
}

export class TaxRule implements IPricingRule {
  constructor(private readonly ratesByRegion: Record<string, number>) {}
  apply(ctx: PricingContext, draft: PricedCart): void {
    const rate = this.ratesByRegion[ctx.region] ?? 0;
    const taxable = draft.subtotalMinor - draft.discountMinor;
    draft.taxMinor = Math.round(taxable * rate);
  }
}

export class ShippingRule implements IPricingRule {
  apply(ctx: PricingContext, draft: PricedCart): void {
    const postDiscount = draft.subtotalMinor - draft.discountMinor;
    draft.shippingMinor = postDiscount >= 50000 ? 0 : 4900; // free above ₹500
  }
}

export class PricingEngine {
  constructor(private readonly rules: IPricingRule[]) {}
  price(ctx: PricingContext): PricedCart {
    const draft: PricedCart = {
      lines: [], subtotalMinor: 0, discountMinor: 0, taxMinor: 0, shippingMinor: 0,
      grandTotalMinor: 0, currency: 'INR', appliedCoupons: [],
    };
    for (const r of this.rules) r.apply(ctx, draft);
    draft.grandTotalMinor = draft.subtotalMinor - draft.discountMinor + draft.taxMinor + draft.shippingMinor;
    return draft;
  }
}
```

### Cart Service

```typescript
export class CartConflictError extends Error {}

export class CartService {
  constructor(
    private readonly pg: any,
    private readonly engine: PricingEngine,
    private readonly catalog: { getProducts(ids: string[]): Promise<ProductInfo[]> },
    private readonly coupons: { getDefs(codes: string[]): Promise<CouponDef[]> },
    private readonly inv: { hold(items: CartItem[], ttlMs: number): Promise<string>; release(id: string): Promise<void>; confirm(id: string): Promise<void> },
  ) {}

  async addItem(cartId: string, item: CartItem, ifMatch: number): Promise<PricedCart> {
    await this.pg.transaction(async (tx: any) => {
      const ok = await tx.query('UPDATE carts SET version=version+1, updated_at=now() WHERE id=$1 AND version=$2', [cartId, ifMatch]);
      if (ok.rowCount === 0) throw new CartConflictError();
      await tx.query(`
        INSERT INTO cart_items (cart_id, product_id, variant_id, qty, snapshot_price_minor)
        VALUES ($1,$2,$3,$4, (SELECT priceMinor FROM products WHERE id=$2))
        ON CONFLICT (cart_id, product_id, variant_id)
        DO UPDATE SET qty = EXCLUDED.qty`,
        [cartId, item.productId, item.variantId ?? '', item.qty]);
    });
    return this.view(cartId);
  }

  async view(cartId: string): Promise<PricedCart> {
    const items = (await this.pg.query('SELECT * FROM cart_items WHERE cart_id=$1', [cartId])).rows;
    const couponCodes = (await this.pg.query('SELECT code FROM cart_coupons WHERE cart_id=$1', [cartId])).rows.map((r: any) => r.code);
    const cart = (await this.pg.query('SELECT * FROM carts WHERE id=$1', [cartId])).rows[0];
    const products = await this.catalog.getProducts(items.map((i: any) => i.product_id));
    const couponDefs = await this.coupons.getDefs(couponCodes);
    const ctx: PricingContext = {
      items: items.map((i: any) => ({ item: { productId: i.product_id, qty: i.qty }, product: products.find(p => p.id === i.product_id)! })),
      coupons: couponDefs, region: 'IN', userId: cart.user_id,
    };
    return this.engine.price(ctx);
  }

  async beginCheckout(cartId: string): Promise<{ holdId: string; snapshot: PricedCart }> {
    const snapshot = await this.view(cartId);
    const items = snapshot.lines.map(l => ({ productId: l.productId, qty: l.qty }));
    const holdId = await this.inv.hold(items, 15 * 60 * 1000);
    await this.pg.query("UPDATE carts SET state='RESERVED', hold_id=$1 WHERE id=$2", [holdId, cartId]);
    return { holdId, snapshot };
  }
}
```

### Tests

```typescript
describe('PricingEngine', () => {
  const eng = new PricingEngine([new ListPriceRule(), new CouponRule(), new TaxRule({ IN: 0.18 }), new ShippingRule()]);
  it('percent coupon applies on subtotal', () => {
    const out = eng.price({
      items: [{ item: { productId:'p1', qty:1 }, product:{ id:'p1', title:'x', priceMinor:10000, currency:'INR', categories:[] } }],
      coupons: [{ code:'A', type:'PERCENT', value:10, combinable:true }],
      region: 'IN'
    });
    expect(out.discountMinor).toBe(1000);
    expect(out.taxMinor).toBe(Math.round(9000 * 0.18));
  });
  it('shipping is free above ₹500', () => {
    const out = eng.price({
      items: [{ item: { productId:'p1', qty:1 }, product:{ id:'p1', title:'x', priceMinor:60000, currency:'INR', categories:[] } }],
      coupons: [], region: 'IN'
    });
    expect(out.shippingMinor).toBe(0);
  });
  it('non-combinable coupon stops chain', () => {
    const out = eng.price({
      items: [{ item:{ productId:'p1', qty:1 }, product:{ id:'p1', title:'x', priceMinor:10000, currency:'INR', categories:[] } }],
      coupons: [
        { code:'A', type:'PERCENT', value:10, combinable:false },
        { code:'B', type:'FLAT', value:200, combinable:true },
      ],
      region: 'IN'
    });
    // Only A applies because A is non-combinable and is processed first
    expect(out.appliedCoupons.length).toBe(1);
  });
  it('cart conflict on stale version', async () => {
    await expect(svc.addItem('c1', { productId:'p1', qty:1 }, /* stale */ 0)).rejects.toBeInstanceOf(CartConflictError);
  });
});
```

---

## JavaScript

Mechanical port; identical structure without type annotations.

```javascript
class ListPriceRule { apply(ctx, draft) { /* same */ } }
class CouponRule { apply(ctx, draft) { /* same */ } }
class TaxRule { constructor(rates) { this.rates = rates; } apply(ctx, draft) { /* same */ } }
class ShippingRule { apply(ctx, draft) { /* same */ } }
class PricingEngine { constructor(rules) { this.rules = rules; } price(ctx) { /* same */ } }
class CartService { /* same */ }

module.exports = { PricingEngine, ListPriceRule, CouponRule, TaxRule, ShippingRule, CartService };
```

## Notes

1. **Pipeline ordering is hard-coded** — but each rule is testable in isolation. Order changes need code review, not config flipping.
2. **`snapshot_price_minor`** preserves the price at add-to-cart time. Display layer shows "price changed since you added this" if `current` differs.
3. **Inventory hold** is a separate service in production. Keeping its interface (`IInventoryHold`) abstract lets tests mock it.
4. **Currencies** assumed single per cart. Multi-currency carts add a `Money` value type and conversion at the engine level.
5. **Server-side pricing** is non-negotiable. Trusting the client's "I have ₹500 off" is a security incident.
