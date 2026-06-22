# Module 28: InfluxDB

## Introduction

InfluxDB is the most popular open-source time-series database. It's purpose-built for metrics, events, and real-time analytics with a custom storage engine optimized for high write throughput and time-range queries.

## Internal Architecture

```mermaid
graph TD
    subgraph "InfluxDB 2.x"
        API[HTTP API / Flux Query Engine]
        API --> TSM[TSM Storage Engine]
        TSM --> WAL[Write-Ahead Log]
        TSM --> Cache[In-Memory Cache]
        TSM --> TSMFiles[TSM Files on Disk]
        
        API --> Retention[Retention Policy Engine]
        API --> Continuous[Continuous Queries / Tasks]
    end
```

**TSM (Time-Structured Merge Tree):**
- Write-optimized: Writes go to WAL + in-memory cache
- Periodically compacted into immutable TSM files
- TSM files are sorted by time and compressed
- Achieves ~3 bytes per data point after compression

## Core Concepts

### Data Model

```
Measurement: cpu_usage
Tags:        host=server-1, region=us-east  (indexed, string only)
Fields:      usage_percent=45.2, idle=54.8   (not indexed, any type)
Timestamp:   2024-01-15T10:00:00Z

Line Protocol:
cpu_usage,host=server-1,region=us-east usage_percent=45.2,idle=54.8 1705312800000000000
```

### Writing Data (Node.js)

```javascript
const { InfluxDB, Point } = require('@influxdata/influxdb-client');

const influx = new InfluxDB({ url: 'http://localhost:8086', token: 'my-token' });
const writeApi = influx.getWriteApi('my-org', 'my-bucket');

// Write a data point
const point = new Point('http_requests')
  .tag('method', 'GET')
  .tag('path', '/api/products')
  .tag('status', '200')
  .floatField('response_time_ms', 45.2)
  .intField('bytes', 1024);

writeApi.writePoint(point);
await writeApi.flush();

// Express middleware to collect metrics
function metricsMiddleware(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const point = new Point('http_requests')
      .tag('method', req.method)
      .tag('path', req.route?.path || req.path)
      .tag('status', String(res.statusCode))
      .floatField('response_time_ms', Date.now() - start);
    writeApi.writePoint(point);
  });
  next();
}
```

### Querying with Flux

```javascript
const queryApi = influx.getQueryApi('my-org');

// Average CPU per host for the last hour
const query = `
  from(bucket: "my-bucket")
    |> range(start: -1h)
    |> filter(fn: (r) => r._measurement == "cpu_usage")
    |> filter(fn: (r) => r._field == "usage_percent")
    |> aggregateWindow(every: 5m, fn: mean)
    |> group(columns: ["host"])
`;

const results = [];
await queryApi.collectRows(query).then(rows => results.push(...rows));
```

### Retention and Downsampling

```javascript
// InfluxDB 2.x uses buckets with retention
// Create bucket with 7-day retention
// POST /api/v2/buckets
// { "name": "metrics-7d", "retentionRules": [{ "everySeconds": 604800 }] }

// Downsampling task (runs every 5 minutes)
const downsampleTask = `
  option task = { name: "downsample_5m", every: 5m }
  
  from(bucket: "metrics-raw")
    |> range(start: -10m)
    |> filter(fn: (r) => r._measurement == "cpu_usage")
    |> aggregateWindow(every: 5m, fn: mean)
    |> to(bucket: "metrics-5m")
`;
```

## Common Mistakes

1. **High cardinality tags** — tags like `userId` or `requestId` with millions of unique values blow up the index
2. **Not setting retention** — metrics grow forever
3. **Using fields for things you filter on** — fields aren't indexed; use tags for filtering
4. **Writing individual points instead of batching** — batch writes are 10-100x faster

## Best Practices

1. Use tags for dimensions you filter/group by, fields for values you aggregate
2. Keep tag cardinality under 100K unique combinations
3. Batch writes (5000+ points per flush)
4. Set retention policies from day one
5. Implement downsampling for long-term storage
6. Use Telegraf for collecting system metrics

## Summary

InfluxDB is purpose-built for time-series data with its TSM storage engine achieving excellent compression and write throughput. The data model (measurements, tags, fields, timestamps) and Flux query language are optimized for the patterns you encounter in DevOps monitoring and IoT.
