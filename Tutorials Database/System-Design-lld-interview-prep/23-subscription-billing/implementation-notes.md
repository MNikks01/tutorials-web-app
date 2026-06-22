# Subscription Billing — Implementation Notes

## TypeScript

```typescript
export interface Money { minor: number; currency: string }

export interface IProrationStrategy {
  compute(oldPriceMinor: number, newPriceMinor: number, periodStart: Date, periodEnd: Date, asOf: Date): { creditMinor: number; chargeMinor: number };
}

export class DailyProration implements IProrationStrategy {
  compute(oldP: number, newP: number, ps: Date, pe: Date, asOf: Date) {
    const totalDays = Math.round((+pe - +ps) / 86400000);
    const usedDays = Math.round((+asOf - +ps) / 86400000);
    const remaining = Math.max(0, totalDays - usedDays);
    const credit = Math.round(oldP * remaining / totalDays);
    const charge = Math.round(newP * remaining / totalDays);
    return { creditMinor: credit, chargeMinor: charge };
  }
}

export interface IDunningStrategy { scheduleNextRetry(attempt: number): Date | null; }

export class ExponentialDunning implements IDunningStrategy {
  private readonly schedule = [1, 3, 7];   // days
  scheduleNextRetry(attempt: number): Date | null {
    if (attempt >= this.schedule.length) return null;
    return new Date(Date.now() + this.schedule[attempt] * 86400000);
  }
}

export class SubscriptionService {
  constructor(private readonly pg: any, private readonly proration: IProrationStrategy, private readonly psp: any) {}

  async upgrade(subscriptionId: string, newPlanId: string): Promise<{ invoiceId: string }> {
    return await this.pg.transaction(async (tx: any) => {
      const sub = (await tx.query('SELECT * FROM subscriptions WHERE id=$1 FOR UPDATE', [subscriptionId])).rows[0];
      const oldPlan = (await tx.query('SELECT price_minor FROM plans WHERE id=$1', [sub.plan_id])).rows[0];
      const newPlan = (await tx.query('SELECT price_minor, currency FROM plans WHERE id=$1', [newPlanId])).rows[0];
      const { creditMinor, chargeMinor } = this.proration.compute(oldPlan.price_minor, newPlan.price_minor, sub.current_period_start, sub.current_period_end, new Date());
      const invoiceId = 'inv_' + Math.random().toString(36).slice(2, 12);
      const subtotal = chargeMinor - creditMinor;
      await tx.query(`INSERT INTO invoices (id, customer_id, subscription_id, period_start, period_end, subtotal_minor, tax_minor, credit_minor, total_minor, currency, status, due_at)
                      VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8,$9,'OPEN', now())`,
        [invoiceId, sub.customer_id, subscriptionId, sub.current_period_start, sub.current_period_end, subtotal, creditMinor, subtotal, newPlan.currency]);
      await tx.query(`INSERT INTO invoice_lines (invoice_id, line_no, type, description, amount_minor, quantity)
                      VALUES ($1,1,'PRORATION_CHARGE','Upgrade to new plan (prorated)',$2,1),
                             ($1,2,'PRORATION_CREDIT','Credit for unused time',$3,1)`,
        [invoiceId, chargeMinor, -creditMinor]);
      await tx.query('UPDATE subscriptions SET plan_id=$1 WHERE id=$2', [newPlanId, subscriptionId]);
      return { invoiceId };
    });
  }
}

export class RenewalJob {
  constructor(private readonly pg: any, private readonly psp: any, private readonly dunning: IDunningStrategy) {}
  async runDue(): Promise<void> {
    const due = await this.pg.query(`SELECT * FROM subscriptions WHERE current_period_end <= now() AND status IN ('ACTIVE','PAST_DUE') LIMIT 1000`);
    for (const sub of due.rows) {
      await this.pg.transaction(async (tx: any) => {
        const lockOk = await tx.query("UPDATE subscriptions SET current_period_end = current_period_end + INTERVAL '1 day' WHERE id=$1 AND current_period_end <= now() RETURNING id", [sub.id]);  // soft lock
        if (lockOk.rowCount === 0) return;
        // create invoice + charge
        // (similar to upgrade flow, abbreviated)
      });
    }
  }
}
```

## Tests
- Proration math: 3-day upgrade on 30-day month → credit = oldPrice × 27/30; charge = newPrice × 27/30.
- Renewal advances currentPeriodEnd by interval.
- Dunning schedules 1d, 3d, 7d; final fail → CANCELLED.
- Pause skips next renewal.
- Trial → ACTIVE after first successful charge.
