# Data Transformation

## Concept Explanation

Data transformation is the process of converting data from one format, structure, or shape into another. It is the hidden backbone of every automation. When data moves from one system to another — from a CRM to an email tool, from a webhook to a database, from an API to a spreadsheet — it almost never arrives in the exact format the destination expects. Transformation bridges that gap.

In automation engineering, data transformation encompasses:

- **Format conversion**: JSON → CSV, XML → JSON, date string → ISO 8601
- **Field mapping**: `firstName` → `first_name`, `customerId` → `contact_id`
- **Type coercion**: string "123" → integer 123, "true" → boolean
- **Data extraction**: pulling a field from a nested object or array
- **Data enrichment**: adding computed fields, lookups, or defaults
- **Filtering**: selecting only records that meet criteria
- **Aggregation**: summarizing many records into one (sum, count, average)
- **Cleaning**: removing whitespace, normalizing case, stripping invalid characters
- **Restructuring**: flattening nested objects, grouping flat records into hierarchy

If automation is the plumbing, data transformation is the pipe fittings — making incompatible shapes connect.

---

## Internal Working

### How Automation Tools Handle Transformation

Every automation tool provides a transformation layer between steps. In n8n and Make, this is typically done via:

1. **Expression language**: `{{ $json.customer.email }}` extracts a nested field
2. **Code nodes**: run arbitrary JavaScript/Python for complex transformations
3. **Built-in functions**: string manipulation, date formatting, math operations
4. **Mapping UI**: drag fields from input schema to output fields

Under the hood, all of these are just JavaScript (or the language of the runtime) running transformations on parsed JSON objects.

### The JSON Data Model

Most modern APIs communicate in JSON. Understanding JSON deeply is essential:

```
JSON VALUE TYPES
────────────────
String:   "hello"
Number:   42, 3.14
Boolean:  true, false
Null:     null
Array:    [1, 2, 3], ["a", "b"]
Object:   { "key": "value" }

NESTED STRUCTURE EXAMPLE
{
  "order": {                          ← object
    "id": "ord_123",                  ← string
    "total": 99.99,                   ← number
    "isPaid": true,                   ← boolean
    "items": [                        ← array
      { "sku": "ABC", "qty": 2 },    ← object in array
      { "sku": "DEF", "qty": 1 }
    ],
    "customer": {                     ← nested object
      "name": "Alice Smith",
      "email": "alice@example.com"
    },
    "notes": null                     ← null
  }
}
```

Accessing `order.customer.email` requires understanding this nesting.

---

## Visual Diagram (ASCII Art)

### Data Mapping Between Systems

```
SOURCE SYSTEM (Typeform)          DESTINATION SYSTEM (HubSpot CRM)
──────────────────────────        ─────────────────────────────────

{                                 {
  "form_id": "abc123",              // Ignored - HubSpot doesn't need this
  "submitted_at": "2025-06-01       "createdate": "2025-06-01T12:00:00Z",
                   T12:00:00Z",  ─▶  // Same, format adjusted
  
  "answers": [                      "email": "alice@example.com",
    {                          ─▶   // Extracted from nested answers array
      "type": "email",
      "email": "alice@example.com"
    },
    {                               "firstname": "Alice",
      "type": "text",          ─▶   // Extracted + split on space
      "text": "Alice Smith"         "lastname": "Smith"
    },                         ─▶
    {                               "jobtitle": "CTO",
      "type": "dropdown",      ─▶
      "choice": { "label": "CTO"}   // Extracted from nested choice object
    }
  ],
  
  "hidden": {                       "hs_lead_status": "NEW",
    "utm_source": "google"     ─▶   // Hardcoded for all form submissions
  }                                 
}                                   "utm_source": "google"
                               ─▶   // Passed through from hidden fields
                                 }
```

### Transformation Pipeline

