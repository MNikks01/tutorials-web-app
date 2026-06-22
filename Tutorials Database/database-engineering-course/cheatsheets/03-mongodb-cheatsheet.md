# MongoDB Cheatsheet

## CRUD Operations
```javascript
// Insert
db.users.insertOne({ name: "Alice", email: "alice@example.com", age: 30 });
db.users.insertMany([{ name: "Bob" }, { name: "Carol" }]);

// Find
db.users.find({ age: { $gte: 25 } }).sort({ name: 1 }).limit(10);
db.users.findOne({ email: "alice@example.com" });
db.users.find({ tags: { $in: ["javascript", "node"] } });
db.users.find({ "address.city": "NYC" });  // nested field
db.users.find({}, { name: 1, email: 1, _id: 0 });  // projection

// Update
db.users.updateOne({ _id: id }, { $set: { name: "Alice Smith" } });
db.users.updateMany({ status: "inactive" }, { $set: { archived: true } });
db.users.updateOne({ _id: id }, { $push: { tags: "mongodb" } });
db.users.updateOne({ _id: id }, { $inc: { loginCount: 1 } });

// Delete
db.users.deleteOne({ _id: id });
db.users.deleteMany({ status: "deleted" });
```

## Aggregation Pipeline
```javascript
db.orders.aggregate([
  { $match: { status: "completed", createdAt: { $gte: ISODate("2024-01-01") } } },
  { $group: { _id: "$userId", totalSpent: { $sum: "$total" }, count: { $sum: 1 } } },
  { $sort: { totalSpent: -1 } },
  { $limit: 10 },
  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
  { $unwind: "$user" },
  { $project: { name: "$user.name", totalSpent: 1, count: 1 } }
]);
```

## Indexes
```javascript
db.users.createIndex({ email: 1 }, { unique: true });
db.orders.createIndex({ userId: 1, createdAt: -1 });  // compound
db.products.createIndex({ name: "text", description: "text" });  // text search
db.events.createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 });  // TTL (30 days)
db.users.getIndexes();
```

## Diagnostics
```javascript
db.orders.find({ userId: id }).explain("executionStats");
db.currentOp({ "secs_running": { $gt: 5 } });
db.setProfilingLevel(1, { slowms: 100 });
rs.status();           // replica set status
sh.status();           // sharding status
```

## Node.js Connection
```javascript
const { MongoClient } = require('mongodb');
const client = new MongoClient('mongodb://localhost:27017', {
  maxPoolSize: 50,
  serverSelectionTimeoutMS: 5000
});
const db = client.db('myapp');
```
