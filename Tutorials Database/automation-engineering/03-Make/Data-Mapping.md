# Make Data Mapping — Transforming and Mapping Data Between Modules

## Concept Explanation

**Data mapping** in Make is the process of taking output data from one module and configuring how it flows into the inputs of the next module. Every time you fill in a field in a Make module configuration, you're doing data mapping — either with a static value, a reference to upstream module output, or a formula that transforms the data.

Make's data mapping uses a proprietary **formula language** similar to spreadsheet formulas (Excel, Google Sheets). It supports:
- Direct field references: `{{1.email}}`
- Built-in functions: `{{upper(1.name)}}`, `{{formatDate(1.created_at; "YYYY-MM-DD")}}`
- Conditional expressions: `{{if(1.score > 80; "pass"; "fail")}}`
- String concatenation: `{{1.firstName & " " & 1.lastName}}`
- Math: `{{1.price * 1.quantity * 0.9}}`
- Array access: `{{1.items[0].name}}` (first item), `{{1.items[].price}}` (all prices as array)

The mapping panel appears whenever you click on any field in a module's configuration. It shows a visual picker (click to insert a variable) and a formula input where you can type complex expressions.

## Internal Working

```
DATA MAPPING EXECUTION FLOW
═══════════════════════════

Module 1 Output Bundle:
  {
    id: "email_001",
    subject: "Project Update",
    from: { name: "Alice Smith", email: "alice@example.com" },
    date: "2024-01-15T09:30:00.000Z",
    body: "Please review the attached report",
    attachments: [
      { name: "report.pdf", size: 204800 }
    ]
  }

Module 2 Input Configuration (Slack message):
  Channel:  #updates                    ← static value
  Message:  {{1.from.name}} sent:       ← variable + static text
            "{{1.subject}}"
            At {{formatDate(1.date;     ← function with args
            "MMM D, h:mm A")}}
            Attachments: {{length(      ← nested function
            1.attachments[])}} files

Make evaluates each expression at runtime:
  Channel:  #updates
  Message:  Alice Smith sent:
            "Project Update"
            At Jan 15, 9:30 AM
            Attachments: 1 files
```

## Visual Diagram (ASCII)

```
MAPPING PANEL ANATOMY
═════════════════════

┌──────────────────────────────────────────────────────┐
│  MAPPING PANEL (appears when you click a field)      │
│                                                      │
│  Field: Message                                      │
│  ┌────────────────────────────────────────────────┐ │
│  │ {{1.from.name}}: {{upper(1.subject)}}          │ │
│  └────────────────────────────────────────────────┘ │
│                                                      │
│  Available Variables (click to insert):              │
│  ▼ Module 1: Gmail Watch Emails                      │
│    ▷ id              "email_001"                     │
│    ▷ subject         "Project Update"               │
│    ▼ from                                            │
│      ▷ name          "Alice Smith"                   │
│      ▷ email         "alice@example.com"             │
│    ▷ date            "2024-01-15T09:30:00Z"         │
│    ▶ attachments[]   (array, click to expand)        │
│                                                      │
│  Functions:  Text | Date | Math | Array | Logic     │
│  ┌──────────────────────────────────────────────┐   │
│  │ upper(text)  lower(text)  trim(text)         │   │
│  │ substring(text; start; length)               │   │
│  │ replace(text; search; replace)               │   │
│  └──────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────┘
```

## Real World Example

A consulting firm maps data from a client intake form to populate a project management board, CRM, and kickoff email simultaneously:

**Form inputs** (Typeform):
```
company_name: "Acme Corp"
contact_name: "John Smith"  
contact_email: "john@acme.com"
project_type: "web development"
budget: "50000"
start_date: "2024-02-01"
```

**Trello card mapping**:
```
Card name:   {{upper(1.company_name)}} — {{1.project_type}}
             → "ACME CORP — web development"

Due date:    {{addDays(parseDate(1.start_date; "YYYY-MM-DD"); 90)}}
             → Date 90 days after start_date

Description: Client: {{1.contact_name}} ({{1.contact_email}})
             Budget: ${{formatNumber(parseNumber(1.budget); 2)}}
             → "Client: John Smith (john@acme.com)\nBudget: $50,000.00"
```

**HubSpot deal mapping**:
```
Deal name:  {{1.company_name}} - {{capitalize(1.project_type)}}
Amount:     {{parseNumber(1.budget)}}
Close date: {{addDays(parseDate(1.start_date; "YYYY-MM-DD"); 30)}}
Stage:      "Proposal Sent"
```

## Technical Example

