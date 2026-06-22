# Car Rental — Class Diagram

```mermaid
classDiagram
    class Location { -id; -name; -city; -address; -hours }
    class VehicleCategory { -id; -name; -tier }
    class Vehicle {
      -id; -vin; -categoryId; -ownerId?; -currentLocationId; -status; -odometer
    }
    class Inventory { -locationId; -categoryId; -date; -available; -sold; -held }
    class VehicleAvailability { -vehicleId; -date; -reservedBy? }
    class Reservation {
      -id; -mode: ReservationMode; -categoryId?; -vehicleId?
      -pickupLoc; -dropoffLoc; -pickupAt; -dropoffAt
      -status; -totalMinor; -addOns[]; -insurance?
    }
    class RentalAgreement {
      -reservationId; -pickupOdometer; -pickupFuel; -pickupPhotos[]
      -dropoffOdometer?; -dropoffFuel?; -dropoffPhotos[]?
    }
    class ConditionRecord { -photos[]; -checklist; -notes }
    class Insurance { -plan; -premiumMinor; -coverageMinor }
    class IReservationStrategy { <<interface>> +hold(req) Reservation }
    class CategoryReservation
    class SpecificVehicleReservation
    class IPricingStrategy { <<interface>> +price(category, days, addOns, ctx) Money }

    Vehicle --> VehicleCategory
    Vehicle --> Location : currentLocation
    Inventory --> Location
    Inventory --> VehicleCategory
    VehicleAvailability --> Vehicle
    Reservation --> Location : pickup
    Reservation --> Location : dropoff
    Reservation "1" -- "0..1" RentalAgreement
    Reservation "1" -- "0..1" Insurance
    IReservationStrategy <|.. CategoryReservation
    IReservationStrategy <|.. SpecificVehicleReservation
```
