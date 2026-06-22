# Email Service — Class Diagram

```mermaid
classDiagram
    class Email { -id; -from; -to[]; -subject; -html; -text; -headers }
    class Domain { -name; -dkimKey; -verifications }
    class IpPool { -name; -ips[]; -warmupSchedule }
    class SuppressionEntry { -address; -type; -reason; -addedAt }
    class BounceEvent { -emailId; -type:'HARD'|'SOFT'; -reason }
    class ComplaintEvent { -emailId; -feedback }
    class OpenEvent { -emailId; -ts; -ua; -ip }
    class ClickEvent { -emailId; -url; -ts }
    class IIpStrategy { <<interface>> +select(pool, domain) Ip }
    class WarmupAwareStrategy
    class IEspAdapter { <<interface>> +send(email, ip) AckId }
    class SmtpAdapter
    class EmailService { +send(req) Email }

    EmailService --> IIpStrategy
    EmailService --> IEspAdapter
    IIpStrategy <|.. WarmupAwareStrategy
    IEspAdapter <|.. SmtpAdapter
    Email --> Domain
    Domain --> IpPool
```
