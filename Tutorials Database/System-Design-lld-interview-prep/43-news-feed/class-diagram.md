# News Feed — Class Diagram

```mermaid
classDiagram
    class User { -id; -followingCount; -followersCount }
    class Follow { -follower; -followee; -since }
    class Post { -id; -authorId; -content; -mediaUrl; -createdAt; -visibility }
    class TimelineCache { -userId; -postIds[]; -lastUpdated }
    class IFanOutStrategy { <<interface>> +deliver(post) void }
    class PushFanOut
    class PullOnRead
    class HybridFanOut
    class IRanker { <<interface>> +rank(posts, viewer) Post[] }
    class FeedService { +loadFeed(userId, cursor) Post[] }

    Follow --> User
    FeedService --> IFanOutStrategy
    FeedService --> IRanker
    FeedService --> TimelineCache
    IFanOutStrategy <|.. PushFanOut
    IFanOutStrategy <|.. PullOnRead
    IFanOutStrategy <|.. HybridFanOut
```
