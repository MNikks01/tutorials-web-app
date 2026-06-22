# n8n — Code Node

## Overview

The Code node lets you write JavaScript or Python directly inside an n8n workflow. It's the escape hatch when no existing node does exactly what you need: custom data transformation, business logic, API calls with complex auth, string manipulation, or anything else.

```
┌────────────────────────────────────────────────────────────┐
│                       Code Node                             │
│                                                              │
│  Language:  JavaScript  |  Python                           │
│  Mode:      Run Once for All Items  |  Run Once per Item    │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  // Access input                                      │  │
│  │  const items = $input.all();                         │  │
│  │                                                       │  │
│  │  // Transform                                        │  │
│  │  const result = items.map(item => ({                 │  │
│  │    json: { ...item.json, processed: true }           │  │
│  │  }));                                                │  │
│  │                                                       │  │
│  │  // Return                                           │  │
│  │  return result;                                      │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Run Modes

### Run Once for All Items (Default)

You receive the entire input array at once and return a new array. Best for operations that need to see all items together (aggregation, filtering, sorting, deduplication).

```javascript
// $input.all() returns all items
const items = $input.all();

// Process together
const emails = items.map(item => item.json.email);
const unique = [...new Set(emails)];

return [{ json: { emails: unique, count: unique.length } }];
```

### Run Once per Item

The code runs once for each item. You receive the item as `$input.item` and return one or more items.

```javascript
// In "Run Once per Item" mode
const item = $input.item.json;

// Simple transform — return one item
return {
  json: {
    email: item.email.toLowerCase(),
    name: item.name.trim(),
    fullName: `${item.firstName} ${item.lastName}`
  }
};
```

---

## 2. Accessing Input Data

```javascript
// All items as array
const items = $input.all();

// First item only
const first = $input.first().json;

// Iterate
for (const item of $input.all()) {
  const email = item.json.email;
  const binary = item.binary; // files
}

// Access other nodes' output
const userData = $items("Get User Node");      // array of items
const user = $items("Get User Node")[0].json;  // first item's data

// Access current item in "Run Once per Item" mode
const current = $input.item.json;
```

---

## 3. Returning Data

The return value must match one of these shapes:

```javascript
// Return array of items (most common)
return [
  { json: { id: 1, name: "Alice" } },
  { json: { id: 2, name: "Bob" } }
];

// Return items with binary data
return [
  {
    json: { fileName: "report.csv" },
    binary: {
      data: await this.helpers.prepareBinaryData(
        Buffer.from("id,name\n1,Alice"),
        "report.csv",
        "text/csv"
      )
    }
  }
];

// Pass through input items unchanged
return $input.all();

// Return modified input
return $input.all().map(item => ({
  json: { ...item.json, processed: true },
  binary: item.binary  // preserve binary if needed
}));

// Return single item (shorthand for Run Once per Item mode)
return { json: { result: "done" } };
```

---

## 4. Available Variables and Functions

### Built-in Variables

```javascript
$input          // current input
$json           // current item's json (shorthand for $input.item.json)
$binary         // current item's binary data
$env            // environment variables: $env.MY_VAR
$vars           // workflow variables (n8n Cloud / Enterprise)
$workflow       // workflow metadata: $workflow.id, $workflow.name
$execution      // execution metadata: $execution.id, $execution.mode
$node           // current node info
$prevNode       // previous node info

// Date/time (Luxon is included)
DateTime        // Luxon DateTime class
$now            // current datetime as Luxon DateTime
```

### Helper Functions

```javascript
// Make HTTP requests (uses n8n's credential system indirectly)
const response = await $http.get('https://api.example.com/data');
const postResponse = await $http.post('https://api.example.com/items', {
  body: { name: 'test' },
  headers: { Authorization: 'Bearer token' }
});

// Get workflow static data (persists between executions)
const staticData = $getWorkflowStaticData('global');
staticData.counter = (staticData.counter || 0) + 1;

// Access items from specific nodes
const fromNode = $items("Node Name");
```

---

## 5. Built-in Libraries (JavaScript)

n8n's Code node runs in a sandboxed Node.js environment. The following modules are available without import:

```javascript
// Available globally
DateTime    // Luxon date library
_           // lodash (underscore)
$jmespath   // JMESPath for JSON querying

// Node.js built-ins (require import)
const crypto = require('crypto');
const path = require('path');
const url = require('url');
const querystring = require('querystring');
const Buffer = require('buffer').Buffer;
```

**Using lodash:**
```javascript
// _ is available globally
const grouped = _.groupBy($input.all(), item => item.json.category);
const sorted = _.sortBy($input.all(), item => item.json.createdAt);
const uniq = _.uniqBy($input.all(), item => item.json.email);
```

**Using JMESPath:**
```javascript
// Query complex JSON structures
const data = $input.first().json;
const emails = $jmespath(data, 'contacts[*].email');
const activeIds = $jmespath(data, "users[?status=='active'].id");
```

---

## 6. Async/Await

The Code node fully supports async/await:

```javascript
// Async HTTP request
const response = await $http.get('https://api.example.com/users');
const users = response.data;

// Multiple parallel requests
const [usersRes, ordersRes] = await Promise.all([
  $http.get('https://api.example.com/users'),
  $http.get('https://api.example.com/orders')
]);

