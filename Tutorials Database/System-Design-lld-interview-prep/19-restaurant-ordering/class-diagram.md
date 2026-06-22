# Restaurant Ordering — Class Diagram

```mermaid
classDiagram
    class Restaurant { -id; -name; -timezone }
    class MenuItem { -id; -name; -priceMinor; -stationId; -modifierGroups[] }
    class ModifierGroup { -id; -name; -minSelect; -maxSelect; -options[] }
    class Modifier { -id; -name; -priceDeltaMinor }
    class Table { -id; -capacity; -status; -currentOrderId? }
    class Order {
      -id; -restaurantId; -channel: DINE_IN|TAKEAWAY|DELIVERY
      -tableId?; -items[]; -status
    }
    class OrderItem {
      -id; -menuItemId; -qty; -selectedModifierIds[]; -notes
      -status; -stationId; -unitPriceMinor; -totalMinor
    }
    class KitchenStation { -id; -name }
    class Bill { -orderId; -subtotalMinor; -taxMinor; -tipMinor; -totalMinor; -splits[] }
    class BillSplit { -billId; -portion; -assignedItemIds[] | -amountMinor }
    class Payment { -id; -billSplitId; -amountMinor; -method }
    class ISplitStrategy { <<interface>> +split(bill, params) BillSplit[] }
    class SplitByItem
    class SplitByAmount
    class SplitEvenly

    MenuItem "1" o-- "*" ModifierGroup
    ModifierGroup "1" o-- "*" Modifier
    Order "1" *-- "1..*" OrderItem
    OrderItem --> MenuItem
    OrderItem --> KitchenStation
    Bill --> Order
    Bill "1" o-- "*" BillSplit
    Payment --> BillSplit
    ISplitStrategy <|.. SplitByItem
    ISplitStrategy <|.. SplitByAmount
    ISplitStrategy <|.. SplitEvenly
```
