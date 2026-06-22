# Movie Ticket Booking — Class Diagram

```mermaid
classDiagram
    class User { -id; -name; -email }
    class City { -id; -name }
    class Cinema { -id; -name; -cityId; -screens[] }
    class Screen { -id; -name; -cinemaId; -seats[] }
    class Seat { -id; -row; -number; -category }
    class Movie { -id; -name; -duration; -language }
    class Show { -id; -movieId; -screenId; -startAt; -basePrice }
    class ShowSeat {
      -id; -showId; -seatId; -status; -heldBy; -holdExpiresAt; -price
      +tryHold(userId) bool
      +confirmBooking() void
      +release() void
    }
    class Booking {
      -id; -userId; -showId; -seatIds[]; -status; -totalAmount; -holdExpiresAt
      +addSeat(s) void
      +confirm(payment) void
      +cancel() void
    }
    class Payment { -id; -bookingId; -amount; -status; -providerRef }
    class Ticket { -id; -bookingId; -qrCode }

    class BookingService {
      +hold(userId, showId, seatIds) Booking
      +confirm(bookingId, paymentRef) Ticket
      +cancel(bookingId) void
    }

    class ISeatLockStrategy {
      <<interface>>
      +tryLock(showSeatIds, userId, ttl) bool
      +confirm(showSeatIds) void
      +release(showSeatIds) void
    }
    class DbCasSeatLock
    class RedisRedlockSeatLock

    class IPricingStrategy { <<interface>> +priceFor(show, seats) Money }
    class FlatBasePricing
    class DynamicPricing

    class IDiscountStrategy { <<interface>> +apply(amount, ctx) Money }
    class PromoCodeDiscount
    class LoyaltyDiscount

    class IPaymentGateway { <<interface>> +createIntent(amount) PaymentIntent; +confirm(id) Payment }
    class RazorpayGateway
    class StripeGateway

    class INotifier { <<interface>> +send(channel, payload) void }
    class EmailNotifier
    class SmsNotifier

    Cinema "1" o-- "1..*" Screen
    Screen "1" o-- "1..*" Seat
    Show --> Movie
    Show --> Screen
    Show "1" o-- "*" ShowSeat
    Booking "1" o-- "1..*" ShowSeat
    Booking "1" -- "1" Payment
    Booking "1" -- "0..1" Ticket
    BookingService --> ISeatLockStrategy
    BookingService --> IPricingStrategy
    BookingService --> IDiscountStrategy
    BookingService --> IPaymentGateway
    BookingService --> INotifier
    ISeatLockStrategy <|.. DbCasSeatLock
    ISeatLockStrategy <|.. RedisRedlockSeatLock
    IPricingStrategy <|.. FlatBasePricing
    IPricingStrategy <|.. DynamicPricing
    IDiscountStrategy <|.. PromoCodeDiscount
    IDiscountStrategy <|.. LoyaltyDiscount
    IPaymentGateway <|.. RazorpayGateway
    IPaymentGateway <|.. StripeGateway
    INotifier <|.. EmailNotifier
    INotifier <|.. SmsNotifier
```

## Explanation

- **Show** is the join of a movie and a screen at a time. **ShowSeat** is the join of a show and a seat — the unit of inventory.
- **Booking** is the aggregate root for the purchase: it owns the held seats, the payment, and the ticket.
- The **Strategy** interfaces (`ISeatLockStrategy`, `IPricingStrategy`, etc.) are the central architectural feature — they let one codebase serve a small operator and a tentpole release without touching `BookingService`.
- **Aggregation vs Composition**: `Booking *-- Payment` (composition — payment doesn't exist outside booking), `Booking o-- ShowSeat` (aggregation — show seats outlive the booking).
- `BookingService` is the facade that controllers talk to; it pulls all strategies via constructor injection.