```
Advanced Mapping Patterns for Developers

1. Conditional mapping (ternary-style):
   Field: priority_label
   Value: {{if(ticket.priority = 1; "Critical"; 
              if(ticket.priority = 2; "High";
                if(ticket.priority = 3; "Medium"; "Low")))}}

2. Array transformation:
   Input: items[] = [{name:"A", price:10}, {name:"B", price:20}]
   Map all names: {{map(1.items[]; "name")}}
   → ["A", "B"]
   
   Map prices: {{map(1.items[]; "price")}}
   → [10, 20]
   
   Filter active: {{filter(1.items[]; "status"; "active")}}
   → only active items

3. String manipulation:
   Extract domain from email: {{split(1.email; "@")[1]}}
   Slug generation: {{replace(lower(1.title); " "; "-")}}
   Truncate to 100 chars: {{substring(1.description; 0; 100)}}

4. Date handling:
   Today in ISO: {{formatDate(now; "YYYY-MM-DD")}}
   Parse + reformat: {{formatDate(parseDate(1.date; "MM/DD/YYYY"); "YYYY-MM-DD")}}
   Days since: {{dateDifference(now; parseDate(1.created_at; "YYYY-MM-DDTHH:mm:ssZ"); "days")}}
   
5. Math operations:
   Tax calculation: {{round(1.subtotal * 1.08; 2)}}
   Percentage: {{round(1.value / 1.total * 100; 1) & "%"}}
   Currency format: "$" & {{formatNumber(1.amount / 100; 2)}}
```

## Functions Reference

### Text Functions
| Function | Syntax | Example | Output |
|----------|--------|---------|--------|
| upper | `upper(text)` | `upper("hello")` | "HELLO" |
| lower | `lower(text)` | `lower("HELLO")` | "hello" |
| capitalize | `capitalize(text)` | `capitalize("hello world")` | "Hello World" |
| trim | `trim(text)` | `trim(" hello ")` | "hello" |
| length | `length(text)` | `length("hello")` | 5 |
| substring | `substring(text; start; length)` | `substring("hello"; 1; 3)` | "ell" |
| replace | `replace(text; search; replace)` | `replace("a-b-c"; "-"; "_")` | "a_b_c" |
| split | `split(text; separator)` | `split("a,b,c"; ",")` | ["a","b","c"] |
| join | `join(array; separator)` | `join(["a","b"]; ", ")` | "a, b" |
| contains | `contains(text; search)` | `contains("hello"; "ell")` | true |
| startsWith | `startsWith(text; prefix)` | `startsWith("hello"; "he")` | true |
| endsWith | `endsWith(text; suffix)` | `endsWith("hello"; "lo")` | true |
| repeat | `repeat(text; n)` | `repeat("ab"; 3)` | "ababab" |
| md5 | `md5(text)` | `md5("hello")` | MD5 hash |
| sha256 | `sha256(text)` | `sha256("hello")` | SHA256 hash |
| base64 | `base64(text)` | `base64("hello")` | Base64 string |
| parseHTML | `parseHTML(html)` | `parseHTML("<b>hi</b>")` | "hi" |

### Date and Time Functions
| Function | Syntax | Output |
|----------|--------|--------|
| now | `now` | Current datetime |
| formatDate | `formatDate(date; format)` | Formatted string |
| parseDate | `parseDate(string; format)` | Datetime object |
| addDays | `addDays(date; n)` | Date + n days |
| addHours | `addHours(date; n)` | Date + n hours |
| addMinutes | `addMinutes(date; n)` | Date + n minutes |
| addMonths | `addMonths(date; n)` | Date + n months |
| dateDifference | `dateDifference(d1; d2; unit)` | Difference in unit |
| startOfDay | `startOfDay(date)` | Midnight of date |
| endOfDay | `endOfDay(date)` | 23:59:59 of date |
| dayOfWeek | `dayOfWeek(date)` | 1 (Mon) to 7 (Sun) |
| dayOfMonth | `dayOfMonth(date)` | 1-31 |
| month | `month(date)` | 1-12 |
| year | `year(date)` | 4-digit year |

**Common date format tokens** (formatDate):
```
YYYY  → 2024
MM    → 01-12
DD    → 01-31
HH    → 00-23 (24h)
hh    → 01-12 (12h)
mm    → 00-59 (minutes)
ss    → 00-59 (seconds)
A     → AM/PM
```

