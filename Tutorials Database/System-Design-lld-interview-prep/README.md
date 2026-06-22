# LLD Interview Preparation Repository

A production-grade Low-Level Design (LLD) interview prep repository targeting Senior Engineer / SDE-2 / SDE-3 roles at FAANG and top product companies (Google, Amazon, Microsoft, Meta, Apple, Netflix, Uber, Airbnb, Stripe, Atlassian, Salesforce, LinkedIn, Walmart Global Tech, Adobe, Oracle, Goldman Sachs, Morgan Stanley, Razorpay, PhonePe, Swiggy, Zomato, Flipkart).

## Status

**All 50 problems complete.** 350 problem files + 3 root files = 353 markdown files, ~26K lines, ~150K words. Languages used in code: **TypeScript** (primary), **JavaScript (Node.js)** (mechanical port), with Java sketches where contention/concurrency interviews call for it.

## Repository Layout

Each problem folder contains the same 7 files:

```
NN-problem-name/
├── README.md                # 23-section design doc
├── class-diagram.md         # Mermaid UML
├── sequence-diagram.md      # Mermaid sequence flows
├── api-design.md            # REST API contract
├── database-design.md       # SQL + NoSQL schemas
├── capacity-estimation.md   # DAU, RPS, storage math
└── implementation-notes.md  # TypeScript reference impl
```

Plus three root files: [`README.md`](./README.md) (this), [`study-plan.md`](./study-plan.md), [`dependency-graph.md`](./dependency-graph.md).

## 50-Problem Index

### 1. Resource & Booking Systems
| # | Problem | Folder |
|---|---|---|
| 1 | Parking Lot | [`01-parking-lot`](./01-parking-lot/) |
| 2 | Parking Lot Multi-Threaded | [`11-parking-lot-multithreaded`](./11-parking-lot-multithreaded/) |
| 3 | Elevator System | [`02-elevator-system`](./02-elevator-system/) |
| 4 | Multi-Elevator Management | [`12-multi-elevator-management`](./12-multi-elevator-management/) |
| 5 | Meeting Room Scheduler | [`07-meeting-room-scheduler`](./07-meeting-room-scheduler/) |
| 6 | Recurrent Meeting Scheduler | [`13-recurrent-meeting-scheduler`](./13-recurrent-meeting-scheduler/) |
| 7 | Movie Ticket Booking | [`03-movie-ticket-booking`](./03-movie-ticket-booking/) |
| 8 | Airline Reservation | [`14-airline-reservation`](./14-airline-reservation/) |
| 9 | Hotel Reservation | [`15-hotel-reservation`](./15-hotel-reservation/) |
| 10 | Car Rental | [`16-car-rental`](./16-car-rental/) |

### 2. Commerce & Payment
| # | Problem | Folder |
|---|---|---|
| 11 | Shopping Cart | [`05-shopping-cart`](./05-shopping-cart/) |
| 12 | Amazon-Like Order Management | [`17-amazon-order-management`](./17-amazon-order-management/) |
| 13 | Payment Wallet | [`06-wallet-system`](./06-wallet-system/) |
| 14 | Splitwise | [`04-splitwise`](./04-splitwise/) |
| 15 | Inventory Management | [`18-inventory-management`](./18-inventory-management/) |
| 16 | Restaurant Ordering | [`19-restaurant-ordering`](./19-restaurant-ordering/) |
| 17 | Food Delivery | [`20-food-delivery`](./20-food-delivery/) |
| 18 | Stock Trading Platform | [`21-stock-trading-platform`](./21-stock-trading-platform/) |
| 19 | Coupon Management | [`22-coupon-management`](./22-coupon-management/) |
| 20 | Subscription Billing | [`23-subscription-billing`](./23-subscription-billing/) |

### 3. Text Editors & Documents
| # | Problem | Folder |
|---|---|---|
| 21 | Text Editor | [`24-text-editor`](./24-text-editor/) |
| 22 | Text Editor with Undo/Redo | [`25-text-editor-undo-redo`](./25-text-editor-undo-redo/) |
| 23 | Google Docs | [`26-google-docs`](./26-google-docs/) |
| 24 | Microsoft Word | [`27-microsoft-word`](./27-microsoft-word/) |
| 25 | Excel Spreadsheet | [`28-excel-spreadsheet`](./28-excel-spreadsheet/) |
| 26 | Formula Engine | [`29-formula-engine`](./29-formula-engine/) |

