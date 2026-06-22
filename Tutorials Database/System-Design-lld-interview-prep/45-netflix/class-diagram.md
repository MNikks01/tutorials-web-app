# Netflix — Class Diagram

```mermaid
classDiagram
    class Title { -id; -kind:'MOVIE'|'SERIES'; -title; -synopsis; -genres }
    class Season { -id; -titleId; -number }
    class Episode { -id; -seasonId; -number; -durationSec }
    class Asset { -id; -episodeId; -resolution; -codec; -drm; -region; -manifestUrl }
    class Account { -id; -planId; -country }
    class Profile { -id; -accountId; -name; -maturityRating; -avatar }
    class WatchProgress { -profileId; -episodeId; -positionSec; -updatedAt }
    class Subscription { -accountId; -plan; -status; -periodEnd }
    class Rights { -titleId; -region; -fromDate; -toDate }
    class EntitlementService { +check(profile, episode) bool }
    class IDrm { <<interface>> +license(payload) Key }
    class WidevineAdapter
    class PlayReadyAdapter
    class IRecsAlgorithm { <<interface>> +home(profile) Title[] }

    Title "1" o-- "*" Season
    Season "1" o-- "*" Episode
    Episode "1" o-- "*" Asset
    Account "1" o-- "*" Profile
    Profile "1" o-- "*" WatchProgress
    WatchProgress --> Episode
    Title "1" o-- "*" Rights
    EntitlementService --> Rights
    IDrm <|.. WidevineAdapter
    IDrm <|.. PlayReadyAdapter
```