```
RAW INPUT                    TRANSFORM STEPS                 CLEAN OUTPUT
─────────                    ───────────────                 ────────────

{                                                            {
  "Name": "  Alice Smith ",  ─▶ trim() ──────────────────▶   "name": "Alice Smith",
  "Email": "ALICE@GMAIL.COM" ─▶ toLowerCase() ─────────────▶ "email": "alice@gmail.com",
  "Phone": "(555) 123-4567"  ─▶ replace(/\D/g, '') ────────▶ "phone": "5551234567",
  "age": "32"                ─▶ parseInt() ──────────────────▶ "age": 32,
  "signup_date": "6/1/2025"  ─▶ new Date() / toISOString() ─▶ "signupDate": "2025-06-01",
  "tags": "crm,lead,hot"     ─▶ split(',') ──────────────────▶ "tags": ["crm","lead","hot"],
  "revenue": "$1,234.56"     ─▶ parseFloat(replace) ─────────▶ "revenue": 1234.56
}                                                            }
```

### Array Operations Visual

```
ORIGINAL ARRAY          OPERATION            RESULT
───────────────         ─────────            ──────

[1, 2, 3, 4, 5]     .filter(x > 2)     →  [3, 4, 5]

[1, 2, 3]           .map(x * 2)        →  [2, 4, 6]

[1, 2, 3, 4, 5]     .reduce(sum, 0)    →  15

[3, 1, 4, 1, 5]     .sort()            →  [1, 1, 3, 4, 5]

[{id:1},{id:2}]      .find(id === 2)   →  {id:2}

["a","b","a","c"]   [...new Set()]     →  ["a","b","c"] (deduplicate)

[1,2,[3,[4,5]]]     .flat(Infinity)    →  [1, 2, 3, 4, 5]

[{a:1},{a:2}]        .map(x.a)         →  [1, 2] (pluck field)
```

---

## Real World Example

### Transforming Webhook Data for CRM Import

A Shopify order webhook arrives. You need to transform it for insertion into your MongoDB database in a normalized format.

**Raw Shopify Webhook Payload (simplified)**:
```json
{
  "id": 820982911946154500,
  "created_at": "2025-06-01T12:30:00-04:00",
  "total_price": "209.00",
  "currency": "USD",
  "financial_status": "paid",
  "customer": {
    "id": 207119551,
    "email": "bob@example.com",
    "first_name": "Bob",
    "last_name": "Jones",
    "orders_count": 3
  },
  "line_items": [
    {
      "id": 866550311766439000,
      "title": "Running Shoes",
      "variant_title": "Size 10 / Blue",
      "quantity": 1,
      "price": "149.00",
      "sku": "RS-10-BLU"
    },
    {
      "id": 141249953214522980,
      "title": "Socks",
      "variant_title": "Large",
      "quantity": 2,
      "price": "15.00",
      "sku": "SK-LG"
    }
  ],
  "shipping_address": {
    "address1": "123 Main St",
    "city": "Boston",
    "province": "Massachusetts",
    "zip": "02101",
    "country": "US"
  }
}
```

**Transformation function**:
```javascript
function transformShopifyOrder(raw) {
  return {
    // Normalize ID to string
    orderId: String(raw.id),
    source: 'shopify',
    
    // Parse and normalize date to UTC ISO
    createdAt: new Date(raw.created_at).toISOString(),
    
    // Convert string price to number
    totalAmount: parseFloat(raw.total_price),
    currency: raw.currency,
    
    // Map status to internal enum
    status: mapOrderStatus(raw.financial_status),
    
    // Extract and restructure customer
    customer: {
      externalId: String(raw.customer.id),
      email: raw.customer.email.toLowerCase().trim(),
      fullName: `${raw.customer.first_name} ${raw.customer.last_name}`.trim(),
      isRepeatCustomer: raw.customer.orders_count > 1
    },
    
    // Transform line items array
    items: raw.line_items.map(item => ({
      sku: item.sku,
      name: item.title,
      variant: item.variant_title || null,
      quantity: item.quantity,
      unitPrice: parseFloat(item.price),
      lineTotal: item.quantity * parseFloat(item.price)
    })),
    
    // Flatten shipping address
    shippingAddress: {
      street: raw.shipping_address.address1,
      city: raw.shipping_address.city,
      state: raw.shipping_address.province,
      zip: raw.shipping_address.zip,
      country: raw.shipping_address.country
    },
    
    // Add computed fields
    itemCount: raw.line_items.reduce((sum, item) => sum + item.quantity, 0),
    processedAt: new Date().toISOString()
  };
}

function mapOrderStatus(shopifyStatus) {
  const statusMap = {
    'paid': 'CONFIRMED',
    'pending': 'PENDING',
    'refunded': 'REFUNDED',
    'voided': 'CANCELLED',
    'partially_refunded': 'PARTIALLY_REFUNDED'
  };
  return statusMap[shopifyStatus] ?? 'UNKNOWN';
}
```

