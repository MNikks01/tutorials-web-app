# Splitwise — Implementation Notes

## TypeScript

### Strategies

```typescript
export enum SplitType { EQUAL='EQUAL', EXACT='EXACT', PERCENT='PERCENT', SHARES='SHARES' }

export interface Participant { userId: string; share?: number; percent?: number; weight?: number; }

export interface ISplitStrategy {
  split(totalMinor: number, participants: Participant[]): Map<string, number>;
}

export class EqualSplit implements ISplitStrategy {
  split(total: number, ps: Participant[]) {
    const n = ps.length;
    const base = Math.floor(total / n);
    const remainder = total - base * n;
    const m = new Map<string, number>();
    ps.forEach((p, i) => m.set(p.userId, base + (i < remainder ? 1 : 0)));
    return m;
  }
}

export class ExactSplit implements ISplitStrategy {
  split(total: number, ps: Participant[]) {
    const sum = ps.reduce((s, p) => s + (p.share ?? 0), 0);
    if (sum !== total) throw new Error('SPLIT_SUM_MISMATCH');
    return new Map(ps.map(p => [p.userId, p.share!]));
  }
}

export class PercentSplit implements ISplitStrategy {
  split(total: number, ps: Participant[]) {
    const sum = ps.reduce((s, p) => s + (p.percent ?? 0), 0);
    if (sum !== 100) throw new Error('PERCENT_SUM_MISMATCH');
    const m = new Map<string, number>();
    let allocated = 0;
    ps.forEach((p, i) => {
      const share = i === ps.length - 1 ? total - allocated : Math.floor(total * (p.percent! / 100));
      m.set(p.userId, share); allocated += share;
    });
    return m;
  }
}

export class ShareSplit implements ISplitStrategy {
  split(total: number, ps: Participant[]) {
    const totalW = ps.reduce((s, p) => s + (p.weight ?? 0), 0);
    if (totalW <= 0) throw new Error('INVALID_WEIGHTS');
    const m = new Map<string, number>();
    let allocated = 0;
    ps.forEach((p, i) => {
      const share = i === ps.length - 1 ? total - allocated : Math.floor(total * (p.weight! / totalW));
      m.set(p.userId, share); allocated += share;
    });
    return m;
  }
}

export class SplitStrategyFactory {
  static from(t: SplitType): ISplitStrategy {
    switch (t) {
      case SplitType.EQUAL: return new EqualSplit();
      case SplitType.EXACT: return new ExactSplit();
      case SplitType.PERCENT: return new PercentSplit();
      case SplitType.SHARES: return new ShareSplit();
    }
  }
}
```

### Expense Service

```typescript
export class ExpenseService {
  constructor(private readonly pg: any) {}

  async addExpense(input: {
    groupId: string; paidBy: string; totalMinor: number; currency: string;
    splitType: SplitType; participants: Participant[]; description?: string; idemKey?: string;
  }): Promise<{ expenseId: string; splits: Array<[string, number]> }> {
    if (input.idemKey) {
      const c = await this.pg.query('SELECT response_body FROM idempotency_keys WHERE key=$1', [input.idemKey]);
      if (c.rows.length) return c.rows[0].response_body;
    }
    const strategy = SplitStrategyFactory.from(input.splitType);
    const shares = strategy.split(input.totalMinor, input.participants);

    return await this.pg.transaction(async (tx: any) => {
      const expenseId = 'exp_' + Math.random().toString(36).slice(2, 14);
      await tx.query(`INSERT INTO expenses (id, group_id, paid_by, total_minor, currency, split_type, description)
                      VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [expenseId, input.groupId, input.paidBy, input.totalMinor, input.currency, input.splitType, input.description ?? null]);

      for (const [userId, share] of shares) {
        await tx.query('INSERT INTO splits (expense_id, user_id, share_minor) VALUES ($1,$2,$3)', [expenseId, userId, share]);
        if (userId === input.paidBy) continue;
        await tx.query(`
          INSERT INTO balances (group_id, from_user, to_user, currency, amount_minor)
          VALUES ($1,$2,$3,$4,$5)
          ON CONFLICT (group_id, from_user, to_user, currency)
          DO UPDATE SET amount_minor = balances.amount_minor + EXCLUDED.amount_minor,
                        version = balances.version + 1`,
          [input.groupId, userId, input.paidBy, input.currency, share]);
      }

      const response = { expenseId, splits: Array.from(shares.entries()) };
      if (input.idemKey)
        await tx.query('INSERT INTO idempotency_keys (key, user_id, response_body) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
          [input.idemKey, input.paidBy, response]);
      return response;
    });
  }
}
```

### Debt Simplifier (greedy min-cash-flow)

```typescript
export interface Transfer { from: string; to: string; amount: number; currency: string; }

