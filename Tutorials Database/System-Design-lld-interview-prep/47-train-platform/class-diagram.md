# Train — Class Diagram

```mermaid
classDiagram
    class Train { -number; -name; -schedule[] }
    class StationStop { -trainId; -stationCode; -arr; -dep; -dayOffset }
    class JourneyInstance { -trainId; -date; -inventory: Map }
    class CoachClass { -code; -capacity }
    class Inventory { -trainId; -date; -classCode; -authorized; -confirmed; -racLimit; -wlLimit }
    class Booking { -pnr; -journeyInstanceId; -passengers[]; -status; -class }
    class WaitlistEntry { -bookingId; -position }
    class TatkalWindow { -opensAt; -tatkalQuota }
    class BookingService

    Train "1" o-- "*" StationStop
    Booking --> JourneyInstance
    JourneyInstance "1" o-- "*" Inventory
    Inventory "1" o-- "*" WaitlistEntry
```
