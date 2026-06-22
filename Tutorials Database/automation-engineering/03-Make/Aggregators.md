# Make Aggregators — Combining Multiple Bundles into One

## Concept Explanation

An **Aggregator** in Make is the counterpart to the Iterator. While an Iterator splits one bundle (containing an array) into multiple individual bundles, an Aggregator collects multiple bundles back into a single bundle. Aggregators are essential for:

- Summarizing results after processing individual items
- Combining processed data into one message, document, or API call
- Creating reports from iterated data
- Building arrays to send to batch API endpoints

Make provides four built-in aggregator types:
1. **Array Aggregator**: Collects bundles into an array of objects
2. **Text Aggregator**: Concatenates text fields from multiple bundles into one string
3. **Table Aggregator**: Formats bundles as rows in a CSV/table format
4. **Numeric Aggregator**: Performs math operations (sum, average, min, max, count)

## Internal Working

```
AGGREGATOR EXECUTION MODEL
══════════════════════════

Without aggregator: 50 bundles × 1 email module = 50 emails sent

With aggregator:

  Bundle 1: { name: "Alice", score: 85 }  ┐
  Bundle 2: { name: "Bob",   score: 72 }  ├─▶ AGGREGATOR ─▶ 1 Bundle
  Bundle 3: { name: "Carol", score: 91 }  ┘    (collects all)
  ...
  Bundle 50: { name: "Zach", score: 68 }
                                               Output: {
                                                 results: [
                                                   { name: "Alice", score: 85 },
                                                   { name: "Bob", score: 72 },
                                                   ...
                                                 ],
                                                 totalBundles: 50
                                               }
                                                     │
                                                     ▼
                                               1 email module = 1 email sent

Aggregator WAITS until the last bundle from a specific iterator 
(or module) arrives, then outputs ONE bundle.
```

The aggregator is linked to a **Source module** — the module whose output bundles the aggregator should collect. Make knows when all bundles from that source have arrived (because the iterator signals the last bundle with a special "last bundle" flag). Once the last bundle is received, the aggregator fires.

## Visual Diagram (ASCII)

```
AGGREGATOR TYPES COMPARISON
════════════════════════════

INPUT: 3 bundles
  B1: { user: "Alice", amount: 150, status: "paid" }
  B2: { user: "Bob",   amount: 200, status: "paid" }
  B3: { user: "Carol", amount:  75, status: "refunded" }

┌─────────────────────────────────────────────────────────────┐
│ ARRAY AGGREGATOR                                            │
│ Output: 1 bundle with array                                 │
│ { items: [                                                  │
│     { user:"Alice", amount:150, status:"paid" },           │
│     { user:"Bob",   amount:200, status:"paid" },           │
│     { user:"Carol", amount:75,  status:"refunded" }        │
│   ] }                                                       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ TEXT AGGREGATOR                                             │
│ Separator: "\n"  Field: "{{user}} paid {{amount}}"         │
│ Output: 1 bundle                                            │
│ { text: "Alice paid 150\nBob paid 200\nCarol paid 75" }   │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ TABLE AGGREGATOR                                            │
│ Columns: user, amount, status  Separator: ,                 │
│ Output: 1 bundle                                            │
│ { csv: "Alice,150,paid\nBob,200,paid\nCarol,75,refunded" }│
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ NUMERIC AGGREGATOR (SUM)                                    │
│ Field: amount   Function: Sum                               │
│ Output: 1 bundle                                            │
│ { result: 425 }                                             │
└─────────────────────────────────────────────────────────────┘
```

## Real World Example

A property management company uses aggregators to create monthly reports:

1. **Trigger**: 1st of each month at 8 AM
2. **Google Sheets**: Get all maintenance requests from current month (returns array)
3. **Iterator**: One bundle per maintenance request
4. **Filter**: Only completed requests
5. **HTTP Module**: Call contractor API to get actual cost for each request
6. **Array Aggregator**: Collect all requests with costs
7. **Table Aggregator**: Format into CSV format
8. **Google Drive**: Save CSV as monthly report file
9. **Text Aggregator** (separate branch): Create a text summary with `Total requests: X, Total cost: $Y`
10. **Email**: Send report file + summary to property owner