### Math Functions
| Function | Syntax | Example |
|----------|--------|---------|
| round | `round(number; decimals)` | `round(3.14159; 2)` → 3.14 |
| ceil | `ceil(number)` | `ceil(3.1)` → 4 |
| floor | `floor(number)` | `floor(3.9)` → 3 |
| abs | `abs(number)` | `abs(-5)` → 5 |
| max | `max(a; b)` | `max(10; 20)` → 20 |
| min | `min(a; b)` | `min(10; 20)` → 10 |
| parseNumber | `parseNumber(text)` | `parseNumber("42.5")` → 42.5 |
| formatNumber | `formatNumber(n; decimals)` | `formatNumber(1234.5; 2)` → "1,234.50" |
| multiply | `multiply(a; b)` | `multiply(3; 4)` → 12 |
| divide | `divide(a; b)` | `divide(10; 3)` → 3.333 |
| sum | `sum(a; b; c...)` | `sum(1; 2; 3)` → 6 |
| randomInt | `randomInt(min; max)` | `randomInt(1; 100)` → random integer |

### Array Functions
| Function | Syntax | Description |
|----------|--------|-------------|
| length | `length(array)` | Count of elements |
| first | `first(array)` | First element |
| last | `last(array)` | Last element |
| get | `get(array; index)` | Element at index |
| map | `map(array; field)` | Extract field from each element |
| filter | `filter(array; field; value)` | Filter by field=value |
| sort | `sort(array; field; order)` | Sort array by field |
| reverse | `reverse(array)` | Reverse order |
| contains | `contains(array; value)` | Check if value in array |
| flatten | `flatten(array)` | Flatten nested arrays |
| distinct | `distinct(array; field)` | Remove duplicates by field |
| toArray | `toArray(value)` | Convert to array |
| merge | `merge(array1; array2)` | Combine two arrays |
| slice | `slice(array; start; end)` | Extract subset |

### Logic Functions
| Function | Syntax | Description |
|----------|--------|-------------|
| if | `if(condition; true_val; false_val)` | Ternary |
| ifempty | `ifempty(value; default)` | Null coalescing |
| and | `and(cond1; cond2)` | Logical AND |
| or | `or(cond1; cond2)` | Logical OR |
| not | `not(condition)` | Logical NOT |
| switch | `switch(value; case1; result1; default)` | Multi-case |
| isValid | `isValid(value)` | Not null/undefined |

## Handling Null and Missing Values

Missing data is a common source of errors. Use these patterns:

```
Safe access with default:
  {{ifempty(1.customer.phone; "N/A")}}

Null check before processing:
  {{if(isValid(1.discount_code); upper(1.discount_code); "NONE")}}

Nested null safety:
  {{ifempty(1.address.city; ifempty(1.address.state; "Unknown Location"))}}

Empty array default:
  {{if(length(1.items[]) > 0; join(map(1.items[]; "name"); ", "); "No items")}}
```

## Step By Step Tutorial — Advanced Data Mapping

**Goal**: Map data from a WooCommerce order webhook to create a perfectly formatted Slack notification and Airtable record.

**Webhook payload**:
```json
{
  "id": 12345,
  "status": "processing",
  "total": "127.50",
  "currency": "USD",
  "billing": { "first_name": "Jane", "last_name": "Doe", "email": "jane@example.com", "country": "US" },
  "line_items": [
    { "name": "Blue Widget", "quantity": 2, "total": "59.98" },
    { "name": "Red Gadget", "quantity": 1, "total": "67.52" }
  ],
  "date_created": "2024-01-15T14:30:00"
}
```

**Mapping the Slack message**:
```
*New Order #{{1.id}}* 🛍️
Customer: {{1.billing.first_name}} {{1.billing.last_name}} ({{1.billing.email}})
Total: ${{formatNumber(parseNumber(1.total); 2)}} {{1.currency}}

Items:
{{join(map(1.line_items[]; "quantity & "x " & name); "\n")}}

Ordered at: {{formatDate(parseDate(1.date_created; "YYYY-MM-DDTHH:mm:ss"); "MMM D, YYYY [at] h:mm A")}}
```

Output:
```
*New Order #12345* 🛍️
Customer: Jane Doe (jane@example.com)
Total: $127.50 USD

Items:
2x Blue Widget
1x Red Gadget

Ordered at: Jan 15, 2024 at 2:30 PM
```

**Mapping to Airtable**:
```
Order ID:     {{1.id}}
Customer:     {{1.billing.first_name & " " & 1.billing.last_name}}
Email:        {{1.billing.email}}
Country:      {{1.billing.country}}
Total (USD):  {{parseNumber(1.total)}}
Status:       {{capitalize(1.status)}}
Item Count:   {{length(1.line_items[])}}
Created At:   {{formatDate(parseDate(1.date_created; "YYYY-MM-DDTHH:mm:ss"); "YYYY-MM-DD HH:mm:ss")}}
Is High Value:{{if(parseNumber(1.total) > 100; true; false)}}
```