// Sequential with delay
async function processWithDelay(items, delayMs) {
  const results = [];
  for (const item of items) {
    const result = await processItem(item);
    results.push(result);
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  return results;
}

return await processWithDelay($input.all(), 200);
```

---

## 7. Error Handling in Code Nodes

```javascript
// Try/catch for individual items
const results = [];

for (const item of $input.all()) {
  try {
    const processed = processItem(item.json);
    results.push({ json: { ...processed, success: true } });
  } catch (error) {
    results.push({
      json: {
        ...item.json,
        success: false,
        error: error.message
      }
    });
  }
}

return results;

// Throw to stop execution and trigger error handling
if (!item.json.email) {
  throw new Error(`Item ${item.json.id} is missing required field: email`);
}
```

---

## 8. Python Mode

Switch the Code node to Python mode for Python code:

```python
# Access input items
items = _input.all()

# Transform
results = []
for item in items:
    data = item['json']
    results.append({
        'json': {
            'email': data['email'].lower(),
            'name': data['name'].strip(),
        }
    })

return results
```

**Python limitations:**
- No external pip packages (only Python stdlib)
- No async/await
- Available variables: `_input`, `_json`, `_binary`, `_env`

---

## 9. Common Code Patterns

### Deduplication

```javascript
const items = $input.all();
const seen = new Set();
const unique = items.filter(item => {
  const key = item.json.email;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});
return unique;
```

### Grouping Items

```javascript
const items = $input.all();
const groups = {};

for (const item of items) {
  const key = item.json.category;
  if (!groups[key]) groups[key] = [];
  groups[key].push(item.json);
}

return Object.entries(groups).map(([category, items]) => ({
  json: { category, items, count: items.length }
}));
```

### Flattening Nested Data

```javascript
const items = $input.all();
return items.flatMap(item =>
  item.json.lineItems.map(lineItem => ({
    json: {
      orderId: item.json.id,
      customerEmail: item.json.customer.email,
      productId: lineItem.id,
      productName: lineItem.name,
      quantity: lineItem.quantity,
      price: lineItem.price
    }
  }))
);
```

### Generating a CSV String

```javascript
const items = $input.all();

const headers = ['id', 'name', 'email', 'amount'];
const rows = items.map(item => {
  const d = item.json;
  return [d.id, d.name, d.email, d.amount].join(',');
});

const csv = [headers.join(','), ...rows].join('\n');

const binaryData = await this.helpers.prepareBinaryData(
  Buffer.from(csv),
  'export.csv',
  'text/csv'
);

return [{ json: { rowCount: rows.length }, binary: { export: binaryData } }];
```

### Hashing / Crypto

```javascript
const crypto = require('crypto');

const items = $input.all();
return items.map(item => ({
  json: {
    ...item.json,
    emailHash: crypto
      .createHash('sha256')
      .update(item.json.email.toLowerCase())
      .digest('hex'),
    idHmac: crypto
      .createHmac('sha256', $env.HMAC_SECRET)
      .update(String(item.json.id))
      .digest('hex')
  }
}));
```

### Date Manipulation with Luxon

```javascript
const items = $input.all();
return items.map(item => {
  const createdAt = DateTime.fromISO(item.json.createdAt);
  const now = DateTime.now();

  return {
    json: {
      ...item.json,
      ageInDays: Math.floor(now.diff(createdAt, 'days').days),
      formattedDate: createdAt.toFormat('dd MMM yyyy'),
      isExpired: createdAt.plus({ days: 30 }) < now,
      expiresAt: createdAt.plus({ days: 30 }).toISO()
    }
  };
});
```

---

## 10. Performance Tips

```javascript
// Use Map for O(1) lookup instead of Array.find() O(n)
const userMap = new Map(
  $items("Get Users").map(item => [item.json.id, item.json])
);

// Instead of: orders.find(o => o.userId === userId) -- O(n)
// Use: userMap.get(userId) -- O(1)

// Process in batches to avoid memory issues
const BATCH_SIZE = 100;
const items = $input.all();
const results = [];

for (let i = 0; i < items.length; i += BATCH_SIZE) {
  const batch = items.slice(i, i + BATCH_SIZE);
  const processed = await processBatch(batch);
  results.push(...processed);
}

return results;
```

---

## Common Mistakes

**Mistake 1: Forgetting to return**
```javascript
// WRONG: workflow stops silently
const items = $input.all();
items.forEach(item => { /* process */ });
// forgot return!

// CORRECT
return items.map(item => ({ json: processItem(item.json) }));
```

**Mistake 2: Mutating the input directly**
```javascript
// BAD: mutates input in place
const items = $input.all();
items[0].json.name = "Modified"; // don't do this

// GOOD: create new objects
return items.map(item => ({
  json: { ...item.json, name: "Modified" }
}));
```

**Mistake 3: Importing npm packages that aren't available**
```javascript
// This will fail — axios is not available in n8n's sandbox
const axios = require('axios');

// Use $http instead (built-in)
const response = await $http.get(url);
```

**Mistake 4: Not handling async errors**
```javascript
// WRONG: unhandled promise rejection crashes silently
const result = fetchData().then(processData);

// CORRECT
try {
  const data = await fetchData();
  const result = processData(data);
} catch (error) {
  throw new Error(`Failed: ${error.message}`);
}
```

---

## Best Practices

1. **Keep Code nodes focused** — one transformation per node, not a 300-line monolith.
2. **Use descriptive variable names** — `customerEmails`, not `arr2`.
3. **Log key values** with `console.log` during development, remove before production.
4. **Use Run Once per Item** when each item is independent — simpler code.
5. **Use Run Once for All Items** when items relate to each other (grouping, deduplication).

---

## Further Reading

- [n8n Docs: Code node](https://docs.n8n.io/code/code-node/)
- [n8n Docs: Built-in methods](https://docs.n8n.io/code/builtin/overview/)
- [Luxon docs](https://moment.github.io/luxon/)
- [Lodash docs](https://lodash.com/docs/)
