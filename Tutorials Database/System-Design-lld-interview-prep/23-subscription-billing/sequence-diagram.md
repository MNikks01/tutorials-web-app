# Subscription Billing — Sequence Diagrams

## 1. Renewal

```mermaid
sequenceDiagram
    participant Cron as RenewalJob
    participant DB
    participant Tax
    participant PSP
    participant Bus
    loop hourly
      Cron->>DB: SELECT subscriptions WHERE current_period_end <= now() AND status IN ('ACTIVE','PAST_DUE')
      DB-->>Cron: list
      loop per sub
        Cron->>DB: INSERT invoice with lines from plan + addons
        Cron->>Tax: compute tax
        Cron->>DB: UPDATE invoice total
        Cron->>PSP: charge(customer.paymentMethod, invoice.total)
        alt success
          Cron->>DB: UPDATE invoice PAID; subscription.currentPeriodEnd += interval
          Cron->>Bus: SubscriptionRenewed
        else
          Cron->>DB: UPDATE invoice FAILED; subscription.status=PAST_DUE
          Cron->>Bus: PaymentFailed (triggers dunning)
        end
      end
    end
```

## 2. Upgrade with Proration

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Prorate as ProrationStrategy
    participant DB
    U->>API: PATCH /subscriptions/{id} {planId: newPlan}
    API->>Prorate: compute(currentSub, newPlan, now)
    Prorate-->>API: { creditMinor, chargeMinor }
    API->>DB: INSERT invoice (proration lines)
    API->>DB: UPDATE subscription SET plan_id = newPlanId
    API->>PSP: charge(invoice.total)
    API-->>U: success
```

## 3. Dunning

```mermaid
sequenceDiagram
    participant Cron
    participant Dunning
    participant PSP
    Cron->>Dunning: retry attempt N
    Dunning->>PSP: charge
    alt success
      Dunning->>DB: invoice PAID; subscription ACTIVE
    else fail
      alt attempt < max
        Dunning->>DB: schedule next retry (1d/3d/7d)
      else
        Dunning->>DB: invoice VOID; subscription CANCELLED
        Dunning->>Bus: SubscriptionCancelled
      end
    end
```
