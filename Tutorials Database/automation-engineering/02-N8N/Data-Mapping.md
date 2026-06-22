# n8n — Data Mapping

## How Data Flows Between Nodes

Every node in n8n receives an array of items and outputs an array of items. Each item has a `json` property (plain object) and optionally a `binary` property (for files). Understanding this structure is the foundation for all data manipulation.

```
┌────────────────────────────────────────────────────────────┐
│                    n8n Item Structure                        │
│                                                              │
│  [                                                           │
│    {                                                         │
│      json: {                        ← your data             │
│        id: 1,                                               │
│        name: "Alice",                                       │
│        email: "alice@example.com",                          │
│        address: {                                           │
│          city: "Austin",                                    │
│          zip: "78701"                                       │
│        },                                                   │
│        tags: ["vip", "buyer"]                              │
│      },                                                     │
│      binary: {                      ← optional file data    │
│        attachment: {                                        │
│          data: "base64...",                                 │
│          mimeType: "application/pdf",                       │
│          fileName: "invoice.pdf"                           │
│        }                                                    │
│      }                                                      │
│    },                                                       │
│    { json: { id: 2, name: "Bob", ... } }                   │
│  ]                                                           │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Dot Notation in Expressions

Dot notation accesses nested properties. Use it in any field that accepts `{{ }}` expressions.

```javascript
// Basic access
{{ $json.name }}              // "Alice"
{{ $json.address.city }}      // "Austin"
{{ $json.address.zip }}       // "78701"

// Array access
{{ $json.tags[0] }}           // "vip"
{{ $json.tags[1] }}           // "buyer"
{{ $json.tags.length }}       // 2

// Chained access
{{ $json.orders[0].total }}   // first order's total
```

**Bracket notation for special keys:**
```javascript
// Keys with spaces, hyphens, or reserved words need brackets
{{ $json["first name"] }}
{{ $json["content-type"] }}
{{ $json["2023-revenue"] }}
```

---

## 2. Mapping Fields with the Set Node

The Set node is the primary tool for reshaping data. It creates a new item with only the fields you define (or merges into existing fields).

**Scenario:** API returns verbose data; you want a clean structure for the next node.

```
Input item:
{
  "id": "usr_abc123",
  "attributes": {
    "email_address": "alice@example.com",
    "display_name": "Alice Smith",
    "account_status": "active",
    "created_timestamp": 1700000000000
  },
  "metadata": { ... 20 more fields ... }
}

Set Node Config:
  Keep All Fields: OFF
  userId     →  {{ $json.id }}
  email      →  {{ $json.attributes.email_address }}
  name       →  {{ $json.attributes.display_name }}
  isActive   →  {{ $json.attributes.account_status === "active" }}

Output item:
{
  "userId": "usr_abc123",
  "email": "alice@example.com",
  "name": "Alice Smith",
  "isActive": true
}
```

---

## 3. Data Transformation in Expressions

You can do real logic inside expression fields — not just reading values.

```javascript
// String operations
{{ $json.name.toLowerCase() }}
{{ $json.email.split("@")[0] }}      // username from email
{{ $json.firstName + " " + $json.lastName }}
{{ $json.description.slice(0, 100) + "..." }}

// Number operations
{{ Math.round($json.price * 1.1 * 100) / 100 }}   // +10% rounded
{{ ($json.revenue / $json.cost).toFixed(2) }}

// Conditionals
{{ $json.age >= 18 ? "adult" : "minor" }}
{{ $json.score > 80 ? "high" : $json.score > 50 ? "medium" : "low" }}

// Date formatting (n8n includes Luxon)
{{ DateTime.fromISO($json.createdAt).toFormat("dd MMM yyyy") }}
{{ DateTime.now().toISO() }}
{{ DateTime.fromMillis($json.timestamp).toRelative() }}  // "3 hours ago"

// Array operations
{{ $json.tags.join(", ") }}
{{ $json.items.length }}
{{ $json.prices.reduce((sum, p) => sum + p, 0) }}   // sum an array
```

---

## 4. Accessing Data from Other Nodes

Within one execution, you can reach back to any earlier node's output by name.

```javascript
// In an expression:
{{ $node["HTTP Request"].json.userId }}
{{ $node["Get Customer"].json.email }}

// In a Code node:
const customer = $items("Get Customer")[0].json;
const orders = $items("Get Orders");  // array of items

// Useful when merging data from two branches:
const userEmail = $node["Fetch User"].json.email;
const orderCount = $node["Count Orders"].json.count;
```

**Accessing trigger data specifically:**
```javascript
{{ $trigger.json.event }}            // webhook trigger payload
{{ $trigger.json.headers["x-api-key"] }}
```

---

## 5. Working with Arrays

### Splitting: One item with array → many items

Use the **Split Out** node when an API returns a list inside one item and you want to process each element independently.

```
Input (1 item):
{ "users": [{ "id": 1 }, { "id": 2 }, { "id": 3 }] }

Split Out Node:
  Field to Split Out: users
  Include: "No Other Fields" or "All Other Fields"