---

## Business Example

### Financial Report Aggregation

An automation runs every Monday morning to aggregate the previous week's sales data across 3 regional systems and produce a unified report:

```javascript
async function generateWeeklyReport(startDate, endDate) {
  // 1. Fetch data from 3 different regional APIs (different schemas)
  const [usData, euData, apData] = await Promise.all([
    usApi.getSales(startDate, endDate),    // returns { sales: [{...}] }
    euApi.getRevenue(startDate, endDate),  // returns { transactions: [{...}] }
    apApi.fetchOrders(startDate, endDate)  // returns [{...}] (flat array)
  ]);

  // 2. Normalize all three into common schema
  const normalize = {
    us: usData.sales.map(s => ({
      region: 'US',
      date: s.date,
      revenue: s.total_usd,
      units: s.quantity_sold,
      currency: 'USD'
    })),
    eu: euData.transactions.map(t => ({
      region: 'EU',
      date: t.transaction_date,
      revenue: t.amount_eur * 1.09, // Convert EUR to USD
      units: t.item_count,
      currency: 'USD' // Normalized
    })),
    ap: apData.map(o => ({
      region: 'APAC',
      date: o.order_date,
      revenue: o.total_jpy * 0.0067, // JPY to USD
      units: o.items_count,
      currency: 'USD'
    }))
  };

  // 3. Combine all regions
  const allSales = [...normalize.us, ...normalize.eu, ...normalize.ap];

  // 4. Aggregate by date
  const byDate = allSales.reduce((acc, sale) => {
    const date = sale.date.split('T')[0]; // Normalize to YYYY-MM-DD
    if (!acc[date]) acc[date] = { date, revenue: 0, units: 0 };
    acc[date].revenue += sale.revenue;
    acc[date].units += sale.units;
    return acc;
  }, {});

  // 5. Sort and format
  const report = Object.values(byDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(day => ({
      ...day,
      revenue: Math.round(day.revenue * 100) / 100, // 2 decimal places
      avgOrderValue: Math.round((day.revenue / day.units) * 100) / 100
    }));

  // 6. Calculate totals
  const totals = report.reduce((sum, day) => ({
    revenue: sum.revenue + day.revenue,
    units: sum.units + day.units
  }), { revenue: 0, units: 0 });

  return {
    period: { start: startDate, end: endDate },
    dailyBreakdown: report,
    totals,
    generatedAt: new Date().toISOString()
  };
}
```

---

## Technical Example

### Common Transformation Patterns in JavaScript

```javascript
// 1. SAFE NESTED FIELD ACCESS
const email = data?.customer?.contact?.email ?? 'unknown@example.com';

// 2. TYPE COERCION
const amount = Number(rawAmount);                    // string "42.5" → 42.5
const count = parseInt(rawCount, 10);                // string "10" → 10
const isActive = Boolean(rawIsActive);               // truthy/falsy → boolean
const str = String(rawValue);                        // anything → string

// 3. DATE NORMALIZATION
const iso = new Date(rawDate).toISOString();         // any date format → ISO 8601
const timestamp = new Date(rawDate).getTime();       // → Unix timestamp (ms)
const formatted = new Date(rawDate)
  .toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

// 4. STRING CLEANING
const cleaned = rawStr
  .trim()                   // remove leading/trailing whitespace
  .toLowerCase()            // normalize case
  .replace(/\s+/g, ' ')    // collapse multiple spaces
  .replace(/[^\w\s]/g, ''); // remove special characters

// 5. PHONE NUMBER NORMALIZATION
const phone = rawPhone.replace(/\D/g, '');  // keep digits only: "5551234567"

// 6. FIELD RENAMING (object restructure)
const { firstName: first_name, lastName: last_name, ...rest } = rawUser;
const normalized = { first_name, last_name, ...rest };

// 7. ARRAY DEDUPLICATION
const unique = [...new Set(arrayWithDuplicates)];

// 8. GROUPING BY KEY
const byCategory = items.reduce((acc, item) => {
  const key = item.category;
  if (!acc[key]) acc[key] = [];
  acc[key].push(item);
  return acc;
}, {});
// Result: { "electronics": [...], "clothing": [...] }

// 9. FLATTEN NESTED ARRAY
const flat = nestedArray.flat(Infinity);

// 10. PICK SPECIFIC FIELDS
const pick = (obj, keys) => 
  Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]]));
const userPublic = pick(user, ['id', 'name', 'email']); // omit password, etc.

// 11. OMIT FIELDS
const omit = (obj, keys) => 
  Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));
const userNoSensitive = omit(user, ['password', 'ssn', 'creditCard']);

// 12. CHUNK ARRAY (for batch processing)
const chunk = (arr, size) => 
  Array.from({ length: Math.ceil(arr.length / size) }, 
    (_, i) => arr.slice(i * size, i * size + size));
const batches = chunk(1000_records, 100); // [[100], [100], ...] × 10
```

