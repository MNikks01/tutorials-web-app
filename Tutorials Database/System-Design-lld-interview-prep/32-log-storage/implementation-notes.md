# Log Storage — Implementation Notes (sketch)

```typescript
export class HttpIngestor {
  constructor(private kafka: any) {}
  async accept(events: any[]): Promise<void> {
    const batched = events.map(e => ({ key: e.service, value: JSON.stringify(e) }));
    await this.kafka.produce('logs', batched);
  }
}

export class EsIndexer {
  constructor(private es: any) {}
  async indexBatch(events: any[]): Promise<void> {
    const body = events.flatMap(e => [{ index: { _index: `logs-${e.service}-${e.ts.slice(0,10).replace(/-/g,'.')}` } }, e]);
    await this.es.bulk({ body });
  }
}

export class QueryService {
  constructor(private es: any, private cold: any) {}
  async search(q: { service: string; from: string; to: string; query: string; limit: number }) {
    const hot = await this.es.search({ index: `logs-${q.service}-*`, body: { query: { query_string: { query: q.query } }, sort: [{ ts: 'desc' }], size: q.limit } });
    if (this.needsCold(q)) {
      const cold = await this.cold.query(q);
      return this.merge(hot.hits.hits, cold, q.limit);
    }
    return hot.hits.hits;
  }
  private needsCold(_q: any): boolean { return true; }
  private merge(a: any[], b: any[], limit: number): any[] { return [...a, ...b].sort((x,y)=>+new Date(y.ts) - +new Date(x.ts)).slice(0, limit); }
}
```
