# Backend Terminology Dictionary

A reference for every important term used across this course. Each entry: **Definition · Why it exists · Example · Related concepts**. Organized by category — use Ctrl+F to jump to a term.

---

## A. Computer Science Fundamentals

**CPU (Central Processing Unit)** — The chip that executes instructions. *Why:* all computation ultimately reduces to CPU cycles; backend performance tuning often comes down to CPU-bound vs I/O-bound work. *Example:* a CPU-bound Node.js process (heavy JSON parsing) blocks the event loop. *Related:* Process, Thread, Concurrency.

**Memory (RAM)** — Volatile, fast storage for running programs and data. *Why:* the speed gap between RAM and disk is why caching exists. *Example:* Redis stores data in RAM for sub-millisecond reads. *Related:* Cache, Swap, Garbage Collection.

**Process** — An independently running program with its own memory space. *Why:* isolation — one process crashing shouldn't crash another. *Example:* each Node.js cluster worker is a separate process. *Related:* Thread, PID, Container.

**Thread** — A unit of execution within a process, sharing memory with other threads in that process. *Why:* enables parallelism without the overhead of separate processes. *Example:* Node's libuv thread pool handles file I/O off the main thread. *Related:* Concurrency, Parallelism, Race Condition.

**Concurrency** — Multiple tasks making progress over overlapping time periods (not necessarily simultaneously). *Why:* lets a single-threaded server (like Node.js) handle thousands of connections via non-blocking I/O. *Example:* Node's event loop interleaving many pending requests. *Related:* Parallelism, Event Loop, Async/Await.

**Parallelism** — Multiple tasks executing literally at the same time on multiple CPU cores. *Why:* true speedup for CPU-bound work. *Example:* Node.js `cluster` module forking workers per CPU core. *Related:* Concurrency, Multi-threading.

**Context Switching** — The OS saving one process/thread's state and loading another's. *Why:* enables multitasking on limited CPUs, but has overhead. *Example:* too many threads cause "thrashing" — most CPU time spent switching, not working. *Related:* Scheduling, Process, Thread.

**Scheduling** — The OS algorithm deciding which process/thread runs next on the CPU. *Why:* fairness and responsiveness across competing workloads. *Example:* Linux's CFS (Completely Fair Scheduler). *Related:* Context Switching, Priority.

**Big O Notation** — A way to describe how an algorithm's time/space requirements grow with input size. *Why:* lets engineers compare algorithm efficiency independent of hardware. *Example:* a database index turns an O(n) table scan into an O(log n) lookup. *Related:* Time Complexity, Space Complexity, Indexing.

**Data Structure** — An organized way to store and access data (array, linked list, hash map, tree, graph, etc.). *Why:* the right structure makes operations fast; the wrong one causes production slowdowns. *Example:* a hash map gives O(1) lookups for a rate-limiter's request counts. *Related:* Big O, Indexing, Cache.

---

## B. Internet & Networking

**Internet** — A global network of interconnected networks using standardized protocols (TCP/IP). *Why:* the substrate every backend system runs on. *Related:* TCP/IP, ISP, DNS.

**LAN (Local Area Network)** — A network confined to a small area (office, datacenter rack). *Why:* low-latency communication between physically close machines. *Related:* WAN, VPC.

**WAN (Wide Area Network)** — A network spanning large geographic areas, connecting LANs. *Why:* enables multi-region/global systems. *Related:* CDN, Multi-region deployment.

**VPN (Virtual Private Network)** — An encrypted tunnel over a public network that makes remote resources appear local. *Why:* secure access to private infrastructure without exposing it publicly. *Example:* engineers VPN into a private VPC to access a staging database. *Related:* TLS, Firewall, VPC.

**ISP (Internet Service Provider)** — A company providing access to the internet. *Why:* the first hop of every request leaving a user's device. *Related:* DNS, Routing.

**DNS (Domain Name System)** — Translates human-readable domain names (api.example.com) into IP addresses. *Why:* IPs are hard to remember and can change; DNS provides a stable name layer. *Example:* `api.example.com` → `203.0.113.10`. *Related:* DHCP, CDN, Load Balancer.

**DHCP (Dynamic Host Configuration Protocol)** — Automatically assigns IP addresses to devices on a network. *Why:* removes manual IP configuration. *Related:* NAT, LAN.

**NAT (Network Address Translation)** — Maps private IP addresses to a public IP (and back) so multiple devices share one public IP. *Why:* conserves the limited IPv4 address space and hides internal topology. *Example:* all servers in a private subnet reach the internet through a NAT gateway. *Related:* Firewall, VPC, Reverse Proxy.

**Reverse Proxy** — A server that sits in front of backend servers and forwards client requests to them. *Why:* centralizes TLS termination, load balancing, caching, and hides backend topology. *Example:* Nginx forwarding `/api/*` to a Node.js cluster. *Related:* Load Balancer, API Gateway, CDN.

**Gateway** — A node that connects two different networks, often translating protocols. *Why:* lets isolated networks interoperate. *Related:* API Gateway, NAT.

