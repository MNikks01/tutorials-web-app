# YouTube — Storage

```sql
CREATE TABLE videos (
  id TEXT PRIMARY KEY, owner_id TEXT,
  title TEXT, description TEXT,
  status TEXT, duration_sec INT,
  ladder JSONB,                  -- [{res:1080,bitrate:5M,url:...}]
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX videos_owner_time ON videos(owner_id, created_at DESC);

CREATE TABLE upload_sessions (id TEXT PRIMARY KEY, video_id TEXT, status TEXT, uploaded_bytes BIGINT, total_bytes BIGINT);

CREATE TABLE transcode_jobs (id TEXT PK, video_id TEXT, resolution TEXT, status TEXT, started_at TIMESTAMPTZ, finished_at TIMESTAMPTZ);

CREATE TABLE comments (id TEXT PK, video_id TEXT, user_id TEXT, parent_id TEXT, text TEXT, ts TIMESTAMPTZ DEFAULT now());
CREATE TABLE likes (video_id TEXT, user_id TEXT, kind TEXT, ts TIMESTAMPTZ, PRIMARY KEY (video_id, user_id));

CREATE TABLE view_events (id BIGSERIAL, video_id TEXT, user_id TEXT, region TEXT, ts TIMESTAMPTZ, session_id TEXT, PRIMARY KEY (id));
```

Aggregated view counts in Redis HASH; flushed to ClickHouse for analytics.

Storage: source MP4 in S3 Glacier-tier after transcoding; variants in S3 Standard + CDN.