## Business Example

A SaaS company uses aggregators for their daily metrics digest:

```
Daily Digest Scenario (runs at 7 AM)

Trigger: Scheduler

Module 2: Stripe API — list all charges from yesterday
  Returns: array of charge objects

Module 3: Iterator
  Splits into one bundle per charge

Module 4: Filter
  status = "succeeded"

Module 5: Tools — Set variables
  revenue = {{4.amount}} / 100  (convert cents to dollars)
  customer = {{4.customer_email}}

Module 6: TEXT AGGREGATOR (for digest body)
  Source: Module 5
  Text: "- {{customer}}: ${{revenue}}"
  Separator: "\n"
  Output: One bundle with all transactions as a text list

Module 7: NUMERIC AGGREGATOR (for total)
  Source: Module 5
  Field: revenue
  Function: Sum
  Output: { result: 4582.50 }

Module 8: NUMERIC AGGREGATOR (for count)
  Source: Module 5
  Field: revenue
  Function: Count of bundles
  Output: { result: 23 }

Module 9: Gmail — Send Email
  To: ceo@company.com
  Subject: Daily Revenue Digest — {{formatDate(now; "MMMM D, YYYY")}}
  Body: "Yesterday's Revenue\n\nTotal: ${{7.result}}\nTransactions: {{8.result}}\n\n{{6.text}}"
```

## Technical Example

```json
// Array Aggregator output structure (for API batch call):
{
  "array": [
    { "userId": "u1", "action": "view", "timestamp": "2024-01-15T10:00:00Z" },
    { "userId": "u2", "action": "click", "timestamp": "2024-01-15T10:01:00Z" },
    { "userId": "u3", "action": "purchase", "timestamp": "2024-01-15T10:02:00Z" }
  ]
}

// HTTP Module (after aggregator) — POST batch to analytics API:
// Body (use Make's JSON body builder):
{
  "events": {{toArray(9.array)}},
  "batch_id": "{{uuid()}}",
  "source": "make-automation"
}
```

## Array Aggregator — Deep Dive

The Array Aggregator is the most versatile aggregator. It collects selected fields from each bundle into an array of objects.

**Configuration**:
- **Source module**: Which module's output bundles to collect
- **Aggregated fields**: Which fields from each bundle to include in the output array

**Output structure**:
```
{ "array": [ item1, item2, item3, ... ] }
```

**Selecting specific fields**: In the aggregator's mapping, you choose which fields from the source bundle to include. You don't have to include all fields — select only what's needed for downstream use.

**Access the result**: After the aggregator, use `{{aggregatorModuleNumber.array}}` to reference the full array, or pass it to an HTTP module body.

## Text Aggregator — Deep Dive

The Text Aggregator concatenates text values from all bundles.

**Configuration**:
- **Source module**: Which module to collect from
- **Text**: The template for each item's text (can include variables and formatting)
- **Row separator**: What to put between items ("\n", ", ", " | ", etc.)

**Use cases**:
- Creating email body with bullet points from each bundle
- Building a Slack message listing all processed items
- Generating a comma-separated list of IDs

**Example**:
```
Text template: "• {{2.productName}} ({{2.sku}}) — ${{2.price}}"
Separator: "\n"
Output: "• Widget A (SKU-001) — $29.99\n• Widget B (SKU-002) — $49.99\n..."
```

## Table Aggregator — Deep Dive

The Table Aggregator creates CSV/table formatted text from bundles.

**Configuration**:
- **Source module**: Which module's bundles to collect
- **Columns**: Select multiple fields (each becomes a column)
- **Column separator**: Typically comma for CSV, tab for TSV
- **Include header row**: Optionally add column names as first row

