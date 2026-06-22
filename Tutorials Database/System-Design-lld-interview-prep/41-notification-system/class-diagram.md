# Notification System — Class Diagram

```mermaid
classDiagram
    class Notification { -id; -userId; -templateId; -channels[]; -data; -dedupKey; -scheduledAt? }
    class Template { -id; -channel; -locale; -body; -subject? }
    class UserPreference { -userId; -channel; -categoryOptIns; -dndStart; -dndEnd; -tz }
    class IFilter { <<interface>> +allow(n) bool }
    class DedupeFilter
    class PrefFilter
    class DndFilter
    class RateLimitFilter
    class IChannelProvider { <<interface>> +send(channel, recipient, payload) DeliveryAttempt }
    class SesProvider
    class TwilioProvider
    class FcmProvider
    class WebhookProvider
    class NotificationService { +enqueue(n); +send(n) }

    NotificationService --> IFilter
    NotificationService --> IChannelProvider
    IFilter <|.. DedupeFilter
    IFilter <|.. PrefFilter
    IFilter <|.. DndFilter
    IFilter <|.. RateLimitFilter
    IChannelProvider <|.. SesProvider
    IChannelProvider <|.. TwilioProvider
    IChannelProvider <|.. FcmProvider
    IChannelProvider <|.. WebhookProvider
```
