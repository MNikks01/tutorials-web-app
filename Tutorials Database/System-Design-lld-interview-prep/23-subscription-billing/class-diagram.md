# Subscription Billing — Class Diagram

```mermaid
classDiagram
    class Customer { -id; -name; -email; -taxId }
    class Plan { -id; -name; -priceMinor; -interval; -intervalCount; -currency; -trialDays }
    class Addon { -id; -name; -priceMinor; -recurring }
    class Subscription {
      -id; -customerId; -planId; -addons[]
      -status; -trialEndsAt; -currentPeriodStart; -currentPeriodEnd
      -startedAt; -cancelAt?
    }
    class Invoice {
      -id; -customerId; -subscriptionId
      -periodStart; -periodEnd
      -subtotal; -tax; -credit; -total
      -status; -dueAt; -paidAt?
    }
    class InvoiceLine { -invoiceId; -type; -description; -amountMinor; -quantity; -proration }
    class Payment { -id; -invoiceId; -amountMinor; -status; -providerRef }
    class IProrationStrategy { <<interface>> +compute(oldPlan, newPlan, asOf) Money }
    class DailyProration
    class IDunningStrategy { <<interface>> +scheduleNextRetry(attempt) Date }
    class ExponentialDunning
    class ITaxStrategy { <<interface>> +tax(invoice, customer) Money }
    class RegionalTax
    class SubscriptionService
    class RenewalJob

    Customer "1" o-- "*" Subscription
    Subscription --> Plan
    Subscription "1" o-- "*" Addon
    Subscription "1" o-- "*" Invoice
    Invoice "1" *-- "1..*" InvoiceLine
    Invoice "1" o-- "*" Payment
    IProrationStrategy <|.. DailyProration
    IDunningStrategy <|.. ExponentialDunning
    ITaxStrategy <|.. RegionalTax
    SubscriptionService --> IProrationStrategy
    SubscriptionService --> ITaxStrategy
    RenewalJob --> SubscriptionService
    RenewalJob --> IDunningStrategy
```
