# Wallet System — Implementation Notes

## TypeScript

```typescript
export enum TxnType { TOPUP='TOPUP', TRANSFER='TRANSFER', PAY='PAY', WITHDRAW='WITHDRAW', REFUND='REFUND' }
export enum TxnStatus { PENDING='PENDING', SUCCEEDED='SUCCEEDED', FAILED='FAILED', REVERSED='REVERSED' }
export enum EntryDirection { DEBIT='DEBIT', CREDIT='CREDIT' }

export class InsufficientFundsError extends Error {}
export class IdempotencyConflictError extends Error {}
export class AccountFrozenError extends Error {}

export interface IRiskCheck { evaluate(txn: { userId: string; amountMinor: number; type: TxnType }): Promise<'APPROVE'|'DENY'|'REVIEW'> }
export interface IFundingStrategy {
  charge(method: string, amountMinor: number, idemKey: string): Promise<{ railRef: string }>;
  payout(method: string, amountMinor: number, idemKey: string): Promise<{ railRef: string }>;
}
```

### Ledger Service (the heart)

```typescript
export interface LedgerEntryInput { accountId: string; direction: EntryDirection; amountMinor: number; currency: string; }

export class LedgerService {
  constructor(private readonly pg: any) {}

  /** Posts entries in one transaction. Caller is responsible for lock ordering and balance checks. */
  async post(txn: { id: string; type: TxnType; status: TxnStatus; amountMinor: number; currency: string; userId: string; idempotencyKey: string; metadata?: any },
             entries: LedgerEntryInput[]): Promise<void> {
    // Invariant: per-currency sum is zero
    const byCurrency = new Map<string, number>();
    for (const e of entries) {
      const sign = e.direction === EntryDirection.CREDIT ? 1 : -1;
      byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + sign * e.amountMinor);
    }
    for (const [ccy, sum] of byCurrency) {
      if (sum !== 0) throw new Error(`Ledger imbalance for ${ccy}: ${sum}`);
    }

    await this.pg.transaction(async (tx: any) => {
      await tx.query(
        `INSERT INTO transactions (id, type, status, amount_minor, currency, initiated_by, idempotency_key, metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [txn.id, txn.type, txn.status, txn.amountMinor, txn.currency, txn.userId, txn.idempotencyKey, txn.metadata ?? {}]);

      for (const e of entries) {
        await tx.query(
          `INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_minor, currency)
           VALUES ($1,$2,$3,$4,$5)`,
          [txn.id, e.accountId, e.direction, e.amountMinor, e.currency]);
        const sign = e.direction === EntryDirection.CREDIT ? 1 : -1;
        await tx.query(
          `UPDATE accounts SET balance_minor = balance_minor + ($1 * $2), version = version + 1
           WHERE id = $3`,
          [sign, e.amountMinor, e.accountId]);
      }
    });
  }
}
```

### Transfer Service

```typescript
export class TransferService {
  constructor(private readonly pg: any, private readonly ledger: LedgerService, private readonly risk: IRiskCheck) {}

