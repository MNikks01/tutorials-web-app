# Stock Trading — Implementation Notes

## TypeScript (skeleton)

```typescript
export enum OrderSide { BUY='BUY', SELL='SELL' }
export enum OrderType { MARKET='MARKET', LIMIT='LIMIT', STOP='STOP', STOP_LIMIT='STOP_LIMIT' }
export enum OrderTif { DAY='DAY', GTC='GTC', IOC='IOC', FOK='FOK' }
export enum OrderStatus { PENDING_NEW='PENDING_NEW', NEW='NEW', PARTIALLY_FILLED='PARTIALLY_FILLED', FILLED='FILLED', CANCELLED='CANCELLED', REJECTED='REJECTED' }
export class InsufficientCashError extends Error {}

export interface IRiskCheck { check(order: any, account: any): Promise<'APPROVE'|'REJECT'>; }

export class CashSufficiencyCheck implements IRiskCheck {
  constructor(private readonly pg: any) {}
  async check(order: any, _account: any): Promise<'APPROVE'|'REJECT'> {
    if (order.side !== 'BUY') return 'APPROVE';
    const reserve = order.qty * (order.priceMinor ?? 0);
    const cash = (await this.pg.query('SELECT available_minor FROM cash_accounts WHERE account_id=$1', [order.accountId])).rows[0];
    return cash.available_minor >= reserve ? 'APPROVE' : 'REJECT';
  }
}

export interface IExchangeAdapter {
  placeOrder(order: any): Promise<{ venueOrderId: string }>;
  cancel(venueOrderId: string): Promise<void>;
}

export class TradingService {
  constructor(private readonly pg: any, private readonly risk: IRiskCheck, private readonly adapter: IExchangeAdapter) {}

  async placeOrder(input: {
    accountId: string; symbol: string; side: OrderSide; type: OrderType;
    qty: number; priceMinor?: number; tif: OrderTif; venue: string; idemKey: string;
  }): Promise<{ orderId: string; status: OrderStatus }> {
    const dup = await this.pg.query('SELECT id, status FROM orders WHERE idempotency_key=$1', [input.idemKey]);
    if (dup.rows.length) return { orderId: dup.rows[0].id, status: dup.rows[0].status };

    const decision = await this.risk.check(input, null);
    if (decision === 'REJECT') throw new InsufficientCashError();

    const orderId = 'ord_' + Math.random().toString(36).slice(2, 12);
    const reserve = input.side === OrderSide.BUY ? input.qty * (input.priceMinor ?? 0) : 0;
    await this.pg.transaction(async (tx: any) => {
      if (reserve > 0) {
        const r = await tx.query('UPDATE cash_accounts SET available_minor=available_minor-$1, version=version+1 WHERE account_id=$2 AND available_minor>=$1', [reserve, input.accountId]);
        if (r.rowCount === 0) throw new InsufficientCashError();
      }
      await tx.query(`INSERT INTO orders (id, account_id, symbol, side, type, qty, price_minor, tif, status, venue, reserved_cash_minor, idempotency_key)
                      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING_NEW',$9,$10,$11)`,
        [orderId, input.accountId, input.symbol, input.side, input.type, input.qty, input.priceMinor ?? null, input.tif, input.venue, reserve, input.idemKey]);
    });

    const venue = await this.adapter.placeOrder({ ...input, orderId });
    await this.pg.query("UPDATE orders SET venue_order_id=$1, status='NEW', updated_at=now() WHERE id=$2", [venue.venueOrderId, orderId]);
    return { orderId, status: OrderStatus.NEW };
  }

  async ingestFill(venueOrderId: string, qty: number, priceMinor: number, venueFillId: string, executedAt: Date): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const o = (await tx.query('SELECT id, account_id, symbol, side, qty, filled_qty FROM orders WHERE venue_order_id=$1 FOR UPDATE', [venueOrderId])).rows[0];
      if (!o) return;
      const fillId = 'f_' + Math.random().toString(36).slice(2, 12);
      const r = await tx.query(`INSERT INTO fills (id, order_id, qty, price_minor, venue_fill_id, executed_at)
                                VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (order_id, venue_fill_id) DO NOTHING RETURNING id`,
        [fillId, o.id, qty, priceMinor, venueFillId, executedAt]);
      if (r.rowCount === 0) return;

      const newFilled = Number(o.filled_qty) + qty;
      const status = newFilled >= Number(o.qty) ? 'FILLED' : 'PARTIALLY_FILLED';
      await tx.query('UPDATE orders SET filled_qty=$1, status=$2, version=version+1, updated_at=now() WHERE id=$3', [newFilled, status, o.id]);

      const amount = qty * priceMinor;
      if (o.side === 'BUY') {
        await tx.query('UPDATE cash_accounts SET pending_minor = pending_minor + $1 WHERE account_id=$2', [amount, o.account_id]);
        await tx.query(`INSERT INTO security_accounts (account_id, symbol, pending_qty, avg_cost_minor)
                        VALUES ($1,$2,$3,$4)
                        ON CONFLICT (account_id, symbol) DO UPDATE
                        SET pending_qty = security_accounts.pending_qty + EXCLUDED.pending_qty,
                            avg_cost_minor = (security_accounts.avg_cost_minor * security_accounts.available_qty + EXCLUDED.avg_cost_minor * EXCLUDED.pending_qty) /
                                              GREATEST(security_accounts.available_qty + EXCLUDED.pending_qty, 1)`,
          [o.account_id, o.symbol, qty, priceMinor]);
      } else {
        await tx.query('UPDATE security_accounts SET pending_qty = pending_qty + $1 WHERE account_id=$2 AND symbol=$3', [qty, o.account_id, o.symbol]);
        await tx.query('UPDATE cash_accounts SET pending_minor = pending_minor + $1 WHERE account_id=$2', [amount, o.account_id]);
      }

      await tx.query(`INSERT INTO trades (id, order_id, account_id, symbol, side, qty, price_minor, trade_date, settles_at)
                      VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,CURRENT_DATE + INTERVAL '1 day')`,
        ['t_' + Math.random().toString(36).slice(2, 12), o.id, o.account_id, o.symbol, o.side, qty, priceMinor]);
    });
  }
}
```

## Tests
- LIMIT BUY reserves cash; cancel releases.
- Concurrent BUYs sharing cash: CAS ensures no overspend.
- Idempotent fill ingestion.
- Partial fill leaves remainder open; final fill marks FILLED.
- avgCost updates correctly across multiple fills.
- Settlement moves pending → available.