export class DebtSimplifier {
  /** Input: per-pair balances. Output: minimized set of transfers. */
  simplify(rows: { from_user: string; to_user: string; amount_minor: number }[], currency: string): Transfer[] {
    // Net per user
    const net = new Map<string, number>();
    const bump = (u: string, d: number) => net.set(u, (net.get(u) ?? 0) + d);
    for (const r of rows) { bump(r.from_user, -r.amount_minor); bump(r.to_user, +r.amount_minor); }

    const creditors: [string, number][] = []; // who is owed
    const debtors:   [string, number][] = []; // who owes
    for (const [u, v] of net) {
      if (v > 0) creditors.push([u, v]);
      else if (v < 0) debtors.push([u, -v]);
    }
    creditors.sort((a, b) => b[1] - a[1]);
    debtors.sort((a, b) => b[1] - a[1]);

    const out: Transfer[] = [];
    while (creditors.length && debtors.length) {
      const [c, ca] = creditors[creditors.length - 1] ?? ['', 0];
      const [d, da] = debtors[debtors.length - 1] ?? ['', 0];
      // Re-pick the largest (priority queue would be cleaner)
      creditors.sort((a, b) => b[1] - a[1]);
      debtors.sort((a, b) => b[1] - a[1]);
      const [C, CA] = creditors[0]; const [D, DA] = debtors[0];
      const t = Math.min(CA, DA);
      out.push({ from: D, to: C, amount: t, currency });
      creditors[0][1] -= t; debtors[0][1] -= t;
      if (creditors[0][1] === 0) creditors.shift();
      if (debtors[0][1] === 0) debtors.shift();
    }
    return out;
  }
}
```

(Production code should use a proper max-heap; the above is illustrative.)

### Tests

```typescript
describe('Splits', () => {
  it('EqualSplit absorbs remainder', () => {
    const m = new EqualSplit().split(100, [{userId:'a'},{userId:'b'},{userId:'c'}]);
    expect([...m.values()].reduce((a,b)=>a+b,0)).toBe(100);
  });
  it('ExactSplit rejects bad sum', () => {
    expect(() => new ExactSplit().split(100, [{userId:'a', share:30},{userId:'b', share:30}])).toThrow();
  });
  it('PercentSplit absorbs cents in last user', () => {
    const m = new PercentSplit().split(1000, [{userId:'a',percent:33},{userId:'b',percent:33},{userId:'c',percent:34}]);
    expect([...m.values()].reduce((a,b)=>a+b,0)).toBe(1000);
  });
  it('Simplifier zeroes 3-user cycle', () => {
    const tx = new DebtSimplifier().simplify([
      { from_user:'A', to_user:'B', amount_minor:1000 },
      { from_user:'B', to_user:'C', amount_minor:1000 },
      { from_user:'C', to_user:'A', amount_minor:1000 },
    ], 'INR');
    expect(tx.length).toBe(0);
  });
  it('Simplifier finds single transfer in chain', () => {
    const tx = new DebtSimplifier().simplify([
      { from_user:'A', to_user:'B', amount_minor:1000 },
      { from_user:'B', to_user:'C', amount_minor:1000 },
      { from_user:'C', to_user:'D', amount_minor:1000 },
    ], 'INR');
    // Net: A=-1000, D=+1000, B=0, C=0  → A→D 1000, total 1 transfer
    expect(tx.length).toBe(1);
    expect(tx[0]).toMatchObject({ from:'A', to:'D', amount:1000 });
  });
});
```

---

## JavaScript

Mechanical port; same structure.

```javascript
const SplitType = Object.freeze({ EQUAL:'EQUAL', EXACT:'EXACT', PERCENT:'PERCENT', SHARES:'SHARES' });

class EqualSplit { split(total, ps) { /* same body */ } }
class ExactSplit { split(total, ps) { /* same */ } }
class PercentSplit { split(total, ps) { /* same */ } }
class ShareSplit { split(total, ps) { /* same */ } }
class SplitStrategyFactory { static from(t) { /* same switch */ } }
class ExpenseService { /* same */ }
class DebtSimplifier { simplify(rows, currency) { /* same */ } }

module.exports = { SplitType, SplitStrategyFactory, ExpenseService, DebtSimplifier };
```

## Notes

1. **Integer minor units everywhere.** Floats give you ₹0.000001 ghosts that fail balance assertions.
2. **Last-participant-absorbs-remainder** is the standard rounding convention. Rotating per-expense which participant absorbs ensures fairness over time.
3. **Why not collapse forward/reverse balances eagerly?** It complicates the transaction. Maintenance job runs nightly: for each pair, take the min of forward/reverse and subtract from both.
4. **Simplification result is a recommendation.** Materializing it as actual settlement rows is a separate, explicit step — keep the user in control.
5. **Production min-cash-flow** uses a max-heap (e.g., a Fibonacci heap library) for O(E log V). The illustrative code above is O(N²).
