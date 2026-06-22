# URL Shortener — API Design

Base URL (control): `https://api.short.example.com/v1`
Redirect domain: `https://s.example.com`
Auth: Bearer JWT for control plane; public for redirect.

---

## POST /urls

Create a short URL.

**Request**
```json
{
  "longUrl":"https://example.com/some/very/long/path?with=query",
  "customAlias":"launch",
  "ttlSeconds": 2592000,
  "tags":["marketing","jun26"]
}
```

Headers: `Idempotency-Key: ...`

**Response 201**
```json
{
  "alias":"launch",
  "shortUrl":"https://s.example.com/launch",
  "longUrl":"https://example.com/some/very/long/path?with=query",
  "expiresAt":"2026-07-03T...",
  "createdAt":"2026-06-03T..."
}
```

**Errors**
| Code | HTTP | When |
|---|---|---|
| `INVALID_URL` | 400 | Malformed URL, unsupported scheme |
| `URL_BLOCKED` | 403 | Safe Browsing flagged |
| `ALIAS_TAKEN` | 409 | Custom alias already in use |
| `ALIAS_INVALID` | 422 | Bad chars / reserved / too long |
| `RATE_LIMITED` | 429 | |

**Validation**
- `longUrl`: scheme `http://` or `https://`; ≤ 2048 chars.
- `customAlias`: `^[a-zA-Z0-9_-]{3,32}$`; not in reserved list (`api`, `admin`, ...).
- `ttlSeconds`: 60 … 31_536_000 (1y).

---

## GET https://s.example.com/:alias

The redirect endpoint.

**Response 302**
```
HTTP/1.1 302 Found
Location: https://example.com/some/very/long/path?with=query
Cache-Control: private, max-age=60
```

**Other responses**
| Code | When |
|---|---|
| 410 Gone | Alias expired or deleted |
| 404 Not Found | Alias never existed |

---

## GET /urls/:alias

Owner view: metadata + lifetime stats.

```json
{
  "alias":"launch",
  "shortUrl":"https://s.example.com/launch",
  "longUrl":"...",
  "createdAt":"...","expiresAt":"...",
  "totalClicks": 18342,
  "clicksLast7d": 4112,
  "topCountries":[{ "code":"IN","clicks":9000 },{ "code":"US","clicks":4000 }]
}
```

---

## DELETE /urls/:alias

Owner-only. Soft-delete.

**Response 204**.

---

## GET /urls/:alias/clicks?from=...&to=...&granularity=DAY

Time-bucketed analytics.

```json
{
  "alias":"launch",
  "from":"2026-06-01T00:00Z",
  "to":"2026-06-03T00:00Z",
  "buckets":[
    { "ts":"2026-06-01","clicks":120 },
    { "ts":"2026-06-02","clicks":210 }
  ]
}
```

---

## POST /urls/bulk

Import many URLs (CSV upload).

```
Content-Type: text/csv
longUrl,customAlias,ttlSeconds
https://...,promo1,86400
https://...,,86400
```

**Response 202** with `jobId`; poll `/jobs/:id` for progress.

---

## GET /urls/:alias/qr

Returns PNG QR code (cached at CDN).

---

## Validation & Security

- HSTS-enforced on redirect domain.
- Anti-phishing: every new URL hits Safe Browsing API; positives blocked.
- Anonymous create rate-limited; signed users get higher limits.
- All URLs stored encrypted at rest.
- Redirects strip `Referer` if same-origin policy demands.

## Rate Limits

| Endpoint | Anon | Authed |
|---|---|---|
| `POST /urls` | 5/min/IP | 100/min/user |
| `GET /urls/:alias` | — | 30/sec/user |
| Redirect | 100/sec/IP | (no auth) |
| `POST /bulk` | — | 1 in flight per user |

## Idempotency

`POST /urls` honors `Idempotency-Key` for 24 h.

## Versioning

URI-based. `v1` supported ≥ 24 mo after `v2`.
