# Lab 02 (Intermediate) — Add Prometheus Metrics to the MERN API

## Objectives

- Add `prom-client` to the Module 13 API and expose `/metrics`
- Run a Prometheus container that scrapes it
- Query metrics via the Prometheus UI/API

## Prerequisites

- Completed Module 13 labs (or recreate `mern-production`)

## Steps

### Step 1: Add `prom-client` to the API

```bash
cd mern-production   # from Module 13 Lab 02
sed -i 's/"redis": "\^4.6.13"/"redis": "^4.6.13", "prom-client": "^15.1.0"/' api/package.json
grep prom-client api/package.json
```

### Step 2: Add metrics middleware to `api/src/server.ts`

```bash
cat > api/src/server.ts << 'EOF'
import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import client from 'prom-client';
import productsRouter from './routes/products';
import { config, mongoUrl } from './config';

const app = express();
app.use(express.json());

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
});
register.registerMetric(httpRequestDuration);

app.use((req, res, next) => {
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    end({ method: req.method, route: req.path, status: res.statusCode });
  });
  next();
});

mongoose.connect(mongoUrl)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('MongoDB error:', e.message));

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', mongo: mongoose.connection.readyState === 1 });
});

app.get('/metrics', async (req: Request, res: Response) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.use('/api/products', productsRouter);

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(JSON.stringify({ level: 'error', msg: err.message }));
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(Number(config.port), () => console.log(`API listening on ${config.port}`));
EOF
```

### Step 3: Add Prometheus to `compose.yaml`

```bash
cat > prometheus.yml << 'EOF'
global:
  scrape_interval: 5s

scrape_configs:
  - job_name: 'api'
    static_configs:
      - targets: ['api:3000']
EOF

# Append a prometheus service to compose.yaml manually, or use this snippet as reference:
cat >> compose.yaml << 'EOF'

# --- Add under "services:" (manually merge if compose.yaml already has services) ---
#  prometheus:
#    image: prom/prometheus:latest
#    volumes:
#      - ./prometheus.yml:/etc/prometheus/prometheus.yml
#    ports:
#      - "9090:9090"
#    networks:
#      - backend-net
EOF
```

> Edit `compose.yaml` directly and move the `prometheus` service block under `services:` (remove the comment markers), and add `prometheus` to the `backend-net` network.

### Step 4: Bring up and verify

```bash
docker compose up -d --build
sleep 5
curl -s localhost/api/products -o /dev/null -D - | head -1   # generate a request
curl -s localhost:80/.. # n/a - metrics is not proxied; check directly:
docker compose exec api wget -qO- http://localhost:3000/metrics | head -20
```

### Step 5: Query Prometheus

```bash
# Open http://localhost:9090 in a browser, or query the API:
curl -s 'http://localhost:9090/api/v1/query?query=up' | python3 -m json.tool
curl -s 'http://localhost:9090/api/v1/query?query=http_request_duration_seconds_count' | python3 -m json.tool
```

### Step 6: Generate load and observe metrics change

```bash
for i in $(seq 1 20); do curl -s localhost/api/products -o /dev/null; done
curl -s 'http://localhost:9090/api/v1/query?query=http_request_duration_seconds_count' | python3 -m json.tool
```

## Expected Output

- Step 4: `/metrics` returns Prometheus-format text (`# HELP`, `# TYPE`, metric lines)
- Step 5: Prometheus `up{job="api"}` returns `1` (target is healthy)
- Step 6: `http_request_duration_seconds_count` increases after generating load

## Verification Checklist

- [ ] `/metrics` endpoint returns data including `http_request_duration_seconds_*` and default Node.js process metrics
- [ ] Prometheus target `api` shows state `up`
- [ ] Metric counts increase with generated traffic

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Prometheus target shows `down` | Wrong hostname/port in `prometheus.yml`, or `prometheus` not on `backend-net` | Use service name `api:3000` (Docker DNS); confirm both containers share `backend-net` |
| `/metrics` returns 404 | Route not registered, or build cache used old `server.ts` | `docker compose up -d --build` to force rebuild |
| `npm install` fails for `prom-client` | Network restrictions in build environment | Confirm `prom-client` version exists on npm registry; retry build |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf mern-production
```
