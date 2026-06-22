# Music — DB

```sql
CREATE TABLE artists (id TEXT PK, name TEXT);
CREATE TABLE albums (id TEXT PK, title TEXT, artist_id TEXT, released_at DATE);
CREATE TABLE tracks (id TEXT PK, album_id TEXT, title TEXT, duration_sec INT, audio_url TEXT);
CREATE TABLE playlists (id TEXT PK, owner_id TEXT, name TEXT, collaborative BOOLEAN);
CREATE TABLE playlist_tracks (playlist_id TEXT, track_id TEXT, position INT, PRIMARY KEY (playlist_id, position));
CREATE TABLE queues (user_id TEXT PRIMARY KEY, tracks JSONB, current_index INT, shuffle BOOLEAN, repeat TEXT);
CREATE TABLE playback_sessions (user_id TEXT, device_id TEXT, track_id TEXT, position_sec INT, state TEXT, ts TIMESTAMPTZ, PRIMARY KEY (user_id, device_id));
CREATE TABLE lyrics (track_id TEXT PRIMARY KEY, body TEXT);
```
