# Coupon Management — Implementation Notes

## TypeScript

```typescript
export interface ICouponContext { userId: string; cartSubtotalMinor: number; cartItems: { sku: string; qty: number; categories: string[] }[]; region: string; userSegments: string[]; isFirstOrder: boolean; appliedCoupons: string[]; }

export interface IRule { matches(ctx: ICouponContext, coupon: any): boolean; }

export class ScheduleRule implements IRule {
  matches(_ctx: ICouponContext, c: any): boolean {
    const now = Date.now();
    return (!c.valid_from || now >= +new Date(c.valid_from)) && (!c.valid_to || now <= +new Date(c.valid_to));
  }
}
export class MinOrderRule implements IRule {
  matches(ctx: ICouponContext, c: any): boolean { return !c.min_order_minor || ctx.cartSubtotalMinor >= c.min_order_minor; }
}
export class UserSegmentRule implements IRule {
  constructor(private readonly segment: string) {}
  matches(ctx: ICouponContext, _c: any): boolean { return ctx.userSegments.includes(this.segment); }
}
export class ProductScopeRule implements IRule {
  constructor(private readonly categories: string[]) {}
  matches(ctx: ICouponContext, _c: any): boolean { return ctx.cartItems.some(i => i.categories.some(c => this.categories.includes(c))); }
}

export class ValidationPipeline {
  validate(coupon: any, ctx: ICouponContext): { ok: boolean; reason?: string } {
    if (coupon.status !== 'ACTIVE') return { ok: false, reason: 'NOT_ACTIVE' };
    if (coupon.usage_limit && coupon.used >= coupon.usage_limit) return { ok: false, reason: 'CAP_EXHAUSTED' };
    const rules: IRule[] = [new ScheduleRule(), new MinOrderRule(), ...(coupon.rules ?? []).map(this.parse)];
    for (const r of rules) if (!r.matches(ctx, coupon)) return { ok: false, reason: r.constructor.name };
    if (!coupon.combinable && ctx.appliedCoupons.some(_ => true)) return { ok: false, reason: 'NOT_COMBINABLE' };
    return { ok: true };
  }
  private parse = (spec: any): IRule => {
    switch (spec.type) {
      case 'USER_SEGMENT': return new UserSegmentRule(spec.segment);
      case 'PRODUCT_SCOPE': return new ProductScopeRule(spec.categories);
      default: return { matches: () => true };
    }
  };
}

export interface IDiscountCalculator { compute(coupon: any, ctx: ICouponContext): number; }

export class PercentDiscount implements IDiscountCalculator {
  compute(c: any, ctx: ICouponContext): number {
    const raw = Math.floor(ctx.cartSubtotalMinor * (Number(c.value) / 100));
    return c.max_discount_minor ? Math.min(raw, c.max_discount_minor) : raw;
  }
}
export class FlatDiscount implements IDiscountCalculator {
  compute(c: any, ctx: ICouponContext): number { return Math.min(Number(c.value), ctx.cartSubtotalMinor); }
}

export class RedemptionService {
  constructor(private readonly pg: any, private readonly pipeline: ValidationPipeline, private readonly calculators: Record<string, IDiscountCalculator>) {}

  async redeem(code: string, ctx: ICouponContext, orderId: string): Promise<{ discountMinor: number; redemptionId: string }> {
    return await this.pg.transaction(async (tx: any) => {
      const c = (await tx.query('SELECT * FROM coupons WHERE code=$1 FOR UPDATE', [code])).rows[0];
      if (!c) throw new Error('INVALID');
      const ok = this.pipeline.validate(c, ctx);
      if (!ok.ok) throw new Error(ok.reason);

      const cap = await tx.query(`UPDATE coupons SET used = used + 1
                                  WHERE code=$1 AND (usage_limit IS NULL OR used < usage_limit) RETURNING used`, [code]);
      if (cap.rowCount === 0) throw new Error('CAP_EXHAUSTED');

      if (c.per_user_limit) {
        const u = await tx.query(`INSERT INTO coupon_user_usage (code, user_id, count) VALUES ($1, $2, 1)
                                  ON CONFLICT (code, user_id) DO UPDATE SET count = coupon_user_usage.count + 1
                                  WHERE coupon_user_usage.count < $3 RETURNING count`,
          [code, ctx.userId, c.per_user_limit]);
        if (u.rowCount === 0) {
          await tx.query('UPDATE coupons SET used = used - 1 WHERE code=$1', [code]);
          throw new Error('PER_USER_CAP');
        }
      }

      const calc = this.calculators[c.type];
      const discount = calc.compute(c, ctx);
      const redemptionId = 'red_' + Math.random().toString(36).slice(2, 12);
      await tx.query(`INSERT INTO redemptions (id, code, user_id, order_id, discount_minor) VALUES ($1,$2,$3,$4,$5)
                      ON CONFLICT (code, order_id) DO NOTHING`,
        [redemptionId, code, ctx.userId, orderId, discount]);
      return { discountMinor: discount, redemptionId };
    });
  }
}
```

## Tests
- Schedule rule rejects outside window.
- Min-order rule rejects below threshold.
- PercentDiscount caps at maxDiscount.
- Concurrent redemptions at last unit → one wins.
- Per-user cap enforced (second redemption by same user fails).
- Idempotent: same orderId no double-redeem.
