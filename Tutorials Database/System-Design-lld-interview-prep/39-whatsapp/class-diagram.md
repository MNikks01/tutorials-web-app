# WhatsApp — Class Diagram

```mermaid
classDiagram
    class User { -id; -phone; -profile }
    class Device { -id; -userId; -platform; -publicKey }
    class Conversation { -id; -kind:'DIRECT'|'GROUP'; -members[] }
    class Message {
      -id; -conversationId; -senderId; -seq
      -ciphertextPerDevice: Map; -timestamp; -mediaRef?
    }
    class Receipt { -messageId; -recipientDeviceId; -kind:'DELIVERED'|'READ'; -ts }
    class PresenceSession { -userId; -deviceId; -ws; -onlineSince }
    class Gateway { +sendMessage(envelope) void; +fanOut(message, recipients) void }
    class MediaStore { +upload(bytes) url; +get(url) bytes }
    class IPushProvider { <<interface>> +push(token, payload) }
    class IceCipher { <<interface>> +encrypt; +decrypt }

    Conversation "1" o-- "*" Message
    User "1" o-- "*" Device
    Message "1" o-- "*" Receipt
    Gateway --> IPushProvider
    Gateway --> PresenceSession
    Message --> MediaStore
```
