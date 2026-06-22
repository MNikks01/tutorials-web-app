# Email Service — Implementation (sketch)

```typescript
class EmailService {
  constructor(private pg: any, private smtp: any, private dkim: any) {}
  async send(req: any): Promise<{ id: string; status: string }> {
    const sup = await this.pg.query('SELECT 1 FROM suppression_list WHERE address = ANY($1)', [req.to]);
    if (sup.rowCount === req.to.length) return { id: '', status: 'SUPPRESSED' };
    const signed = this.dkim.sign(req);
    const id = 'em_' + Math.random().toString(36).slice(2, 12);
    const result = await this.smtp.send(signed);
    await this.pg.query(`INSERT INTO emails (id, account_id, from_addr, to_addr, subject, message_id, status, sent_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now())`,
      [id, req.accountId, req.from, req.to, req.subject, result.messageId, result.code === 250 ? 'SENT' : 'FAILED']);
    return { id, status: result.code === 250 ? 'SENT' : 'FAILED' };
  }

  async handleBounce(emailId: string, type: 'HARD'|'SOFT', reason: string): Promise<void> {
    await this.pg.query('INSERT INTO bounce_events (email_id, type, reason, ts) VALUES ($1,$2,$3,now())', [emailId, type, reason]);
    if (type === 'HARD') {
      const e = (await this.pg.query('SELECT to_addr FROM emails WHERE id=$1', [emailId])).rows[0];
      for (const a of e.to_addr) await this.pg.query('INSERT INTO suppression_list (address, type, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [a, 'HARD_BOUNCE', reason]);
    }
  }
}
```