### 4. Files & Storage
| # | Problem | Folder |
|---|---|---|
| 27 | File System | [`08-file-system`](./08-file-system/) |
| 28 | In-Memory File System | [`30-in-memory-file-system`](./30-in-memory-file-system/) |
| 29 | Unix find Command | [`31-unix-find-command`](./31-unix-find-command/) |
| 30 | Log Storage System | [`32-log-storage`](./32-log-storage/) |
| 31 | Dropbox | [`33-dropbox`](./33-dropbox/) |
| 32 | Google Drive | [`34-google-drive`](./34-google-drive/) |

### 5. Search & Indexing
| # | Problem | Folder |
|---|---|---|
| 33 | Dictionary App | [`35-dictionary-app`](./35-dictionary-app/) |
| 34 | Phone Directory | [`36-phone-directory`](./36-phone-directory/) |
| 35 | Search Autocomplete | [`37-search-autocomplete`](./37-search-autocomplete/) |
| 36 | Search Engine | [`38-search-engine`](./38-search-engine/) |
| 37 | URL Shortener | [`10-url-shortener`](./10-url-shortener/) |

### 6. Social & Communication
| # | Problem | Folder |
|---|---|---|
| 38 | WhatsApp | [`39-whatsapp`](./39-whatsapp/) |
| 39 | Messenger | [`40-messenger`](./40-messenger/) |
| 40 | Notification System | [`41-notification-system`](./41-notification-system/) |
| 41 | Email Service | [`42-email-service`](./42-email-service/) |
| 42 | News Feed | [`43-news-feed`](./43-news-feed/) |

### 7. Media & Streaming
| # | Problem | Folder |
|---|---|---|
| 43 | YouTube | [`44-youtube`](./44-youtube/) |
| 44 | Netflix | [`45-netflix`](./45-netflix/) |
| 45 | Music Streaming Service | [`46-music-streaming`](./46-music-streaming/) |

### 8. Transport & Tracking
| # | Problem | Folder |
|---|---|---|
| 46 | Ride Sharing (Uber) | [`09-ride-sharing-uber`](./09-ride-sharing-uber/) |
| 47 | Train Platform Management | [`47-train-platform`](./47-train-platform/) |
| 48 | Delivery Tracking System | [`48-delivery-tracking`](./48-delivery-tracking/) |

### 9. Gaming & Leaderboards
| # | Problem | Folder |
|---|---|---|
| 49 | Fantasy League Leaderboard | [`49-fantasy-leaderboard`](./49-fantasy-leaderboard/) |
| 50 | Multiplayer Gaming Leaderboard | [`50-multiplayer-leaderboard`](./50-multiplayer-leaderboard/) |

## How To Use

1. **Pick your study track** in [`study-plan.md`](./study-plan.md) (30 / 60 / 90 day).
2. **Follow the recommended order** in [`dependency-graph.md`](./dependency-graph.md). It groups foundational problems first (Parking Lot, Elevator, Movie Booking), then composes them into harder ones (Ride Sharing, YouTube).
3. **For each problem:** sketch the class diagram from memory before reading the file; then compare; then implement.
4. **Mock interviews:** pick a problem you haven't touched in 2 weeks, whiteboard the full design in 40 minutes.

## Standard 23-Section Template (per README)

1. Problem Statement
2. Requirement Gathering
3. Capacity Estimation → `capacity-estimation.md`
4. Core Entities
5. Domain Model
6. UML Class Diagram → `class-diagram.md`
7. Sequence Diagram → `sequence-diagram.md`
8. State Diagram (where applicable)
9. API Design → `api-design.md`
10. Database Design → `database-design.md`
11. Design Patterns Used
12. SOLID Principles
13. Concurrency Handling
14. Scalability Considerations
15. Reliability
16. Security
17. Extensibility
18. Tradeoffs
19. Interview Discussion
20. Evolution Roadmap (v1 → v4)
21. Production Grade Code → `implementation-notes.md`
22. Unit Tests
23. Key Learnings

## Conventions

- **Diagrams:** Mermaid (renders in GitHub, VS Code, Obsidian).
- **Code:** TypeScript-first; concepts trivially port to Java/Go/Python.
- **API style:** REST + JSON; idempotency keys on mutating endpoints; error envelope `{ error: { code, message, details } }`.
- **Currency:** integer minor units (cents, paise). No floats for money.
- **Concurrency default:** DB CAS preferred (`UPDATE ... WHERE status='X'`); Redis lock when needed for hot resources; per-spot mutex only for in-process toys.

## Depth Note

Problems 01–10 (the original ten) are the most detailed reference implementations — they show the full template at maximum depth. Problems 11–50 use the same 7-file structure but lean on the foundational patterns established in the first ten (e.g., Hotel/Airline/Train reservations all reference the inventory-CAS pattern from Movie Ticket Booking). Read 01–10 first; later problems make more sense in that order.
