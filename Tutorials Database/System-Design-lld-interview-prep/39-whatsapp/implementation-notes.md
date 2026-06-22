# WhatsApp — Implementation (sketch)

```typescript
export class Gateway {
  constructor(private cassandra: any, private push: any, private ws: { sendTo(deviceId: string, msg: any): boolean }) {}

  async send(envelope: { convId: string; senderId: string; ciphertextPerDevice: Record<string, Buffer>; clientMsgId: string; mediaUrl?: string }): Promise<{ msgId: string; seq: number }> {
    const seq = await this.nextSeq(envelope.convId);
    const msgId = 'm_' + Math.random().toString(36).slice(2, 12);
    await this.cassandra.execute(`INSERT INTO messages (conv_id, seq, sender_id, sent_at, ciphertext_by_device, media_url) VALUES (?, ?, ?, toTimestamp(now()), ?, ?)`,
      [envelope.convId, seq, envelope.senderId, envelope.ciphertextPerDevice, envelope.mediaUrl ?? null]);
    // fan-out
    const members = await this.cassandra.execute('SELECT user_id FROM conv_members WHERE conv_id=?', [envelope.convId]);
    for (const m of members.rows) {
      const devices = await this.cassandra.execute('SELECT device_id FROM user_devices WHERE user_id=?', [m.user_id]);
      for (const d of devices.rows) {
        const ok = this.ws.sendTo(d.device_id, { type: 'DELIVER', msg: { msgId, seq, sender: envelope.senderId, ciphertext: envelope.ciphertextPerDevice[d.device_id] } });
        if (!ok) await this.push.send(d.device_id, { msgId });
      }
    }
    return { msgId, seq };
  }

  private async nextSeq(_convId: string): Promise<number> { /* atomic counter — redis or cassandra LWT */ return Date.now(); }
}
```
