# Google Drive — Class Diagram

```mermaid
classDiagram
    class DriveItem { -id; -name; -kind; -parentId?; -ownerId; -size; -trashed }
    class Permission { -itemId; -principalId; -role; -inheritFromParent }
    class ShareLink { -token; -itemId; -role; -expiresAt; -domainRestriction? }
    class Quota { -userId; -usedBytes; -limitBytes }
    class PermissionResolver { +effective(item, user) Role }
    class TrashManager { +trash(itemId); +restore(itemId); +purgeOlderThan(days) }

    DriveItem "0..1" --> DriveItem : parent
    DriveItem "1" o-- "*" Permission
    DriveItem "1" o-- "*" ShareLink
    PermissionResolver --> DriveItem
```