Output (3 items):
{ "id": 1 }
{ "id": 2 }
{ "id": 3 }
```

### Aggregating: Many items → one item

Use the **Aggregate** node or Code node to collect items back into an array.

```javascript
// Code node: collect all emails into one array
const emails = $input.all().map(item => item.json.email);
return [{ json: { emails, count: emails.length } }];
```

### Loop Over Items node

Processes each item through a sub-workflow:
```
Items → Loop Over Items → [process each] → merge results
```

---

## 6. Merging Data from Multiple Branches

The **Merge** node combines data from two branches. Four modes:

```
Branch A: { id: 1, name: "Alice" }    (from CRM)
Branch B: { id: 1, email: "alice@x.com" }  (from Email tool)

Merge Mode: Merge By Field
Match On: id

Output: { id: 1, name: "Alice", email: "alice@x.com" }
```

| Mode | Use Case |
|---|---|
| Append | Stack two arrays together |
| Merge By Field | Join on a shared key (like SQL JOIN) |
| Multiplex | Every A × every B combination |
| Choose Branch | Only pass data from one branch |

---

## 7. Binary Data (Files)

Binary data represents files — images, PDFs, CSVs, etc. It lives alongside `json` in the same item.

### Reading binary data:
```javascript
// In a Code node
const binaryData = $input.first().binary.attachment;
console.log(binaryData.mimeType);   // "application/pdf"
console.log(binaryData.fileName);   // "invoice.pdf"
console.log(binaryData.fileSize);   // 24560
```

### Working with binary in expressions:
```javascript
// Check if binary exists
{{ $binary.attachment ? "has file" : "no file" }}

// Access binary metadata
{{ $binary.attachment.fileName }}
{{ $binary.attachment.mimeType }}
```

### Converting binary to JSON:
Use the **Extract from File** node (for CSVs, JSON files) or the **Read Binary Files** / **Move Binary Data** nodes to shift data between the json and binary properties.

```
Read File → Extract from File (CSV) → items with json rows
```

### Moving data to binary:
```javascript
// Code node: create binary from string
const content = "id,name\n1,Alice\n2,Bob";
const binaryData = await this.helpers.prepareBinaryData(
  Buffer.from(content),
  "export.csv",
  "text/csv"
);

return [{ json: {}, binary: { export: binaryData } }];
```

---

## 8. The $vars Object

n8n Cloud and newer self-hosted versions support **workflow variables** set in Settings → Variables. These are accessible as:

```javascript
{{ $vars.MY_VARIABLE_NAME }}

// In Code nodes:
const value = $vars.MY_VARIABLE_NAME;
```

Variables are different from environment variables: they are set per-instance in the n8n UI, not in the host system.

---

## 9. Common Data Mapping Patterns

### Pattern 1: Flatten nested object
```javascript
// Code node: flatten { user: { address: { city: "X" } } }
const items = $input.all();
return items.map(item => ({
  json: {
    ...item.json,
    city: item.json.user?.address?.city,
    country: item.json.user?.address?.country,
  }
}));
```

### Pattern 2: Add computed field to all items
```javascript
const items = $input.all();
return items.map(item => ({
  json: {
    ...item.json,
    fullName: `${item.json.firstName} ${item.json.lastName}`,
    ageGroup: item.json.age >= 18 ? "adult" : "minor",
  }
}));
```

### Pattern 3: Filter items
```javascript
const items = $input.all();
const activeOnly = items.filter(item => item.json.status === "active");
return activeOnly;
```

### Pattern 4: Rename keys
```javascript
const items = $input.all();
return items.map(({ json: { email_address, display_name, ...rest } }) => ({
  json: {
    email: email_address,
    name: display_name,
    ...rest
  }
}));
```

---

## Common Mistakes

**Mistake 1: Confusing `$json` and `$node[].json`**
- `$json` = current item's json (shorthand)
- `$node["Name"].json` = first item of that node's output

**Mistake 2: Forgetting arrays are zero-indexed**
```javascript
{{ $json.items[1] }}  // second item, not first!
{{ $json.items[0] }}  // first item
```

**Mistake 3: Overwriting items instead of spreading**
```javascript
// WRONG: loses original fields
return [{ json: { newField: "value" } }];

// CORRECT: keeps original fields and adds new one
return $input.all().map(item => ({
  json: { ...item.json, newField: "value" }
}));
```

**Mistake 4: Accessing binary data that doesn't exist**
```javascript
// This throws if no binary data
const data = $input.first().binary.file;  // undefined.fileName will crash

// Safe access
const binary = $input.first().binary;
if (binary && binary.file) {
  // safe to use
}
```

---

## Best Practices

1. **Keep the Set node output flat** — nested objects are harder to debug in the execution viewer.
2. **Use Split Out before complex processing** — processing individual items is simpler than iterating inside a Code node.
3. **Name your Set node fields with intent** — `customerId` not `id`, when there are multiple IDs in flight.
4. **Use optional chaining in Code nodes** — `item.json.user?.address?.city ?? ""` prevents null reference errors.
5. **Validate data shape early** — add an IF node after your trigger to check required fields exist before processing.

---

## Further Reading

- [n8n Docs: Data structure](https://docs.n8n.io/data/data-structure/)
- [n8n Docs: Expressions](https://docs.n8n.io/code/expressions/)
- [n8n Docs: Split Out node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.splitout/)
- [n8n Docs: Merge node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.merge/)
- [Luxon date library docs](https://moment.github.io/luxon/#/)
