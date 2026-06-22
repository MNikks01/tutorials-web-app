# Module 31: Neo4j Deep Dive

## Introduction

Neo4j is the most popular graph database. It uses the property graph model and Cypher query language. This module covers Cypher, data modeling, performance, and building real applications.

## Internal Architecture

```mermaid
graph TD
    subgraph "Neo4j Architecture"
        Cypher[Cypher Query Language]
        Cypher --> Planner[Query Planner]
        Planner --> Runtime[Execution Runtime]
        
        Runtime --> NodeStore[Node Store]
        Runtime --> RelStore[Relationship Store]
        Runtime --> PropStore[Property Store]
        Runtime --> IndexStore[Index Store - B-tree/Full-text]
    end
```

Neo4j stores nodes, relationships, and properties in separate fixed-size record stores, linked by direct pointers. This is index-free adjacency — traversing a relationship is a pointer dereference, not an index lookup.

## Core Concepts

### Cypher Query Language

```cypher
// CREATE nodes
CREATE (n:Person {name: 'Nikhil', age: 28, role: 'engineer'})
CREATE (a:Person {name: 'Alice', age: 30, role: 'designer'})
CREATE (b:Person {name: 'Bob', age: 25, role: 'engineer'})
CREATE (c:Company {name: 'TechCorp', founded: 2015})

// CREATE relationships
MATCH (n:Person {name: 'Nikhil'}), (a:Person {name: 'Alice'})
CREATE (n)-[:FRIENDS_WITH {since: 2020}]->(a)

MATCH (n:Person {name: 'Nikhil'}), (c:Company {name: 'TechCorp'})
CREATE (n)-[:WORKS_AT {role: 'senior engineer', since: 2022}]->(c)

// QUERY: Find all of Nikhil's friends
MATCH (n:Person {name: 'Nikhil'})-[:FRIENDS_WITH]->(friend)
RETURN friend.name, friend.role

// Friends of friends (2 hops)
MATCH (n:Person {name: 'Nikhil'})-[:FRIENDS_WITH*2]->(fof)
WHERE fof <> n
RETURN DISTINCT fof.name

// Variable-length path (1 to 5 hops)
MATCH path = (n:Person {name: 'Nikhil'})-[:FRIENDS_WITH*1..5]->(target)
RETURN target.name, length(path) AS distance

// Shortest path
MATCH path = shortestPath(
  (a:Person {name: 'Nikhil'})-[:FRIENDS_WITH*]-(b:Person {name: 'Eve'})
)
RETURN path, length(path)

// Aggregation
MATCH (p:Person)-[:WORKS_AT]->(c:Company)
RETURN c.name, COUNT(p) AS employee_count
ORDER BY employee_count DESC

// Recommendation: "People who work at the same company as Nikhil's friends"
MATCH (n:Person {name: 'Nikhil'})-[:FRIENDS_WITH]->(friend)-[:WORKS_AT]->(company)<-[:WORKS_AT]-(colleague)
WHERE NOT (n)-[:FRIENDS_WITH]->(colleague) AND colleague <> n
RETURN colleague.name, company.name, COUNT(*) AS mutual_connections
ORDER BY mutual_connections DESC
LIMIT 10
```

### Building Applications

#### Social Network

```cypher
// Follow system
CREATE (u1:User {id: 'user_1'})-[:FOLLOWS]->(u2:User {id: 'user_2'})

// Timeline: posts from people I follow
MATCH (me:User {id: 'user_1'})-[:FOLLOWS]->(following)-[:POSTED]->(post:Post)
RETURN post.content, following.name, post.createdAt
ORDER BY post.createdAt DESC
LIMIT 20

// Mutual followers
MATCH (u1:User {id: 'user_1'})-[:FOLLOWS]->(mutual)<-[:FOLLOWS]-(u2:User {id: 'user_2'})
RETURN mutual.name
```

#### Fraud Detection

```cypher
// Find circular money transfers (potential money laundering)
MATCH path = (start:Account)-[:TRANSFERRED_TO*3..6]->(start)
WHERE ALL(r IN relationships(path) WHERE r.amount > 10000)
RETURN path, [r IN relationships(path) | r.amount] AS amounts

// Find accounts with unusual connection patterns
MATCH (a:Account)-[t:TRANSFERRED_TO]->(b:Account)
WITH a, COUNT(DISTINCT b) AS unique_recipients, SUM(t.amount) AS total_sent
WHERE unique_recipients > 50 AND total_sent > 1000000
RETURN a.id, unique_recipients, total_sent
```

#### Recommendation Engine

```cypher
// Collaborative filtering: "Users who bought X also bought Y"
MATCH (u:User)-[:PURCHASED]->(p:Product {name: 'Laptop'})
MATCH (u)-[:PURCHASED]->(other:Product)
WHERE other <> p
RETURN other.name, COUNT(*) AS co_purchases
ORDER BY co_purchases DESC
LIMIT 10
```

### Neo4j with Node.js

```javascript
const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', 'password')
);

async function findFriendsOfFriends(userId) {
  const session = driver.session();
  try {
    const result = await session.run(
      `MATCH (u:User {id: $userId})-[:FRIENDS_WITH*2]->(fof)
       WHERE NOT (u)-[:FRIENDS_WITH]->(fof) AND fof <> u
       RETURN DISTINCT fof.name AS name, fof.id AS id`,
      { userId }
    );
    return result.records.map(r => ({ name: r.get('name'), id: r.get('id') }));
  } finally {
    await session.close();
  }
}
```

## Performance Considerations

| Operation | Complexity | Notes |
|-----------|-----------|-------|
| Find node by index | O(log n) | Use indexes on lookup properties |
| Traverse one relationship | O(1) | Index-free adjacency |
| Traverse k relationships | O(k) | Linear in edges traversed |
| Variable-length path (*1..5) | O(branching^depth) | Can explode — set depth limits |

### Indexes

```cypher
-- Create index for faster lookups
CREATE INDEX FOR (p:Person) ON (p.name);
CREATE INDEX FOR (u:User) ON (u.email);

-- Composite index
CREATE INDEX FOR (p:Product) ON (p.category, p.name);

-- Full-text index
CREATE FULLTEXT INDEX productSearch FOR (p:Product) ON EACH [p.name, p.description];
```

## Common Mistakes

1. **Using graph DB for non-graph problems** — CRUD with no deep traversals → use PostgreSQL
2. **Unbounded variable-length paths** — `*` without depth limit can traverse the entire graph
3. **Not using indexes** — node lookups without index are full scans
4. **Modeling everything as relationships** — sometimes a property on the node is simpler

## Interview Questions

1. **Q: When would you choose a graph database over a relational database?**
   A: When queries involve deep relationship traversal (3+ hops), when the relationships between entities are as important as the entities themselves, and when the query pattern is "find paths" or "find connected clusters." Examples: social networks (friend-of-friend), recommendation engines (collaborative filtering), fraud detection (circular patterns), and authorization systems (role chains).

2. **Q: What is index-free adjacency?**
   A: Each node physically stores pointers to its adjacent nodes and relationships. Traversing from one node to its neighbor is a pointer dereference (O(1)), not an index lookup (O(log n)). This makes graph databases orders of magnitude faster for deep traversals compared to relational databases, which must perform index lookups on join tables at each hop.

## Summary

Neo4j excels at relationship-heavy queries. Cypher is expressive for graph patterns. The key is recognizing when your problem is genuinely a graph problem — social networks, recommendations, fraud detection, knowledge graphs — versus when it's a relational problem that happens to have some relationships.
