# Inventory Management — Class Diagram

```mermaid
classDiagram
    class Sku { -id; -name; -uom; -category }
    class Warehouse { -id; -name; -type }
    class Inventory { -sku; -warehouseId; -onHand; -reserved; -quarantined; -available; -version }
    class Lot { -id; -skuId; -warehouseId; -qty; -expiresAt; -receivedAt }
    class StockMovement { -id; -sku; -warehouseId; -type; -qty; -lotId?; -reason; -externalId; -at }
    class ReorderRule { -sku; -warehouseId; -reorderPoint; -reorderQty; -leadTimeDays }
    class PurchaseOrder { -id; -supplierId; -lines[]; -status; -expectedAt }
    class CycleCount { -id; -warehouseId; -sku; -counted; -systemQty; -discrepancy; -reason }
    class IPickStrategy { <<interface>> +pick(sku, warehouseId, qty) Allocation[] }
    class FifoPick
    class FefoPick
    class IMovementCommand { <<interface>> +execute(tx) void }
    class ReceiveCommand
    class ReserveCommand
    class CommitCommand
    class ReleaseCommand
    class TransferCommand
    class AdjustCommand
    class InventoryService

    Sku "1" o-- "*" Inventory
    Warehouse "1" o-- "*" Inventory
    Inventory "1" o-- "*" Lot
    InventoryService --> IMovementCommand
    IMovementCommand <|.. ReceiveCommand
    IMovementCommand <|.. ReserveCommand
    IMovementCommand <|.. CommitCommand
    IMovementCommand <|.. ReleaseCommand
    IMovementCommand <|.. TransferCommand
    IMovementCommand <|.. AdjustCommand
    InventoryService --> IPickStrategy
    IPickStrategy <|.. FifoPick
    IPickStrategy <|.. FefoPick
```