## Practice Exercises

**Exercise 1**: Map a Unix timestamp (seconds since epoch, e.g., `1705327800`) to a formatted human-readable date string "January 15, 2024 at 2:30 PM". Hint: use `parseDate()` with the correct format string for Unix timestamps.

**Exercise 2**: You receive an array of product names in a field: `["Widget A", "Widget B", "Gadget C"]`. Map this to a comma-separated string, then also map it to a bulleted list string where each item starts with "• ".

**Exercise 3**: Write a mapping expression that extracts the username part of an email address (before @), capitalizes the first letter, and appends " (External)" if the domain is not "yourcompany.com".

**Exercise 4 (Advanced)**: You have an array of sales records: `[{rep:"Alice", amount:1200}, {rep:"Bob", amount:850}, {rep:"Alice", amount:600}]`. Write a mapping using Make's array functions to produce a distinct list of sales reps and their total sales, formatted as "Alice: $1,800 | Bob: $850".

## Interview Questions

**Q1: How do you access nested object properties in Make's mapping?**
Use dot notation in the formula: `{{1.customer.billing.address.city}}`. Make's mapping panel shows the object hierarchy visually and lets you click to insert the full path. For arrays, use `[]` notation: `{{1.items[0].name}}` for the first element, or `{{1.items[].name}}` to create an array of all names.

**Q2: What is the difference between `length(text)` and `length(array)` in Make?**
Both use the same `length()` function, but `length(text)` returns the number of characters in a string, while `length(array)` returns the number of elements in an array. Make resolves the correct behavior based on the input type. This is important for filters — `length(1.description) > 100` checks if a text description exceeds 100 characters.

**Q3: How do you handle cases where a mapped field might be null or undefined?**
Use `ifempty(value; default)` for null coalescing: `{{ifempty(1.phone; "")}}`. Use `isValid(value)` to check if a field exists: `{{if(isValid(1.address.line2); 1.address.line2; "")}}`. Without these guards, mapping a null field into certain modules can cause errors.

**Q4: Can Make's formulas call external APIs or access databases?**
No. Make's formula/mapping language is a pure transformation language — it evaluates expressions against in-memory data. There are no network calls, no file access, no database queries possible within a formula. For data lookups, you need a separate module (HTTP request, database search) before the mapping.

**Q5: How is Make's mapping language different from JavaScript?**
Make's formulas use semicolons as argument separators (not commas), use `&` for string concatenation (not `+`), have different function names, and don't support loops or multi-line logic. Variable references use `{{module.field}}` syntax instead of variable names. It's closer to Excel formula syntax than JavaScript. For complex logic, it's often cleaner to use a Set Variable module as an intermediate step.

## Common Mistakes

1. **Forgetting semicolons as argument separators**: Make uses `;` not `,` inside function calls. `formatDate(date, "YYYY")` is wrong. `formatDate(date; "YYYY")` is correct.

2. **Mishandling currency/number strings**: Data from forms often comes as strings like "149.99". Using these in math operations without `parseNumber()` can produce string concatenation instead of addition. Always `parseNumber()` string numbers before arithmetic.

3. **Timezone blindness in date formatting**: `now` is UTC. When comparing or displaying dates, account for timezone using the timezone parameter in `parseDate()`.

4. **Accessing array index 0 vs 1**: Make arrays are 0-indexed. `{{1.items[0]}}` is the first item. But Make sometimes displays array items starting at 1 in the visual picker — be careful when typing path manually.

5. **Not testing null paths**: If a customer doesn't provide a phone number, `{{1.phone}}` returns null. Downstream modules that receive null in required fields throw errors. Always add `ifempty()` guards.

## Best Practices

- **Use the visual picker** when learning — click fields rather than typing paths to avoid typos
- **Test expressions inline** — Make shows a preview of the formula result in the mapping panel
- **Break complex mappings into Set Variable modules** — easier to debug than one massive formula
- **Use `toJSON()` for debugging** — Map a field to `{{toJSON(1)}}` in a temporary module to see the full bundle structure
- **Document unusual formulas** — Add a note to the module explaining what a complex formula does
- **Prefer explicit type conversion** — Always `parseNumber()`, `parseDate()` etc. rather than relying on implicit conversion

## Further Reading

- Make Functions documentation: https://www.make.com/en/help/functions
- Make Data Types: https://www.make.com/en/help/mapping/data-types
- Make Mapping documentation: https://www.make.com/en/help/mapping
- Make formula examples: https://community.make.com (search "formula")
- Date format tokens reference: https://momentjs.com/docs/#/displaying/ (Make uses Moment.js format)