  async transfer(input: {
    userId: string; fromAccountId: string; toAccountId: string; amountMinor: number; currency: string;
    idempotencyKey: string; note?: string;
  }): Promise<{ transactionId: string; status: TxnStatus }> {
    // Idempotency dedup
    const dup = await this.pg.query('SELECT transaction_id FROM idempotency_keys WHERE key=$1', [input.idempotencyKey]);
    if (dup.rows.length) return { transactionId: dup.rows[0].transaction_id, status: TxnStatus.SUCCEEDED };

    const risk = await this.risk.evaluate({ userId: input.userId, amountMinor: input.amountMinor, type: TxnType.TRANSFER });
    if (risk === 'DENY') throw new Error('RISK_DENIED');

    const txnId = 'txn_' + Math.random().toString(36).slice(2, 14);

    await this.pg.transaction(async (tx: any) => {
      // Lock in canonical order to prevent deadlock
      const ordered = [input.fromAccountId, input.toAccountId].sort();
      const rows = await tx.query(
        'SELECT id, balance_minor, held_minor, currency, status FROM accounts WHERE id = ANY($1) ORDER BY id FOR UPDATE',
        [ordered]);
      const from = rows.rows.find((r: any) => r.id === input.fromAccountId);
      const to   = rows.rows.find((r: any) => r.id === input.toAccountId);
      if (!from || !to) throw new Error('ACCOUNT_NOT_FOUND');
      if (from.status !== 'ACTIVE' || to.status !== 'ACTIVE') throw new AccountFrozenError();
      if (from.currency !== to.currency || from.currency !== input.currency) throw new Error('CURRENCY_MISMATCH');
      if (from.balance_minor - from.held_minor < input.amountMinor) throw new InsufficientFundsError();

      await tx.query(
        `INSERT INTO transactions (id, type, status, amount_minor, currency, initiated_by, idempotency_key, metadata)
         VALUES ($1,'TRANSFER','SUCCEEDED',$2,$3,$4,$5,$6)`,
        [txnId, input.amountMinor, input.currency, input.userId, input.idempotencyKey, { note: input.note ?? null }]);

      await tx.query(
        `INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_minor, currency)
         VALUES ($1,$2,'DEBIT',$3,$4), ($1,$5,'CREDIT',$3,$4)`,
        [txnId, input.fromAccountId, input.amountMinor, input.currency, input.toAccountId]);

      await tx.query('UPDATE accounts SET balance_minor=balance_minor-$1, version=version+1 WHERE id=$2', [input.amountMinor, input.fromAccountId]);
      await tx.query('UPDATE accounts SET balance_minor=balance_minor+$1, version=version+1 WHERE id=$2', [input.amountMinor, input.toAccountId]);

      await tx.query('INSERT INTO idempotency_keys (key, user_id, transaction_id) VALUES ($1,$2,$3)', [input.idempotencyKey, input.userId, txnId]);
      await tx.query("INSERT INTO outbox_events (type, aggregate_id, payload) VALUES ('TransactionSucceeded', $1, $2)", [txnId, { txnId }]);
    });

    return { transactionId: txnId, status: TxnStatus.SUCCEEDED };
  }
}
```

### Reconciliation Job

```typescript
export class ReconciliationJob {
  constructor(private readonly pg: any, private readonly alert: { page(msg: string): Promise<void> }) {}
  async run(): Promise<{ checked: number; drifts: number }> {
    const sql = `
      SELECT a.id, a.balance_minor,
             COALESCE(SUM(CASE WHEN le.direction='CREDIT' THEN le.amount_minor ELSE -le.amount_minor END), 0) AS computed
        FROM accounts a
        LEFT JOIN ledger_entries le ON le.account_id = a.id
       GROUP BY a.id, a.balance_minor`;
    const rows = (await this.pg.query(sql)).rows;
    let drifts = 0;
    for (const r of rows) {
      if (Number(r.balance_minor) !== Number(r.computed)) {
        drifts++;
        await this.alert.page(`ACCOUNT DRIFT id=${r.id} stored=${r.balance_minor} computed=${r.computed}`);
      }
    }
    return { checked: rows.length, drifts };
  }
}
```

### Tests

```typescript
describe('TransferService', () => {
  it('debits source, credits destination, zero-sum ledger', async () => {
    const r = await svc.transfer({ userId:'u1', fromAccountId:'A', toAccountId:'B', amountMinor:5000, currency:'INR', idempotencyKey:'k1' });
    expect(r.status).toBe('SUCCEEDED');
    // verify ledger
    const sum = await sumLedger('k1');
    expect(sum).toBe(0);
  });
  it('insufficient funds rejected, no entries posted', async () => {
    await expect(svc.transfer({ ..., amountMinor: 9_999_999_999 })).rejects.toBeInstanceOf(InsufficientFundsError);
    const sum = await sumLedger(...); expect(sum).toBe(0);
  });
  it('idempotent replay returns same txn id', async () => {
    const a = await svc.transfer({ ..., idempotencyKey:'kx' });
    const b = await svc.transfer({ ..., idempotencyKey:'kx' });
    expect(b.transactionId).toBe(a.transactionId);
  });
  it('concurrent transfers from same wallet — no overdraft', async () => {
    // Wallet has 100; two concurrent debits of 80 each.
    const r = await Promise.allSettled([
      svc.transfer({ ..., amountMinor:80, idempotencyKey:'p1' }),
      svc.transfer({ ..., amountMinor:80, idempotencyKey:'p2' }),
    ]);
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(1);
    const bal = await balance('A');
    expect(bal).toBeGreaterThanOrEqual(0);
  });
  it('refund creates inverse ledger pair linked to original', async () => { /* ... */ });
  it('reconciliation detects manufactured drift', async () => {
    await db.query('UPDATE accounts SET balance_minor = balance_minor + 1 WHERE id=$1', ['A']);
    const r = await recon.run();
    expect(r.drifts).toBeGreaterThan(0);
  });
});
```

---

## JavaScript

Mechanical port.

```javascript
class LedgerService { constructor(pg){this.pg=pg;} async post(txn, entries){ /* same */ } }
class TransferService { constructor(pg, ledger, risk){ ... } async transfer(input){ /* same */ } }
class ReconciliationJob { constructor(pg, alert){ ... } async run(){ /* same */ } }
module.exports = { LedgerService, TransferService, ReconciliationJob };
```

## Notes

1. **Lock ordering** is essential. Always lock accounts in canonical (alphabetical / numerical) order — prevents deadlocks under concurrent transfers in opposite directions.
2. **Idempotency must precede side effects.** The UNIQUE constraint on `idempotency_keys` is the strongest guarantee.
3. **Outbox pattern**: events are persisted in the same transaction as the ledger. A relay polls + publishes; downstream consumers are idempotent.
4. **FX**: extend `LedgerService.post` with a `FxRule` that adds the FX revenue entries to keep zero-sum invariant per currency.
5. **Reconciliation > clever code.** Run nightly across every account. Drift is paged immediately.
6. **No floats. Ever.** All amounts are `BIGINT` minor units. Currency conversions happen via integer math + named rounding strategy.