**Use cases**:
- Creating CSV exports from processed data
- Building spreadsheet rows for a batch Google Sheets update
- Formatting data for email as a readable table

**Output**:
```
name,amount,status
Alice,150,paid
Bob,200,paid
Carol,75,refunded
```

## Numeric Aggregator — Deep Dive

The Numeric Aggregator performs mathematical aggregation across bundles.

**Functions available**:
| Function | Description | Example Output |
|----------|-------------|----------------|
| Sum | Total of all values | 425 |
| Average | Mean of all values | 141.67 |
| Max | Largest value | 200 |
| Min | Smallest value | 75 |
| Count of bundles | Number of bundles | 3 |

**Use cases**:
- Calculate total revenue from an iterated transaction list
- Find the highest/lowest value in a dataset
- Count how many items passed a filter

**Note**: Numeric Aggregator works on one field at a time. Use multiple Numeric Aggregators (each on a different branch or in sequence) for multiple metrics.

## Custom Aggregation

For complex aggregations not covered by built-in aggregators, use the Array Aggregator + a downstream transformation:

```
Pattern: Group-By Aggregation

Goal: Sum revenue by product category

Module 1-3: Iterator over transaction array
Module 4: Array Aggregator (collect all transactions)
Module 5: Tools → Set Variable
  Use {{reduce()}} function or iterate over aggregated array
  Group and sum using Make's array functions:
  {{map(group(5.array; "category"); "sum(amount)")}}
```

For very complex aggregations, consider doing the aggregation in a downstream system (database, spreadsheet formula) rather than in Make's formula engine.

## Step By Step Tutorial — Building an Iterator + Aggregator Pipeline

**Goal**: Process a Shopify order's line items, apply a discount to items over $50, and create one final order summary object.

**Step 1: Trigger**
- Shopify "Watch Orders" (new order webhook)
- Output: 1 bundle with order data including `line_items[]`

**Step 2: Iterator**
- Module 2: Iterator
- Array: `{{1.line_items[]}}`
- Now each line item is its own bundle

**Step 3: Calculate discounted price**
- Module 3: Tools → Set Multiple Variables
- `original_price` = `{{2.price}}`
- `discounted_price` = `{{if(2.price > 50; 2.price * 0.9; 2.price)}}`
- `item_name` = `{{2.title}}`
- `quantity` = `{{2.quantity}}`

**Step 4: Array Aggregator**
- Module 4: Array Aggregator
- Source module: Module 3 (Set Variables)
- Aggregated fields:
  - `item_name` → `{{3.item_name}}`
  - `quantity` → `{{3.quantity}}`
  - `original_price` → `{{3.original_price}}`
  - `discounted_price` → `{{3.discounted_price}}`

**Step 5: Calculate order total**
- Module 5: Numeric Aggregator
- Source module: Module 3
- Field: `{{multiply(3.discounted_price; 3.quantity)}}`
- Function: Sum

**Step 6: Send order confirmation**
- Module 6: Gmail "Send Email"
- To: `{{1.email}}`
- Subject: `Order Confirmed — #{{1.order_number}}`
- Body:
  ```
  Thank you for your order!
  
  Items:
  {{join(map(4.array; "item_name + ' x' + quantity + ' = $' + discounted_price"); "\n")}}
  
  Order Total: ${{5.result}}
  ```

## Practice Exercises

**Exercise 1**: Fetch the last 30 days of expenses from a Google Sheet. Use an iterator + numeric aggregator to calculate total spending and maximum single expense. Display both in a Slack message.

**Exercise 2**: Call a paginated API (e.g., GitHub API for issues, 100 per page, 3 pages). Use an array [1,2,3] as your "page numbers" input to an iterator. For each page, fetch the data. Use an Array Aggregator to combine all 3 pages' issues into one flat array.

**Exercise 3**: Process an email list with 50 addresses. For each email, call a hypothetical `/api/check-status` endpoint. Use both a Numeric Aggregator (count how many returned `status: "active"`) and a Text Aggregator (list all inactive emails). Send one email with both the count and the list.

