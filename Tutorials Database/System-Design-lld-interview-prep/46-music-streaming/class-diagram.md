# Music Streaming — Class Diagram

```mermaid
classDiagram
    class Artist { -id; -name }
    class Album { -id; -title; -artistId; -releaseDate }
    class Track { -id; -albumId; -title; -durationSec; -audioUrl; -bitrate }
    class Playlist { -id; -ownerId; -collaborative; -tracks[] }
    class Queue { -userId; -tracks[]; -currentIndex; -shuffle; -repeat }
    class PlaybackSession { -userId; -deviceId; -trackId; -positionSec; -state }
    class RadioSeed { -trackId | -artistId | -genre }
    class IRecsAlgo { <<interface>> +nextForRadio(seed) Track }
    class Lyrics { -trackId; -text }

    Album "1" o-- "*" Track
    Artist "1" o-- "*" Album
    Playlist "1" o-- "*" Track
    Queue --> Track
    PlaybackSession --> Track
```
