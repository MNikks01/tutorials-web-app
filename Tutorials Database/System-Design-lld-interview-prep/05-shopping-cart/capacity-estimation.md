# Shopping Cart — Capacity Estimation

## Assumptions

- Marketplace: 200 M users; 30 M MAU; 3 M DAU.
- 5 cart views per DAU per day; 0.5 carts per DAU per day add to cart; 0.05 carts per DAU convert.
- Black Friday (peak day): 10× normal traffic.

## Daily Throughput

```
Cart views/day      = 3 M × 5            = 15 M
Cart mutations/day  = 3 M × 0.5 × 5      = 7.5 M (add/update/remove)
Checkouts/day       = 3 M × 0.05         = 150 K
Coupons applied/day = 150 K × 0.6        = 90 K
```

## Peak Traffic (Black Friday)

```
Peak cart views/sec     = 15 M × 10 / 86400  ≈ 1,736 rps
Peak mutations/sec      = 7.5 M × 10 / 86400 ≈ 868 rps
Peak checkouts/sec      = 150 K × 10 / 86400 ≈ 17 rps
```

Hot-product spike: a viral SKU can see 100 K simultaneous "add to cart" — Redis CAS or DB row contention is the binding constraint.

## RPS / QPS Summary

| Op | Peak rps | Notes |
|---|---|---|
| `GET /carts/{id}` | 1,736 | Mostly cached (75% Redis); ~430 to DB |
| `POST /items` | 868 | Optimistic locking |
| `POST /checkout` | 17 | Saga, inventory hold |
| `POST /coupons` | 50 | Validate against catalog |
| Catalog read | 5,000+ | CDN-cached |

## Writes / Reads

- Peak writes/sec: ~1,000 (cart mutations + inventory holds).
- Peak reads/sec: ~2,000 (cart views; mostly Redis).
- Catalog reads: edge-cached; ~5,000 rps origin avoided.

## Storage

| Table | Row size | Daily growth |
|---|---|---|
| `carts` | ~500 B | 1.5 M × 500 B = 750 MB/day |
| `cart_items` | ~300 B | 7.5 M × 300 B = 2.25 GB/day (turnover; abandoned after 30 d) |
| `orders` | ~2 KB (snapshot) | 150 K × 2 KB = 300 MB/day |
| `inventory` | constant | 0 |

**Annual** (orders only, persistent): ~110 GB.
Carts churn: TTL after 30 days → steady-state ~70 GB.

After 5 years: orders ~550 GB hot; archive after 18 months to cold S3.

## Network Bandwidth

| Path | Peak |
|---|---|
| API ingress | 2 KB × 1,800 = 3.6 MB/s |
| Egress | 5 KB × 1,700 = 8.5 MB/s |
| CDN catalog | 100+ MB/s — at the edge, not origin |

Origin: ~12 MB/s peak.

## Cache Size

Redis:
- Cart cache: 3 M DAU × 2 KB = 6 GB.
- Product price cache: 1 M SKUs × 200 B = 200 MB.
- Coupon definitions: 100 K × 500 B = 50 MB.
- Idempotency: ~5 GB (24 h).

Total: ~12 GB. Cluster of 3 r6g.large nodes for HA + headroom.

## Memory

API tier: 1 GB per node × 100 instances during peak (auto-scale). Stateless behind LB.

## Worked Scale

| Tier | DAU | Topology |
|---|---|---|
| Startup | 10 K | Single PG, single Redis |
| Mid | 1 M | PG primary + 2 replicas, Redis cluster, CDN |
| Marketplace (this case) | 3 M (10× peak: 30 M) | PG sharded by user_id, regional Redis, multi-region CDN, separate inventory service |
| Mega (Amazon) | 100 M+ | Per-region clusters, per-category services, multi-master |

## Summary

- Read-heavy 2:1 (cart views > mutations).
- Black Friday spikes 10× — autoscale API; pre-warm caches; rate-limit per IP.
- Critical hot spot: **inventory decrement on viral SKUs**. Use Redis-fronted CAS with optimistic decrement + queue at the entrance.
- Storage manageable; cart data churns out via TTL.
