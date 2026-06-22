# Dictionary — Storage

Index built offline from a corpus. Persisted as binary snapshots loaded on startup. Definitions in PG or static JSON files (CDN).

```sql
CREATE TABLE words (
  locale TEXT, text TEXT, pos TEXT,
  definitions JSONB, synonyms TEXT[], antonyms TEXT[],
  frequency BIGINT, audio_url TEXT,
  PRIMARY KEY (locale, text, pos)
);
```
