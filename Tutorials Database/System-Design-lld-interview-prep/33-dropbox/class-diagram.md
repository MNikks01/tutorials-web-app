# Dropbox — Class Diagram

```mermaid
classDiagram
    class User
    class Namespace { -id; -userId; -rootPath }
    class FileEntry { -id; -path; -current_version_id }
    class FileVersion { -id; -fileId; -hash; -size; -blockHashes[]; -modifiedAt; -modifiedBy }
    class Block { -hash; -refCount; -url; -size }
    class Device { -id; -userId; -lastSyncCursor }
    class SyncEvent { -cursor; -type; -path; -versionId }
    class ShareLink { -token; -fileId; -mode; -expiresAt }
    class IChunker { <<interface>> +chunk(stream) Hash[] }
    class FixedSizeChunker
    class ContentDefinedChunker
    class IBlockStore { <<interface>> +put(hash, bytes); +get(hash) bytes }
    class S3BlockStore
    class FileService
    class SyncService

    Namespace "1" o-- "*" FileEntry
    FileEntry "1" o-- "*" FileVersion
    FileVersion "1" o-- "*" Block
    FileService --> IChunker
    FileService --> IBlockStore
    SyncService --> SyncEvent
    IChunker <|.. FixedSizeChunker
    IChunker <|.. ContentDefinedChunker
    IBlockStore <|.. S3BlockStore
```