**Firewall** — A system that filters network traffic based on rules. *Why:* the first line of defense against unauthorized access. *Example:* allowing inbound traffic only on ports 443 and 22. *Related:* Security Groups, NAT, DDoS.

**Load Balancer** — Distributes incoming traffic across multiple backend servers. *Why:* enables horizontal scaling and high availability — no single server is a bottleneck or single point of failure. *Example:* AWS ALB distributing requests across 10 EC2 instances using round-robin or least-connections. *Related:* Reverse Proxy, Horizontal Scaling, Health Check.

**CDN (Content Delivery Network)** — A geographically distributed network of servers caching content close to users. *Why:* reduces latency and origin load for static (and increasingly dynamic) content. *Example:* Cloudflare/CloudFront serving images and JS bundles from an edge node near the user. *Related:* Cache, Edge Computing, Reverse Proxy.

**TCP (Transmission Control Protocol)** — A connection-oriented, reliable, ordered transport protocol. *Why:* guarantees delivery and order — essential for HTTP, databases, etc. *Example:* every HTTP/1.1 and HTTP/2 connection runs over TCP. *Related:* UDP, Three-Way Handshake, HTTP.

**UDP (User Datagram Protocol)** — A connectionless, unreliable, unordered transport protocol with minimal overhead. *Why:* speed over reliability — acceptable when occasional loss is fine. *Example:* video calls, DNS queries, QUIC (HTTP/3's transport). *Related:* TCP, QUIC, HTTP/3.

**HTTP (HyperText Transfer Protocol)** — Application-layer protocol for client-server communication on the web. *Why:* the universal language of web APIs. *Related:* HTTPS, REST, Status Codes.

**HTTPS** — HTTP over TLS (encrypted). *Why:* confidentiality, integrity, and authentication of web traffic. *Related:* TLS, SSL, Certificate.

**HTTP/2** — A binary, multiplexed revision of HTTP allowing multiple requests over one connection. *Why:* removes head-of-line blocking present in HTTP/1.1's connection-per-request model. *Related:* HTTP/3, Multiplexing.

**HTTP/3 / QUIC** — HTTP over QUIC (a UDP-based transport). *Why:* avoids TCP head-of-line blocking entirely and reduces connection setup latency. *Related:* UDP, TLS 1.3.

**WebSocket** — A protocol providing full-duplex, persistent communication over a single TCP connection, initiated via an HTTP upgrade. *Why:* real-time, bidirectional communication (chat, live dashboards) without polling. *Related:* SSE, Long Polling.

**SSE (Server-Sent Events)** — A one-way protocol where a server pushes updates to a client over HTTP. *Why:* simpler than WebSockets when only server→client streaming is needed. *Example:* live notification feeds. *Related:* WebSocket, Streaming.

**FTP (File Transfer Protocol)** — A protocol for transferring files between client and server. *Why:* historically the standard for file transfer; largely replaced by HTTPS/SFTP for security. *Related:* SFTP, Object Storage.

**SMTP / IMAP / POP3** — Email protocols: SMTP sends mail, IMAP/POP3 retrieve it. *Why:* the backbone of all email-based backend integrations (notifications, password resets). *Related:* Webhooks, Background Jobs.

**SSH (Secure Shell)** — An encrypted protocol for remote command-line access. *Why:* secure server administration. *Related:* TLS, VPN, Key-based Authentication.

**TLS / SSL** — Cryptographic protocols providing secure communication over a network (SSL is the deprecated predecessor of TLS). *Why:* encrypts data in transit and authenticates the server (and optionally client). *Related:* HTTPS, Certificate, Encryption.

---

## C. HTTP & Web

**Request Lifecycle** — The full journey of an HTTP request: DNS resolution → TCP/TLS handshake → request sent → server processing → response sent → connection closed/kept-alive. *Why:* understanding each stage is essential for debugging latency. *Related:* Middleware, Reverse Proxy.

**Header** — Key-value metadata sent with HTTP requests/responses (e.g., `Content-Type`, `Authorization`). *Why:* carries metadata without polluting the body. *Related:* Cookie, CORS, Content Negotiation.

**Cookie** — A small piece of data stored by the browser and sent with subsequent requests to the same domain. *Why:* enables stateful sessions over stateless HTTP. *Related:* Session, JWT, CSRF.

**Session** — Server-side stored state associated with a client, typically identified via a cookie. *Why:* lets servers "remember" a logged-in user across requests. *Related:* Cookie, JWT, Redis (session store).

**JWT (JSON Web Token)** — A signed, self-contained token encoding claims (e.g., user ID, roles, expiry). *Why:* stateless authentication — the server doesn't need to store session data. *Example:* `Authorization: Bearer <jwt>`. *Related:* OAuth, Session, Signature.

**REST (Representational State Transfer)** — An architectural style for APIs using HTTP methods and resource-oriented URLs. *Why:* a simple, cacheable, stateless convention understood industry-wide. *Related:* HTTP Methods, Idempotency, HATEOAS.

**GraphQL** — A query language and runtime allowing clients to request exactly the data they need from a single endpoint. *Why:* avoids over-fetching/under-fetching common in REST, and reduces round trips for complex UIs. *Related:* Resolver, N+1 Problem, Schema.

**gRPC** — A high-performance RPC framework using HTTP/2 and Protocol Buffers. *Why:* fast, strongly-typed service-to-service communication, common in microservices. *Related:* Protobuf, Microservices, HTTP/2.

**Webhook** — A user-defined HTTP callback: server A calls a URL on server B when an event happens. *Why:* push-based integration instead of polling. *Example:* Stripe calling your `/webhooks/stripe` endpoint on a successful payment. *Related:* Event-Driven Architecture, Idempotency.

**Rate Limiting** — Restricting how many requests a client can make in a time window. *Why:* protects against abuse, DoS, and runaway costs. *Example:* "100 requests per minute per API key," enforced via Redis counters. *Related:* Throttling, Token Bucket, DDoS.

**Idempotency** — A property where performing an operation multiple times has the same effect as performing it once. *Why:* safe retries on network failure without duplicate side effects (e.g., double charges). *Example:* `PUT /orders/123` is idempotent; `POST /orders` is not unless an idempotency key is used. *Related:* PUT vs POST, Idempotency Key.

**CORS (Cross-Origin Resource Sharing)** — A browser security mechanism controlling which origins can call an API. *Why:* prevents malicious sites from making authenticated requests to other sites on a user's behalf by default. *Related:* Same-Origin Policy, Preflight Request.

**CSRF (Cross-Site Request Forgery)** — An attack tricking a logged-in user's browser into making unwanted requests to a site they're authenticated with. *Why understanding matters:* defended via CSRF tokens, SameSite cookies. *Related:* CORS, Cookie, SameSite.

**Content Negotiation** — The mechanism by which a client and server agree on response format (via `Accept`/`Content-Type` headers). *Why:* one endpoint can serve JSON, XML, etc. depending on client needs. *Related:* Headers.

**ETag** — A response header representing a version/fingerprint of a resource, used for caching and conditional requests. *Why:* avoids re-sending unchanged data. *Example:* `If-None-Match` returns 304 if the ETag matches. *Related:* Caching Headers, Conditional GET.

**Status Code** — A 3-digit HTTP response code indicating outcome (2xx success, 3xx redirect, 4xx client error, 5xx server error). *Why:* a standardized way for clients to programmatically handle outcomes. *Related:* REST, Error Handling.

---

## D. API Engineering

**API (Application Programming Interface)** — A defined contract for how software components communicate. *Why:* decouples implementation from consumers. *Related:* REST, RPC, SDK.

**RPC (Remote Procedure Call)** — Calling a function on a remote system as if it were local. *Why:* simplifies cross-network calls conceptually. *Related:* gRPC, Microservices.

**Pagination** — Splitting a large result set into pages. *Why:* prevents huge responses from overwhelming clients/servers. *Example:* cursor-based pagination (`?after=<cursor>`) vs offset-based (`?page=2&limit=20`). *Related:* Cursor, Offset.

**Versioning (API)** — A strategy for evolving an API without breaking existing clients (e.g., `/v1/`, header-based). *Why:* backward compatibility is a production requirement, not optional. *Related:* Breaking Change, Deprecation.

**OpenAPI / Swagger** — A specification (and tooling) for describing REST APIs in a machine-readable format. *Why:* enables auto-generated docs, client SDKs, and contract testing. *Related:* Contract Testing, API Gateway.

**API Gateway** — A single entry point that routes, authenticates, rate-limits, and aggregates requests to backend services. *Why:* centralizes cross-cutting concerns for microservices. *Related:* Reverse Proxy, Microservices, BFF.

**BFF (Backend for Frontend)** — A backend layer tailored to a specific frontend's needs, sitting between clients and core services. *Why:* avoids forcing all clients (web, mobile) to consume the same generic API shape. *Related:* API Gateway, GraphQL.

---

## E. Architecture

**Monolith** — A single deployable application containing all functionality. *Why:* simplicity for small teams/early-stage products. *Related:* Modular Monolith, Microservices.

**Modular Monolith** — A monolith internally organized into well-bounded modules with enforced boundaries. *Why:* gets most of microservices' organizational benefits without the operational overhead. *Related:* Bounded Context, Domain-Driven Design.

**Microservices** — An architecture where independently deployable services each own a business capability and communicate over a network. *Why:* independent scaling, deployment, and team ownership at the cost of operational complexity. *Related:* Service Discovery, API Gateway, Event-Driven Architecture.

**Serverless** — A deployment model where the cloud provider manages servers, scaling, and you pay per execution. *Why:* zero infrastructure management for spiky/event-driven workloads. *Example:* AWS Lambda triggered by an S3 upload. *Related:* FaaS, Cold Start.

**Event-Driven Architecture** — Components communicate by producing and consuming events asynchronously, typically via a broker. *Why:* decouples producers from consumers, enables eventual consistency at scale. *Related:* Kafka, Pub/Sub, Eventual Consistency.

**Hexagonal Architecture (Ports & Adapters)** — An architecture isolating core business logic from external concerns (DB, HTTP, etc.) via defined "ports" and "adapters." *Why:* makes business logic testable and infrastructure swappable. *Related:* Clean Architecture, Dependency Injection.

**Clean / Onion Architecture** — Layered architectures placing business rules at the center, with dependencies pointing inward. *Why:* enforces separation of concerns and testability. *Related:* SOLID, Hexagonal Architecture.

**Layered Architecture** — Organizing code into horizontal layers (controller/service/repository). *Why:* familiar, simple separation of concerns for most CRUD-heavy applications. *Related:* MVC, Clean Architecture.

---

## F. Databases

**ACID** — Atomicity, Consistency, Isolation, Durability — guarantees provided by traditional relational transactions. *Why:* ensures correctness under concurrent access and failures. *Related:* Transaction, BASE.

**BASE** — Basically Available, Soft state, Eventual consistency — the consistency model common in many NoSQL systems. *Why:* trades strict consistency for availability and partition tolerance at scale. *Related:* CAP Theorem, Eventual Consistency.

**CAP Theorem** — A distributed system can provide at most two of: Consistency, Availability, Partition tolerance, during a network partition. *Why:* frames the fundamental tradeoff in distributed data systems. *Related:* PACELC, Eventual Consistency.

**Normalization** — Organizing relational data to reduce redundancy (1NF, 2NF, 3NF, etc.). *Why:* avoids data inconsistency from duplicated values. *Related:* Denormalization, Foreign Key.

**Denormalization** — Intentionally duplicating data to optimize read performance. *Why:* avoids expensive joins at scale, common in NoSQL and read-heavy systems. *Related:* CQRS, Materialized View.

**Index** — A data structure (often a B-Tree) that speeds up lookups on a column at the cost of write overhead and storage. *Why:* turns O(n) scans into O(log n) lookups. *Related:* B-Tree, Query Planner.

**Transaction** — A group of operations executed as a single atomic unit. *Why:* all-or-nothing guarantees for related changes (e.g., debit + credit). *Related:* ACID, Isolation Level, Two-Phase Commit.

**Lock** — A mechanism preventing concurrent access to a resource. *Why:* prevents race conditions on shared data. *Related:* Deadlock, Optimistic/Pessimistic Locking.

**Deadlock** — A cycle of transactions each waiting for a lock the other holds, so neither proceeds. *Why:* understanding it is essential to designing lock ordering that avoids it. *Related:* Lock, Transaction.

**Replication** — Copying data across multiple database nodes. *Why:* high availability and read scalability. *Example:* a primary handles writes; replicas serve reads. *Related:* Primary/Replica, Replication Lag.

**Sharding** — Splitting a dataset across multiple database instances by a partition key. *Why:* horizontal scaling beyond a single machine's capacity. *Example:* users sharded by `user_id % 16`. *Related:* Partitioning, Hot Shard.

**Partitioning** — Dividing a single logical table into smaller physical pieces (can be on one machine, unlike sharding which is across machines). *Why:* improves query performance and manageability of huge tables. *Related:* Sharding.

---

## G. Caching

**Cache** — A temporary storage layer holding frequently accessed data for faster retrieval. *Why:* reduces latency and load on slower systems (DB, external APIs). *Related:* TTL, Cache Invalidation, Redis.

**Cache-Aside** — App checks cache first; on miss, reads from DB and populates the cache. *Why:* simple, widely used pattern; cache failures don't break the app. *Related:* Cache Stampede.

**Read-Through / Write-Through** — Cache sits in front of the DB and handles reads/writes on the app's behalf, keeping itself in sync. *Why:* simplifies application code; cache is always consistent with reads/writes going through it. *Related:* Write-Back.

**Write-Back (Write-Behind)** — Writes go to the cache first and are asynchronously flushed to the DB. *Why:* very low write latency, at the risk of data loss if the cache fails before flush. *Related:* Durability.

**Cache Invalidation** — Removing or updating stale cache entries. *Why:* "there are only two hard things in computer science: cache invalidation and naming things." Stale data causes correctness bugs. *Related:* TTL, Event-Driven Invalidation.

**Cache Stampede** — Many requests simultaneously miss the cache (e.g., on expiry) and hammer the DB at once. *Why:* a naive cache can cause a thundering herd that takes down the DB. *Related:* Locking, Jitter, Refresh-Ahead.

**Hot Key** — A single cache/DB key receiving disproportionate traffic. *Why:* can overwhelm a single shard/node even when overall load is fine. *Related:* Sharding, Load Balancing.

---

## H. Authentication, Authorization & Security

**Authentication (AuthN)** — Verifying *who* a user is. *Related:* Authorization, OAuth, MFA.

**Authorization (AuthZ)** — Verifying *what* an authenticated user is allowed to do. *Related:* RBAC, ABAC, Permissions.

**OAuth 2.0** — A delegation protocol allowing a user to grant a third-party app limited access to their resources without sharing credentials. *Why:* "Login with Google" without giving the app your Google password. *Related:* Access Token, Refresh Token, OpenID Connect.

**OpenID Connect (OIDC)** — An identity layer built on top of OAuth 2.0, adding standardized authentication (ID tokens). *Why:* OAuth alone is for authorization; OIDC adds "who is this user" in a standard way. *Related:* JWT, SSO.

**SSO (Single Sign-On)** — Logging in once grants access to multiple related applications. *Why:* better UX and centralized identity management. *Related:* OIDC, SAML.

**RBAC (Role-Based Access Control)** — Permissions assigned to roles, roles assigned to users. *Why:* simpler to manage than per-user permissions at scale. *Related:* ABAC, Permissions.

**ABAC (Attribute-Based Access Control)** — Access decisions based on attributes (user department, resource sensitivity, time of day, etc.). *Why:* more flexible/fine-grained than RBAC for complex policies. *Related:* RBAC, Policy Engine.

**SQL Injection** — Attacker-supplied input alters a SQL query's structure. *Why:* one of the oldest and still common vulnerabilities; prevented via parameterized queries. *Related:* OWASP Top 10, Prepared Statements.

**XSS (Cross-Site Scripting)** — Injecting malicious scripts into pages viewed by other users. *Why:* leads to session hijacking, data theft. *Related:* Sanitization, CSP.

**SSRF (Server-Side Request Forgery)** — Tricking a server into making requests to unintended internal/external destinations. *Why:* can expose internal services/metadata endpoints (e.g., cloud IAM credentials). *Related:* Input Validation, Network Segmentation.

**RCE (Remote Code Execution)** — An attacker executes arbitrary code on your server. *Why:* the most severe vulnerability class; often from deserialization or unsanitized eval-like operations. *Related:* Sandboxing, Input Validation.

**DoS / DDoS (Denial of Service / Distributed)** — Overwhelming a system with traffic so legitimate users can't be served. *Why:* availability is a security property too. *Related:* Rate Limiting, CDN, WAF.

**Encryption** — Transforming data so only authorized parties can read it (reversible with a key). *Why:* confidentiality at rest and in transit. *Related:* TLS, Hashing (note: not the same — hashing is one-way).

**Hashing** — A one-way transformation of data into a fixed-size value. *Why:* securely store passwords (with salt) and verify data integrity. *Related:* bcrypt, Salt, Checksum.

---

## I. Messaging, Queues & Distributed Systems

**Message Broker** — Middleware that routes messages between producers and consumers (e.g., RabbitMQ, Kafka). *Why:* decouples services and smooths load spikes. *Related:* Queue, Pub/Sub.

**Pub/Sub (Publish/Subscribe)** — A messaging pattern where publishers emit messages to topics and subscribers receive messages from topics they're interested in, without direct coupling. *Related:* Kafka, SNS, Event-Driven Architecture.

**Dead Letter Queue (DLQ)** — A queue where messages that repeatedly fail processing are routed. *Why:* prevents poison messages from blocking a queue forever, and enables later inspection. *Related:* Retry, Idempotency.

**Consensus** — The process by which distributed nodes agree on a single value/state despite failures. *Why:* needed for leader election, distributed locks, configuration agreement. *Related:* Raft, Paxos.

**Raft** — A consensus algorithm designed to be more understandable than Paxos, used by etcd, Consul, etc. *Related:* Leader Election, Consensus.

**Eventual Consistency** — A guarantee that, given no new updates, all replicas will *eventually* converge to the same value. *Why:* enables high availability in distributed/replicated systems. *Related:* CAP Theorem, BASE.

**Leader Election** — The process of designating one node as the coordinator among a group. *Why:* many distributed protocols need a single source of truth at a time. *Related:* Raft, Consensus.

**Distributed Lock** — A lock that works across multiple processes/machines (e.g., via Redis or Zookeeper). *Why:* prevents concurrent processes from stepping on each other (e.g., two cron instances running the same job). *Related:* Redlock, Mutex.

**Distributed Transaction** — A transaction spanning multiple services/databases. *Why:* hard — no single ACID guarantee across systems; addressed via 2PC or Sagas. *Related:* Saga Pattern, Two-Phase Commit.

**Saga Pattern** — A sequence of local transactions across services, with compensating transactions to undo prior steps on failure. *Why:* achieves eventual consistency across microservices without distributed locks. *Related:* Distributed Transaction, Compensation.

---

## J. Cloud, DevOps & Observability

**IaaS / PaaS / FaaS** — Infrastructure/Platform/Function as a Service — increasing levels of abstraction over infrastructure management. *Related:* Serverless, EC2, Lambda.

**IAM (Identity and Access Management)** — Cloud-provider system for managing who/what can access which resources. *Why:* principle of least privilege at infrastructure scale. *Related:* Role, Policy.

**Container** — A lightweight, isolated unit packaging an application with its dependencies, sharing the host OS kernel. *Why:* consistent environments from dev to prod. *Related:* Docker, Image, Namespace.

**Kubernetes (K8s)** — An orchestration system for deploying, scaling, and managing containerized applications. *Related:* Pod, Deployment, Service, Ingress.

**Pod** — The smallest deployable unit in Kubernetes, one or more containers sharing network/storage. *Related:* Deployment, ReplicaSet.

**CI/CD (Continuous Integration / Continuous Delivery)** — Automated pipelines that build, test, and deploy code on every change. *Why:* fast, reliable, repeatable releases. *Related:* Blue-Green Deployment, Canary Deployment.

**Blue-Green Deployment** — Running two identical environments; traffic switches from "blue" (old) to "green" (new) atomically. *Why:* near-zero-downtime deploys with instant rollback. *Related:* Canary, Rolling Deployment.

**Canary Deployment** — Rolling out a change to a small subset of traffic/users before full rollout. *Why:* limits blast radius of bad deploys. *Related:* Feature Flag, Blue-Green.

**Observability** — The ability to understand a system's internal state from its external outputs (logs, metrics, traces). *Related:* Logging, Metrics, Tracing.

**Structured Logging** — Logging in a consistent, machine-parseable format (usually JSON) rather than free text. *Why:* enables querying/aggregating logs at scale. *Related:* ELK, Correlation ID.

**Correlation ID** — A unique identifier attached to a request and propagated across all services it touches. *Why:* lets you trace one user's request through an entire distributed system. *Related:* Distributed Tracing.

**Metrics** — Numeric measurements over time (request rate, error rate, latency). *Related:* Prometheus, SLA/SLO/SLI.

**Distributed Tracing** — Tracking a single request's path and timing across multiple services. *Related:* OpenTelemetry, Jaeger, Span.

**SLA / SLO / SLI** — Service Level Agreement (a promise to customers), Objective (internal target), Indicator (the actual measured metric). *Why:* turns "the system should be reliable" into measurable, actionable numbers. *Related:* Error Budget, Observability.

---

## K. Design Principles & Patterns

**SOLID** — Five OOP design principles (Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion). *Why:* produces maintainable, extensible code. *Related:* Clean Architecture.

**DRY (Don't Repeat Yourself)** — Avoid duplicating logic/knowledge. *Why:* duplication leads to inconsistent fixes. *Related:* Abstraction.

**KISS (Keep It Simple, Stupid)** — Prefer the simplest solution that works. *Why:* complexity is the enemy of reliability and velocity. *Related:* YAGNI.

**YAGNI (You Aren't Gonna Need It)** — Don't build for hypothetical future requirements. *Why:* speculative generality adds cost and complexity now for uncertain future benefit. *Related:* KISS.

**Coupling / Cohesion** — Coupling: how interdependent modules are (lower is generally better). Cohesion: how related the responsibilities within a module are (higher is generally better). *Why:* the core tension that architecture decisions navigate. *Related:* Microservices, Modular Monolith.

**Dependency Injection** — Supplying a component's dependencies from outside rather than having it construct them itself. *Why:* enables testing (mock dependencies) and swapping implementations. *Related:* Hexagonal Architecture, IoC.

**Singleton / Factory / Builder / Observer / Strategy** — Classic design patterns covered in depth in Module 13 with backend-specific use cases (e.g., Singleton for a DB connection pool, Strategy for swappable payment providers, Observer for event listeners).

---

## L. Reliability & Resilience

**Circuit Breaker** — A wrapper that stops calling a failing dependency after a failure threshold, "opening" to fail fast (and periodically probing to recover). *Why:* prevents one failing dependency from cascading and exhausting your resources. *Related:* Bulkhead, Timeout, Fallback.

**Bulkhead** — Isolating resources (thread/connection pools) per dependency so one slow dependency can't consume all capacity. *Why:* contains failure to one subsystem (named after a ship's watertight compartments). *Related:* Circuit Breaker, Load Shedding.

**Retry with Backoff + Jitter** — Re-attempting a failed operation with exponentially increasing, randomized delays. *Why:* handles transient failures without synchronized retry storms. *Related:* Idempotency, Retry Storm.

**Retry Storm** — Many clients retrying a failing service in lockstep, amplifying the outage. *Why understanding matters:* the reason retries need jitter and capped attempts. *Related:* Backoff, Circuit Breaker.

**Backpressure** — A mechanism by which an overloaded consumer signals producers to slow down (or bounds in-flight work) to avoid collapse. *Why:* prevents unbounded queues/memory growth under load. *Example:* bounded worker concurrency in a queue consumer. *Related:* Load Shedding, Queue.

**Load Shedding** — Deliberately dropping or rejecting low-priority work when overloaded to protect core functionality. *Why:* graceful degradation beats total collapse. *Related:* Backpressure, Graceful Degradation.

**Graceful Degradation** — Continuing to serve reduced functionality during partial failure (e.g., serve a cached/stale feed if the ranking service is down). *Related:* Fallback, Load Shedding.

**Fallback** — A safe alternative response when a dependency fails (cached value, default, degraded mode). *Related:* Circuit Breaker, Graceful Degradation.

**Cache Stampede / Thundering Herd** — Many concurrent requests missing the cache simultaneously and overwhelming the backing store (often at TTL expiry). *Fix:* single-flight locks, early/probabilistic refresh, stale-while-revalidate. *Related:* Hot Key, Cache.

**Split Brain** — Two nodes both believing they're the leader during a partition, causing divergent writes. *Why:* a core failure mode consensus/quorum prevents. *Related:* Quorum, Leader Election, Fencing Token.

---

## M. Distributed Systems (additions)

**PACELC** — Extends CAP: if Partition, trade Availability vs Consistency; Else (normal ops), trade Latency vs Consistency. *Why:* captures the latency/consistency trade paid on every request, not just during partitions. *Related:* CAP, Eventual Consistency.

**Two-Phase Commit (2PC)** — A blocking distributed-commit protocol (prepare → commit) coordinating a transaction across participants. *Why:* gives atomicity across systems but sacrifices availability during any participant's failure. *Related:* Saga, Distributed Transaction.

**Transactional Outbox** — Writing a domain change and an event row in one local transaction; a relay then publishes the event. *Why:* eliminates the dual-write divergence bug. *Related:* Inbox, CDC, Saga.

**Inbox / Idempotent Consumer** — A dedup table recording processed message IDs so at-least-once delivery is processed exactly once in effect. *Related:* Outbox, Idempotency, Dead Letter Queue.

**Consistent Hashing** — Mapping keys and nodes onto a hash ring so adding/removing a node remaps only ~1/N of keys. *Why:* makes resharding/cache-scaling cheap. *Example:* Dynamo/Cassandra partitioning, distributed caches. *Related:* Sharding, Virtual Nodes, Hot Key.

**Quorum** — The minimum number of nodes (usually a majority) that must agree to commit/read for consistency. *Why:* tolerates `(N-1)/2` failures while preserving consistency. *Related:* Raft, Replication, Consensus.

**Fencing Token** — A monotonically increasing token issued with a lock; resources reject writes carrying a stale (lower) token. *Why:* fixes the "paused lock-holder" correctness gap in TTL-based distributed locks. *Related:* Distributed Lock, Split Brain.

**CQRS (Command Query Responsibility Segregation)** — Separating the write model from denormalized read models. *Why:* independent scaling/evolution of reads vs writes. *Caution:* over-applied; adds eventual-consistency complexity. *Related:* Event Sourcing, Materialized View.

**Event Sourcing** — Persisting state as an append-only log of events; current state is a fold over them. *Why:* full audit trail, replay, time-travel. *Caution:* schema-evolution and operational cost. *Related:* CQRS, Kafka.

**CRDT (Conflict-free Replicated Data Type)** — A data type whose concurrent replicas merge deterministically without coordination. *Why:* multi-region/offline writes that converge (collaborative editing, counters). *Related:* Eventual Consistency, Vector Clock.

**Vector Clock** — A per-node counter vector used to detect causal ordering and concurrent (conflicting) updates. *Related:* Lamport Clock, CRDT, Eventual Consistency.

**Lamport Clock** — A logical counter establishing a happens-before ordering of events without synchronized wall clocks. *Related:* Vector Clock, Clock Drift.

**Linearizability** — The strongest single-object consistency: every read sees the most recent write, as if there were one copy. *Related:* Sequential/Causal/Eventual Consistency, Consensus.

---

## N. Database Internals (additions)

**WAL (Write-Ahead Log)** — An append-only log written before data pages are modified. *Why:* the basis of durability, crash recovery, and replication. *Related:* Checkpoint, Replication, LSM-Tree.

**MVCC (Multi-Version Concurrency Control)** — Keeping multiple row versions so readers don't block writers and vice versa. *Why:* high concurrency without read locks; the basis of Postgres snapshot isolation. *Related:* Isolation Level, Vacuum.

**VACUUM / Autovacuum** — Postgres process reclaiming space from dead row versions left by MVCC. *Why:* prevents table/index bloat and transaction-ID wraparound. *Related:* MVCC, WAL.

**LSM-Tree (Log-Structured Merge Tree)** — A write-optimized storage engine (in-memory memtable + sorted on-disk runs + compaction). *Why:* high write throughput; powers Cassandra, RocksDB, ScyllaDB. *Related:* B-Tree, Compaction, WAL.

**Materialized View** — A physically stored, refreshable query result. *Why:* serves expensive aggregations cheaply at read time. *Related:* Denormalization, CQRS, View.

**Bloom Filter** — A probabilistic set-membership structure (no false negatives, possible false positives). *Why:* skip disk reads for absent keys; used in LSM stores and cache-penetration defense. *Related:* LSM-Tree, Cache Penetration.

---

## O. Security (additions)

**OAuth2 Authorization Code + PKCE** — The recommended OAuth2 flow for public clients (SPA/mobile/CLI); a code verifier/challenge binds the token exchange to the initiating client. *Why:* defeats authorization-code interception. *Related:* OAuth 2.0, OIDC.

**Threat Modeling (STRIDE)** — Systematically enumerating Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege for a design. *Why:* the cheapest security control — find risks before coding. *Related:* Secure SDLC, OWASP.

**IDOR (Insecure Direct Object Reference)** — Accessing another user's object by changing an ID because the server only checked authentication, not per-object authorization. *Why:* the most common Broken Access Control bug. *Related:* RBAC/ABAC, Broken Access Control.

**mTLS (Mutual TLS)** — TLS where both client and server present certificates, authenticating each other. *Why:* service-to-service identity in a zero-trust mesh. *Related:* Zero Trust, TLS.

**Zero Trust** — A security model where no network location is trusted; every request is authenticated/authorized. *Why:* "inside the network" is not a trust signal. *Related:* mTLS, Least Privilege.

**Secrets Management / KMS** — Storing credentials in a dedicated manager (Vault/AWS Secrets Manager) with envelope encryption via a Key Management Service, plus rotation. *Why:* never commit secrets; limit blast radius. *Related:* Encryption, Rotation.

**SBOM (Software Bill of Materials)** — A machine-readable inventory of all components/dependencies in a build. *Why:* answer "are we affected by CVE-X?" in minutes. *Related:* SAST, DAST, Supply Chain Security.

**SAST / DAST** — Static (code) and Dynamic (running app) application security testing. *Why:* automated vulnerability detection as CI gates. *Related:* SBOM, Secure SDLC.

**Dependency Confusion** — An attack publishing a public package with an internal name and higher version to trick the resolver. *Why:* a major supply-chain vector. *Related:* SBOM, Private Registry.

**Credential Stuffing** — Automated login attempts using leaked username/password pairs. *Defense:* rate limiting, MFA, breached-password checks. *Related:* Rate Limiting, MFA.

**Token Bucket / Leaky Bucket** — Rate-limiting algorithms: token bucket allows bounded bursts and refills at a fixed rate; leaky bucket smooths output to a fixed rate. *Related:* Rate Limiting, Sliding Window.

**HATEOAS** — Hypermedia As The Engine Of Application State: REST responses embed links to valid next actions. *Why:* the (rarely fully-adopted) maturity peak of REST. *Related:* REST.

---

## P. Observability, Cloud & Platform Engineering

**OpenTelemetry (OTel)** — The vendor-neutral standard for generating/exporting logs, metrics, and traces. *Why:* instrument once, send anywhere — avoids observability vendor lock-in. *Related:* Distributed Tracing, Collector.

**Golden Signals / RED / USE** — Standard metric sets: Latency-Traffic-Errors-Saturation (Google); Rate-Errors-Duration (services); Utilization-Saturation-Errors (resources). *Related:* SLI, Metrics.

**Error Budget** — `100% − SLO`; the permitted amount of failure over a window, spent to balance reliability vs feature velocity. *Related:* SLO, SLI, Burn Rate.

**Span / Trace** — A trace is the causal path of one request across services; a span is one timed operation within it. *Related:* Distributed Tracing, Correlation ID.

**RTO / RPO** — Recovery Time Objective (how fast you must restore service) and Recovery Point Objective (how much data loss is tolerable). *Why:* quantifies disaster-recovery requirements. *Related:* Backup, Failover, Multi-Region.

**GitOps** — Managing infrastructure/deployments declaratively via Git as the source of truth, reconciled by an operator (ArgoCD/Flux). *Related:* IaC, CI/CD, Kubernetes.

**Infrastructure as Code (IaC)** — Provisioning infrastructure via versioned declarative code (Terraform, CloudFormation, Pulumi). *Why:* reproducible, reviewable, auditable infra. *Related:* GitOps, Terraform.

**Service Mesh** — An infrastructure layer (Istio/Linkerd) handling service-to-service traffic: mTLS, retries, observability, traffic shaping via sidecars. *Note:* adoption is declining (2026) as teams prefer lighter library/gateway approaches. *Related:* mTLS, Sidecar.

**Internal Developer Platform (IDP) / Platform Engineering** — A self-service layer abstracting infra so product teams ship without deep ops knowledge. *Why:* developer experience + standardization at scale. *Related:* GitOps, DevEx.

**FinOps / Cost Optimization** — The practice of managing and attributing cloud spend (right-sizing, autoscaling, spot/savings plans, retention tiers). *Why:* cost is a first-class architectural constraint in 2026. *Related:* Autoscaling, Multi-Region.

**Multi-Region / Disaster Recovery** — Running across geographic regions for latency and survival of a region failure (active-passive or active-active). *Related:* RTO/RPO, Consistency Models, CDN.

**Feature Flag** — A runtime toggle decoupling deploy from release, enabling canaries, kill switches, and gradual rollout. *Related:* Canary Deployment, Blue-Green.

---

*This dictionary grows alongside the modules — terms introduced in later modules (e.g., specific Kubernetes objects, advanced Postgres features) are defined in-place in those modules and can be added here on a second pass.*
