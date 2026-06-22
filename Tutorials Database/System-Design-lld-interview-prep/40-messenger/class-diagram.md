# Messenger — Class Diagram

```mermaid
classDiagram
    class Conversation
    class Message
    class Reaction { -msgId; -userId; -emoji; -ts }
    class Thread { -parentMsgId; -replies[] }
    class Bot { -id; -name; -webhookUrl }
    class IIntegrationAdapter { <<interface>> +deliver(botId, message) }

    Message "1" o-- "*" Reaction
    Message "1" o-- "0..1" Thread
    Bot --> IIntegrationAdapter
```

For the rest of the model, see `39-whatsapp/class-diagram.md`.