---

## Step By Step Tutorial

### Building a Data Transformation Pipeline

**Goal**: Transform raw CSV export from one system into JSON ready for API import into another.

**Step 1: Inspect the raw data**
```
Name,Email,Phone,SignupDate,Plan,Revenue
"Alice Smith","alice@example.com","(555) 123-4567","6/1/2025","Pro","$99.00"
"Bob Jones","BOB@GMAIL.COM","555.987.6543","Jun 2, 2025","Free",""
```

**Step 2: Identify transformation requirements**
- Parse CSV to array of objects
- Normalize Name: split into first/last
- Normalize Email: lowercase, trim
- Normalize Phone: digits only
- Normalize Date: to ISO 8601
- Normalize Plan: uppercase
- Normalize Revenue: string to number, handle empty string

**Step 3: Write transformation functions**
```javascript
import { parse } from 'csv-parse/sync';

function transformRow(raw) {
  const nameParts = raw.Name.trim().split(' ');
  return {
    firstName: nameParts[0] || '',
    lastName: nameParts.slice(1).join(' ') || '',
    email: raw.Email.toLowerCase().trim(),
    phone: raw.Phone.replace(/\D/g, ''),
    signupDate: new Date(raw.SignupDate).toISOString(),
    plan: raw.Plan.toUpperCase(),
    revenue: raw.Revenue ? parseFloat(raw.Revenue.replace(/[$,]/g, '')) : 0
  };
}
```

**Step 4: Add validation**
```javascript
function validate(record) {
  const errors = [];
  if (!record.email.includes('@')) errors.push('Invalid email');
  if (record.phone.length < 10) errors.push('Invalid phone');
  if (isNaN(new Date(record.signupDate).getTime())) errors.push('Invalid date');
  return errors;
}
```

**Step 5: Add error handling and logging**
```javascript
const records = parse(csvContent, { columns: true, skip_empty_lines: true });
const results = { success: [], failed: [] };

for (const raw of records) {
  try {
    const transformed = transformRow(raw);
    const errors = validate(transformed);
    
    if (errors.length > 0) {
      results.failed.push({ raw, errors });
    } else {
      results.success.push(transformed);
    }
  } catch (err) {
    results.failed.push({ raw, errors: [err.message] });
  }
}

console.log(`Processed: ${records.length}, Success: ${results.success.length}, Failed: ${results.failed.length}`);
```

---

## Practice Exercises

**Exercise 1 — Normalize an object**
Write a function that takes a user object with inconsistent field names (`FirstName`, `emailAddress`, `PHONE_NUMBER`, `date_of_birth`) and returns a normalized object with consistent camelCase fields and normalized values.

**Exercise 2 — Array aggregation**
Given an array of 1000 transaction objects `{ userId, amount, category, date }`, write a function that returns a report showing: total revenue by category, average transaction amount, and top 5 customers by total spending.

**Exercise 3 — Deep merge**
Write a function `deepMerge(obj1, obj2)` that merges two nested objects. Where keys conflict, obj2 values win. Arrays should be concatenated, not replaced.

**Exercise 4 — Data cleaning pipeline**
Build a pipeline that takes raw scraped data (strings with inconsistent formatting) and produces clean, typed output. Handle: trailing spaces, multiple spaces, mixed case, null/undefined values, empty strings that should be null.

