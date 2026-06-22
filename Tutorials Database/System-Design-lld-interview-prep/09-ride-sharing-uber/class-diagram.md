# Ride Sharing — Class Diagram

```mermaid
classDiagram
    class User { -id; -name; -phone; -rating; -region }
    class Rider { -paymentMethodId }
    class Driver { -vehicleId; -state; -currentLocation; -currentRideId?; -version }
    class Vehicle { -id; -plate; -type; -capacity }
    class Location { -lat; -lng; -heading; -ts }
    class RideRequest { -id; -riderId; -pickup; -drop; -vehicleType; -fareEstimate; -createdAt }
    class Ride {
      -id; -riderId; -driverId; -vehicleId
      -pickup; -drop; -state; -fare; -startedAt; -endedAt
      +transitionTo(newState) void
    }
    class IGeoIndex {
      <<interface>>
      +upsertDriver(id, location, attrs) void
      +removeDriver(id) void
      +nearby(location, radiusKm, vehicleType) Driver[]
    }
    class RedisGeoIndex
    class S2GeoIndex
    class IMatchingStrategy {
      <<interface>>
      +match(request) Driver?
    }
    class NearestDriverStrategy
    class BatchedMatcher
    class IPricingStrategy { <<interface>> +price(distanceKm, durationMin, vehicleType, surge) Money }
    class BasePricing
    class SurgePricingDecorator
    class ISurgeService { <<interface>> +multiplier(region, vehicleType) number }
    class DemandSupplySurge
    class IRoutingProvider { <<interface>> +eta(from, to) Eta }
    class GoogleRoutingAdapter
    class HereRoutingAdapter
    class RideService {
      +request(riderId, pickup, drop, vehicleType) Ride
      +driverAccept(driverId, rideId) Ride
      +rideStarted(rideId) void
      +rideCompleted(rideId, drop) Ride
      +cancel(rideId, by, reason) Ride
    }
    class LocationService { +ingest(driverId, location) void }
    class PaymentService { +charge(rideId, amount) Payment }
    class RatingService { +rate(rideId, by, value) void }

    User <|-- Rider
    User <|-- Driver
    Driver --> Vehicle
    Ride --> Rider
    Ride --> Driver
    Ride --> Vehicle
    IGeoIndex <|.. RedisGeoIndex
    IGeoIndex <|.. S2GeoIndex
    IMatchingStrategy <|.. NearestDriverStrategy
    IMatchingStrategy <|.. BatchedMatcher
    IPricingStrategy <|.. BasePricing
    SurgePricingDecorator --|> IPricingStrategy
    SurgePricingDecorator --> BasePricing
    ISurgeService <|.. DemandSupplySurge
    IRoutingProvider <|.. GoogleRoutingAdapter
    IRoutingProvider <|.. HereRoutingAdapter
    RideService --> IMatchingStrategy
    RideService --> IPricingStrategy
    RideService --> IGeoIndex
    RideService --> PaymentService
    LocationService --> IGeoIndex
```

## Explanation

- **Driver** carries `state` and `currentLocation`. Updates pour in through `LocationService.ingest()` which updates the geo index.
- **Ride** is the lifecycle envelope. Its `transitionTo(state)` enforces the allowed graph (e.g., can't go `IN_RIDE → REQUESTED`).
- **IGeoIndex** is the central abstraction. Two impls:
  - `RedisGeoIndex` uses `GEOADD`/`GEOSEARCH`.
  - `S2GeoIndex` uses S2 cells (Uber's actual choice for large-scale).
- **IMatchingStrategy** decides which available driver to offer. `NearestDriver` is the simplest; `BatchedMatcher` waits a few seconds to optimize global assignments (Uber's "marketplace optimizer").
- **Pricing**: `SurgePricingDecorator` wraps a `BasePricing`. The same Decorator pattern can add tolls, taxes, promo codes.
- **IRoutingProvider** is an adapter for external APIs (Google Maps, HERE, internal routing). Swappable per region.

### Relationships

- Inheritance: `Rider`, `Driver` extend `User` (light specialization).
- Composition: `Ride *-- {pickup, drop}` (value objects).
- Aggregation: `Ride o-- Driver / Vehicle`.
- Strategy + Decorator: pricing and matching swap independently.

### Why this shape

The geo index is the dominant cost driver — making it an interface forces the rest of the system to be agnostic to "GEO commands vs S2 cells vs Quadtree". The state machines (Driver, Ride) are explicit, not implicit — every interview asks about invalid transitions, and this design makes them illegal at the type level.
