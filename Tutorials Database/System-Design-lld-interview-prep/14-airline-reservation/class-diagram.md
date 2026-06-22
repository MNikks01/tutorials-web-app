# Airline Reservation — Class Diagram

```mermaid
classDiagram
    class Airport { -code; -name; -tz; -country }
    class Aircraft { -tailNumber; -model; -seatMap }
    class Flight { -flightNumber; -from; -to; -depTimeLocal; -arrTimeLocal; -aircraftType; -airlineCode }
    class FlightInstance { -id; -flightId; -depUtc; -arrUtc; -aircraftId; -status }
    class FareClass { -code; -name; -refundable; -changeable; -baggageKg; -bookingClass }
    class Inventory { -flightInstanceId; -fareClass; -authorized; -sold; -held; -version }
    class Seat { -flightInstanceId; -row; -col; -class; -pnrId?; -features[] }
    class Passenger { -firstName; -lastName; -dob; -gender; -docType; -docNumber }
    class Pnr {
      -id; -status; -bookedAt
      -segments[]; -passengers[]; -ancillaries[]
      +confirm() void
      +cancel(reason) RefundQuote
    }
    class Segment { -pnrId; -flightInstanceId; -fareClass; -seats[] }
    class Ancillary { -type; -segmentId?; -passengerId?; -priceMinor }
    class FareRule { -fareClass; -hoursBeforeDeparture; -refundPercent; -changeFeeMinor }
    class IPricingStrategy { <<interface>> +price(itinerary, ctx) Money }
    class IRefundPolicy { <<interface>> +quote(pnr, segment, now) Money }
    class ISeatStrategy { <<interface>> +assign(flight, prefs) Seat }
    class PnrService { +search(); +hold(); +confirm(); +cancel() }

    Flight --> Airport : from
    Flight --> Airport : to
    FlightInstance --> Flight
    Aircraft "1" o-- "*" Seat
    Inventory --> FlightInstance
    Pnr "1" *-- "1..*" Segment
    Pnr "1" *-- "1..*" Passenger
    Pnr "1" o-- "*" Ancillary
    Segment --> FlightInstance
    Segment "1" o-- "*" Seat
    PnrService --> IPricingStrategy
    PnrService --> IRefundPolicy
    PnrService --> ISeatStrategy
```

## Explanation

- **`Flight`** is the timetable definition; **`FlightInstance`** is a specific operating date.
- **`Inventory`** is keyed by `(flightInstance, fareClass)`: `authorized` (bookable count incl. overbooking), `sold`, `held`. The hot CAS target.
- **`Seat`** belongs to the aircraft type via `Aircraft.seatMap`; per-flight assignment lives on `Seat.pnrId`.
- **`Pnr`** is the aggregate root for one booking; contains segments (flights flown), passengers, and ancillaries.
- Strategies decouple business rules: pricing (yield/revenue management), refund (fare-rule lookup), seat (auto vs paid choice).