**Exercise 5 — Schema mapping**
You have a Salesforce lead object and need to map it to a HubSpot contact. Both schemas are given. Write the mapping function. Handle: field renames, type conversions, nested to flat extraction, computed fields (full name from first + last).

---

## Interview Questions

**Q1: What is data transformation and why is it critical in automation?**
A: Data transformation converts data between formats, schemas, and types so it can flow between systems that use different data models. It's critical in automation because no two systems ever use exactly the same data structure. Without transformation, data integration is impossible — the connector between any two systems requires transforming what the source provides into what the destination accepts.

**Q2: What is the difference between data mapping and data transformation?**
A: Data mapping defines the correspondence between source and destination fields ("source.firstName maps to dest.first_name"). Data transformation is the broader process that includes mapping plus type coercion, format conversion, value computation, data cleaning, and restructuring. Mapping is a component of transformation.

**Q3: How do you safely access deeply nested fields in JSON without throwing errors?**
A: Use optional chaining (`?.`) in JavaScript: `data?.customer?.address?.city`. This returns `undefined` instead of throwing if any intermediate property is null or undefined. Combine with the nullish coalescing operator (`??`) to provide defaults: `data?.customer?.email ?? 'unknown'`. For older environments or complex paths, use a safe-get utility function.

**Q4: How would you handle a field that sometimes comes as a string and sometimes as a number?**
A: Normalize it at the transformation layer: `Number(value)` converts both `"42"` and `42` to `42`. Always validate after conversion: `isNaN(result)` catches cases where conversion fails. Define a clear schema for your internal data model and always transform to that schema regardless of what comes from outside.

**Q5: How do you transform data when the source schema changes unexpectedly?**
A: Design for schema evolution: use optional chaining with defaults for all field access, validate output schema (not input), log a warning when unexpected fields or missing expected fields are encountered, and have schema version detection when possible. Treat all external data as untrusted and validate it against your expected schema before using it.

---

## Common Mistakes

**Mistake 1: Assuming types are correct**
API responses may return numbers as strings, booleans as strings ("true"), or nulls as empty strings. Always coerce to the expected type explicitly.

**Mistake 2: Not handling null/undefined**
Accessing `data.customer.email` when `customer` might be null throws a TypeError. Use optional chaining everywhere for external data.

**Mistake 3: Mutation of input data**
Modifying the original input object instead of creating a new one. This causes bugs in branching workflows where multiple steps read the same input.

**Mistake 4: Assuming consistent date formats**
Dates come in infinite formats: "June 1, 2025", "6/1/25", "01-06-2025", "2025-06-01T12:00:00Z". Always parse to a Date object and format to your standard.

**Mistake 5: String concatenation instead of template literals**
`"Hello " + firstName + " " + lastName` is error-prone. Use `\`Hello ${firstName} ${lastName}\``. And always guard against undefined: `\`Hello ${firstName ?? ''} ${lastName ?? ''}\`.trim()`.

---

## Best Practices

1. **Define your internal schema** — every system should have a canonical data model that all transformations map to.
2. **Validate input and output** — validate incoming data against expected schema; validate output before sending to destination.
3. **Transform at the boundary** — transform data immediately upon receipt, before it enters your system.
4. **Log transformation failures** — when a field is missing or type is wrong, log the raw value and where it came from.
5. **Use optional chaining everywhere** for external data access.
6. **Never mutate input data** — return new objects from transformation functions.
7. **Write pure transformation functions** — same input always produces same output, no side effects.
8. **Test with real production data shapes** — production data is always messier than test data.
9. **Handle timezone explicitly** — always specify timezone when parsing dates; store in UTC.
10. **Document field mappings** — maintain a data dictionary showing how source fields map to destination fields.

---

## Further Reading

- **Libraries**: Lodash (utility functions), date-fns (date manipulation), Zod (schema validation), yup (validation), fast-csv (CSV parsing)
- **Concepts**: ETL (Extract, Transform, Load), ELT, Data Mesh, Schema Registry, Apache Avro
- **Tools**: dbt (data transformation for analytics), Apache NiFi (data flow), Stitch, Fivetran
- **Books**: "Data Pipelines Pocket Reference" — James Densmore; "Fundamentals of Data Engineering" — Joe Reis & Matt Housley
- **Standards**: JSON Schema (jsonschema.org) for defining and validating JSON structures
