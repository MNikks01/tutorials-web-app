# Module 32: Amazon Neptune

## Introduction

Amazon Neptune is a fully managed graph database service on AWS. It supports two graph models: Property Graph (with Gremlin/openCypher) and RDF (with SPARQL). It's the graph database choice for teams already on AWS who want managed infrastructure.

## Why It Exists

Running Neo4j in production requires managing servers, backups, replication, and scaling. Neptune handles all of this as a managed service with automatic replication across 3 AZs, point-in-time recovery, and encryption at rest.

## Architecture

```mermaid
graph TD
    App[Application] --> Endpoint[Neptune Endpoint]
    Endpoint --> Writer[Writer Instance]
    Endpoint --> Reader1[Reader Instance 1]
    Endpoint --> Reader2[Reader Instance 2]
    
    Writer --> Storage[Distributed Storage - 6 copies across 3 AZs]
    Reader1 --> Storage
    Reader2 --> Storage
```

**Key features:**
- Storage decoupled from compute (like Aurora)
- Up to 15 read replicas
- Automatic failover in < 30 seconds
- Point-in-time recovery
- Encryption at rest and in transit

## Core Concepts

### Property Graph with openCypher

```cypher
// Neptune supports openCypher (similar to Neo4j's Cypher)
CREATE (n:Person {name: 'Nikhil', role: 'engineer'})
CREATE (a:Person {name: 'Alice', role: 'designer'})
CREATE (n)-[:FRIENDS_WITH]->(a)

MATCH (p:Person)-[:FRIENDS_WITH]->(friend)
RETURN p.name, friend.name
```

### Property Graph with Gremlin

```groovy
// Gremlin (Apache TinkerPop) — more programmatic, less declarative than Cypher
g.addV('Person').property('name', 'Nikhil').property('role', 'engineer').as('n')
 .addV('Person').property('name', 'Alice').property('role', 'designer').as('a')
 .addE('FRIENDS_WITH').from('n').to('a')

// Query
g.V().has('Person', 'name', 'Nikhil')
 .out('FRIENDS_WITH')
 .values('name')
// Returns: ['Alice']

// Friends of friends
g.V().has('Person', 'name', 'Nikhil')
 .out('FRIENDS_WITH')
 .out('FRIENDS_WITH')
 .dedup()
 .values('name')
```

### Using with Node.js

```javascript
const gremlin = require('gremlin');
const DriverRemoteConnection = gremlin.driver.DriverRemoteConnection;
const Graph = gremlin.structure.Graph;

const endpoint = 'wss://your-neptune-endpoint:8182/gremlin';
const dc = new DriverRemoteConnection(endpoint);
const graph = new Graph();
const g = graph.traversal().withRemote(dc);

// Create nodes and relationships
await g.addV('User').property('name', 'Nikhil').property('userId', 'user_1').next();
await g.addV('User').property('name', 'Alice').property('userId', 'user_2').next();

await g.V().has('User', 'userId', 'user_1').as('a')
  .V().has('User', 'userId', 'user_2').as('b')
  .addE('FOLLOWS').from_('a').to('b').next();

// Find followers
const followers = await g.V().has('User', 'userId', 'user_2')
  .in_('FOLLOWS')
  .values('name')
  .toList();
```

### Neptune ML

Neptune ML integrates with SageMaker for graph-based machine learning:
- **Node classification**: Predict labels for nodes (e.g., fraudulent accounts)
- **Link prediction**: Predict missing relationships (e.g., friend suggestions)
- **Node regression**: Predict numerical properties

## Neptune vs Neo4j

| Feature | Amazon Neptune | Neo4j |
|---------|---------------|-------|
| **Managed** | Fully managed (AWS) | Self-managed or Aura (managed) |
| **Query language** | Gremlin, openCypher, SPARQL | Cypher |
| **Scaling** | Up to 15 read replicas | Fabric (sharding), Aura clusters |
| **Storage** | Distributed, 6 copies | Local disk or clustered |
| **ML** | Neptune ML (SageMaker) | Graph Data Science library |
| **Cost** | Pay per instance + I/O | License or Aura subscription |
| **Best for** | AWS-native teams | Best graph query experience |

## Common Mistakes

1. **Using Neptune for non-graph workloads** — expensive for simple CRUD
2. **Not creating indexes** — Neptune needs indexes on properties used in lookups
3. **Gremlin without limit** — unbounded traversals can scan the entire graph
4. **Not using read replicas** — all traffic to the writer limits throughput

## Summary

Amazon Neptune is the right choice when you need a managed graph database on AWS. It supports both Gremlin and openCypher, integrates with the AWS ecosystem, and handles operational concerns automatically. Use it for the same graph problems as Neo4j — social networks, recommendations, fraud detection — but with managed infrastructure.
