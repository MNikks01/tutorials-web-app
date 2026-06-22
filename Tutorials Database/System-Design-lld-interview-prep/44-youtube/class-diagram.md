# YouTube — Class Diagram

```mermaid
classDiagram
    class Video { -id; -ownerId; -title; -description; -status; -ladder; -durationSec }
    class Variant { -resolution; -codec; -bitrate; -segmentManifestUrl }
    class UploadSession { -id; -videoId; -uploadedBytes; -totalBytes; -url }
    class TranscodeJob { -id; -videoId; -resolution; -status }
    class ITranscoder { <<interface>> +transcode(input, variant) Output }
    class FfmpegTranscoder
    class ICdnAdapter { <<interface>> +signUrl(path) }
    class CloudFrontAdapter
    class ViewEvent { -videoId; -userId; -ts; -region }
    class Comment { -id; -videoId; -userId; -text; -ts; -parentId? }
    class Like { -videoId; -userId; -kind }
    class VideoService { +upload(file); +publish(videoId) }
    class FeedService { +recommendations(userId) Video[] }

    Video "1" o-- "*" Variant
    Video "1" o-- "*" Comment
    UploadSession --> Video
    TranscodeJob --> Video
    VideoService --> ITranscoder
    VideoService --> ICdnAdapter
    ITranscoder <|.. FfmpegTranscoder
    ICdnAdapter <|.. CloudFrontAdapter
```
