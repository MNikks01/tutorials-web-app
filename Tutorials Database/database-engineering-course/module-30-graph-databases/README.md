# Module 30: Graph Databases

## Introduction

Graph databases store data as nodes (entities) and edges (relationships). They excel at queries that traverse relationships — "find friends of friends," "shortest path between two entities," "all products purchased by people who also purchased X." These queries are either impossible or extremely slow in relational databases.

## Why It Exists

In a relational database, querying "friends of friends of friends" requires 3 JOIN operations. Each JOIN multiplies the rows scanned. At depth 4-5, the query becomes impractical. Graph databases traverse relationships in O(1) per hop using direct pointers, making deep traversals efficient.

## Internal Architecture

```mermaid
graph TD
    subgraph "Graph Storage"
        N1["Node: Nikhil {role: engineer}"]
        N2["Node: Alice {role: designer}"]
        N3["Node: Bob {role: engineer}"]
        N4["Node: Project X"]
        
        N1 -->|FRIENDS_WITH| N2
        N1 -->|FRIENDS_WITH| N3
        N2 -->|WORKS_ON| N4
        N3 -->|WORKS_ON| N4
        N1 -->|WORKS_ON| N4
    end
```

### Index-Free Adjacency

The key innovation: each node directly stores pointers to its connected nodes. Traversing from Node A to its neighbors is O(1) — just follow the pointer. In a relational database, finding neighbors requires a B-tree index lookup on the join table.

```
Relational (users + friendships tables):
  Find friends of user 1:
    → Index scan on friendships WHERE user_id = 1  → O(log n)
    → For each friend, index scan on users          → O(k × log n)

Graph (nodes with direct pointers):
  Find friends of user 1:
    → Follow friend pointers from node 1            → O(k) [k = number of friends]
```

## Core Concepts

### Property Graph Model

```
(:Person {name: "Nikhil", age: 28})
    -[:FRIENDS_WITH {since: 2020}]->
(:Person {name: "Alice", age: 30})
    -[:WORKS_AT {role: "designer"}]->
(:Company {name: "TechCorp", founded: 2015})
```

- **Nodes**: Entities with properties (key-value pairs)
- **Edges**: Relationships between nodes, also with properties
- **Labels**: Type tags on nodes (Person, Company, Product)
- **Relationship types**: Named connections (FRIENDS_WITH, WORKS_AT, PURCHASED)

### Use Cases Where Graphs Excel

| Use Case | Why Graph | Relational Difficulty |
|----------|-----------|---------------------|
| Social networks | Friend-of-friend at any depth | Recursive JOINs, exponential cost |
| Recommendation engines | "People who bought X also bought Y" | Multiple JOINs, slow at scale |
| Fraud detection | Find circular transaction patterns | Complex self-JOINs |
| Knowledge graphs | Entity relationships with inference | Dozens of JOINs |
| Network topology | Path finding, impact analysis | Very complex recursive CTEs |
| Authorization | "Can user X access resource Y through any role?" | Multiple JOINs per hop |

### Graph Algorithms

| Algorithm | Purpose | Example |
|-----------|---------|---------|
| **Shortest Path** | Find minimum hops between nodes | Degrees of separation |
| **PageRank** | Rank nodes by importance | Most influential users |
| **Community Detection** | Find clusters of connected nodes | User segments |
| **Centrality** | Find most connected/important nodes | Key influencers |
| **Path Finding** | All paths between two nodes | Dependency analysis |

## When NOT to Use a Graph Database

- **Simple CRUD**: User profiles, orders, products — relational is better
- **Aggregation-heavy**: SUM, AVG, COUNT across millions of rows — SQL is better
- **Time-series**: Timestamped measurements — time-series DB is better
- **Full-text search**: Text search with relevance — Elasticsearch is better
- **Shallow relationships**: If queries never go beyond 1-2 JOINs, relational is fine

## Summary

Graph databases solve a specific class of problems — deep relationship traversal — that relational databases handle poorly. Understanding when to use them (social networks, recommendations, fraud detection) and when not to (simple CRUD, aggregation, flat data) is the key skill.
