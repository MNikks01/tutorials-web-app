# Messenger — Implementation

Extends `39-whatsapp/implementation-notes.md`. Add:

```typescript
async react(msgId: string, userId: string, emoji: string): Promise<void> {
  await this.cassandra.execute('INSERT INTO reactions (msg_id, emoji, user_id, ts) VALUES (?, ?, ?, toTimestamp(now()))', [msgId, emoji, userId]);
  this.bus.publish('reaction_added', { msgId, userId, emoji });
}

async botDeliver(botId: string, payload: any): Promise<void> {
  const bot = await this.fetchBot(botId);
  const sig = this.sign(bot.signingKey, payload);
  await fetch(bot.webhookUrl, { method: 'POST', headers: { 'X-Signature': sig }, body: JSON.stringify(payload) });
}
```