**Exercise 4 (Advanced)**: Build a custom group-by report. You have sales data with fields: `salesperson`, `amount`, `region`. After iterating, use the Array Aggregator to collect all records. Then build a Text Aggregator with a formula that extracts just the `salesperson` and `amount` fields. Create separate Numeric Aggregators for North, South, East, West regions (using router branches before aggregators). Compile into one report.

## Interview Questions

**Q1: What determines when an aggregator fires (produces output)?**
The aggregator is linked to a Source module. Make tracks when the source module produces its "last bundle" — a signal that all items have been processed. The aggregator collects all bundles from the source and only fires once it receives the last-bundle signal. This is why aggregators must be linked to a specific source module, not just "the previous module."

**Q2: Can you use an aggregator without a preceding iterator?**
Yes. Any module that produces multiple bundles can be aggregated — not just iterators. For example, a "Watch Emails" trigger that returns 10 emails produces 10 bundles. You can aggregate those without using an iterator. The aggregator works on any stream of multiple bundles.

**Q3: What happens if the source module produces 0 bundles?**
The aggregator still fires but produces an empty result. Array Aggregator produces `{ array: [] }`, Numeric Aggregator produces `{ result: null }`, Text Aggregator produces `{ text: "" }`. Downstream modules receive one bundle with the empty result. This is different from an iterator with an empty array (which produces nothing), so handle the empty case explicitly.

**Q4: How do you aggregate multiple fields from each bundle into a structured object?**
Use the Array Aggregator and in the "Aggregated fields" section, map each field you want from the source bundle. Each output array element will contain the fields you mapped. If you need all fields from the source, map them all; if you need only some, select only those.

**Q5: Can you chain aggregators — aggregate, then iterate, then aggregate again?**
Yes. This is a valid pattern for multi-stage processing. For example: iterate a large dataset → process each → aggregate → iterate the aggregated array for further processing → aggregate again. Each aggregator-iterator pair is essentially a data transformation stage.

## Common Mistakes

1. **Selecting the wrong source module**: The aggregator must be linked to the module whose bundles you want to aggregate. Selecting the wrong source (e.g., the module 2 steps back) means the aggregator collects a different set of bundles than intended.

2. **Forgetting that Text Aggregator outputs a string, not an array**: If you try to iterate over Text Aggregator output, it won't work as expected — it's a concatenated string. Use Array Aggregator if you need the data to remain iterable.

3. **Missing the aggregator before a final action**: Sending 50 separate Slack messages (one per bundle) instead of one aggregate message. Always ask: "Should this action happen once or once per item?"

4. **Numeric Aggregator field must be numeric**: If the field contains a string like "150.00", use `parseNumber()` to convert it: `{{parseNumber(2.amount)}}`.

5. **Thinking aggregators reduce memory**: Aggregators don't save operations — upstream operations still count. They save operations by consolidating downstream actions (1 API call instead of N).

## Best Practices

- **Always pair iterators with aggregators** unless you explicitly want N downstream actions
- **Use Text Aggregator for human-readable output**, Array Aggregator for machine-readable output
- **Test aggregator output** by adding a "Set Variable" module after the aggregator and logging `{{toJSON(agg.array)}}` to check the structure
- **Keep aggregated arrays manageable**: Aggregating 10,000 items into one bundle strains Make's memory. Consider paginated processing.
- **Use Numeric Aggregator for quick statistics**, not for complex multi-dimensional analysis — push complex analysis to a database or spreadsheet
- **Name aggregator modules clearly**: "Aggregate Processed Orders" beats "Array Aggregator 1"

## Further Reading

- Make Aggregator documentation: https://www.make.com/en/help/modules/aggregator
- Make Array functions: https://www.make.com/en/help/functions/array-functions
- Iterator + Aggregator tutorial: https://academy.make.com
- Community pattern — "The expand-transform-collapse pattern": community.make.com
- Make's `map()`, `filter()`, `reduce()` functions for array processing without iterators
