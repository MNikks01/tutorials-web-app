# Make Iterators — Processing Arrays as Individual Bundles

## Concept Explanation

An **Iterator** in Make is a built-in module that takes a single bundle containing an **array** and splits it into **multiple individual bundles** — one per array element. This is fundamental to Make's data model: most app modules return one bundle with an array of results, but you need to process each item separately (send one email per contact, create one task per list item, etc.).

Without an iterator, you'd receive `{ contacts: [{name: "Alice"}, {name: "Bob"}, {name: "Carol"}] }` as one bundle and couldn't act on each contact individually. With an iterator, Make creates three separate bundles — one for Alice, one for Bob, one for Carol — each flowing through downstream modules independently.

The Iterator is not a separate app you install — it's a built-in Flow Control module in Make. You access it via the module search as "Iterator".

## Internal Working

```
ITERATOR EXECUTION MODEL
═════════════════════════

Input:  1 bundle containing an array of N items

            ┌──────────────────────────────┐
            │ { items: [                   │
            │     { id: 1, name: "Alice" } │ ─── 1 bundle in
            │     { id: 2, name: "Bob" }   │
            │     { id: 3, name: "Carol" } │
            │   ]                          │
            │ }                            │
            └──────────────────────────────┘

Iterator splits on items[] array:

Output: N bundles, one per item

  Bundle 1: { id: 1, name: "Alice" }  ───▶ Module 3 (operation +1)
  Bundle 2: { id: 2, name: "Bob" }    ───▶ Module 3 (operation +1)
  Bundle 3: { id: 3, name: "Carol" }  ───▶ Module 3 (operation +1)

Each bundle flows through ALL downstream modules independently.
Total operations for downstream modules: N × (number of downstream modules)
```

The iterator itself does count as one operation per run, not per item.

## Visual Diagram (ASCII)

```
ITERATOR + AGGREGATOR PATTERN
══════════════════════════════

Module 1: Google Sheets "Get Rows"
  Output: 1 bundle with array of 50 rows
       │
       ▼
┌─────────────────┐
│   ITERATOR      │  ← Splits array into 50 bundles
│ Array: rows[]   │
└────────┬────────┘
         │
   50 bundles (one per row)
         │
         ▼
┌─────────────────┐
│    Filter       │  ← Only pass rows where status = "pending"
│ status=pending  │    (say 20 pass)
└────────┬────────┘
         │
   20 bundles
         │
         ▼
┌─────────────────┐
│  HTTP Request   │  ← Calls external API for each bundle
│  POST /process  │    (20 API calls, 20 operations)
└────────┬────────┘
         │
   20 bundles (with API response)
         │
         ▼
┌─────────────────┐
│ Array Aggregator│  ← Collapses 20 bundles back into 1
│ Collect results │
└────────┬────────┘
         │
   1 bundle (array of 20 results)
         │
         ▼
┌─────────────────┐
│  Slack Message  │  ← Send one summary message
│  "20 processed" │
└─────────────────┘
```

## Real World Example

A recruiting firm uses Make to process job applications:

1. **Google Sheets trigger**: New row added (1 bundle with row data)
2. **HTTP Module**: Call LinkedIn API to get candidate profile by email (returns profile with array of `positions[]`)
3. **Iterator**: Split on `positions[]` array — one bundle per job position
4. **Filter**: Only positions where company is in the firm's "target companies" list
5. **Airtable**: Create one record per qualifying position in the "Interesting Candidates" base
6. **Aggregator**: Count how many positions qualified
7. **Slack**: Notify recruiter "Found X qualifying positions for [candidate name]"

Without the iterator, the recruiter would have to manually look at each position in the candidate's profile.

## Business Example

An accounting firm automates invoice processing:

**Trigger**: New email arrives in Gmail with subject "Invoice batch"

**Scenario flow**:
1. Gmail module: Extract attachment (CSV with 30 invoice rows)
2. CSV Parser: Parse CSV into one bundle with array of 30 rows
3. **Iterator**: Split into 30 individual bundles (one per invoice)
4. Filter: Skip invoices where `amount = 0` (exclude $0 credit memos)
5. QuickBooks module: Create one bill per invoice bundle
6. Google Sheets: Log each invoice to audit sheet
7. **Array Aggregator**: Collect all QuickBooks bill IDs
8. Email: Send confirmation to accounting manager with list of created bills

This replaces 2 hours of manual data entry per batch.

## Technical Example

```javascript
// What an iterator does conceptually (in JS terms):

// Input: One Make bundle
const inputBundle = {
  order_id: "ORD-001",
  customer: "ACME Corp",
  line_items: [
    { sku: "PROD-A", qty: 5, price: 29.99 },
    { sku: "PROD-B", qty: 2, price: 149.00 },
    { sku: "PROD-C", qty: 10, price: 9.99 }
  ]
};

// Iterator on line_items[] creates:
const outputBundles = inputBundle.line_items.map(item => ({
  ...item,                        // Each item becomes a bundle
  // Make also provides bundle metadata:
  "_bundleIndex": index,          // 0, 1, 2
  "_bundleTotal": 3               // total count
}));

// Result: 3 separate bundles flowing to downstream modules
// Bundle 1: { sku: "PROD-A", qty: 5, price: 29.99, _bundleIndex: 0, _bundleTotal: 3 }
// Bundle 2: { sku: "PROD-B", qty: 2, price: 149.00, _bundleIndex: 1, _bundleTotal: 3 }
// Bundle 3: { sku: "PROD-C", qty: 10, price: 9.99, _bundleIndex: 2, _bundleTotal: 3 }
```

## Bundle Metadata from Iterator

Make's iterator automatically adds metadata to each output bundle:

| Variable | Description | Example |
|----------|-------------|---------|
| `{{i}}` or bundle index | Position of this item in original array (0-based) | 0, 1, 2 |
| Total bundles | Total count of items iterated | 3 |

You can access the bundle position using `{{bundle.position}}` in downstream modules — useful for adding sequence numbers or tracking progress.

## Configuring the Iterator Module

When you add an Iterator module, you configure:

**Array field**: Which field from the input bundle contains the array to iterate?
- Select from the mapping panel (shows available arrays as bracketted items like `items[]`)
- Or type the path manually: `{{1.data.line_items[]}}`

**That's it.** The iterator has only one configuration — which array to iterate.

Each output bundle contains the properties of one array element, flat. Nested arrays require nested iterators.

## Nested Iterators

For arrays within arrays, you need to chain iterators:

```
Example: Orders, each with line items, each with options

Bundle: {
  orders: [
    {
      id: "ORD-1",
      items: [
        { name: "Widget", options: ["red", "large"] },
        { name: "Gadget", options: ["blue"] }
      ]
    }
  ]
}

Iterator 1: Iterate on orders[]
  → Bundles: one per order

Iterator 2 (after Iterator 1): Iterate on items[]
  → Bundles: one per item within each order

Iterator 3 (after Iterator 2): Iterate on options[]
  → Bundles: one per option within each item within each order
```

Warning: Nested iterators multiply operation counts. 10 orders × 5 items × 3 options = 150 bundles reaching downstream modules.

## Iterator + Aggregator Pattern

The most common pattern: iterate to process individually, aggregate to combine results.

```
Use case: Send individual HTTP requests for 50 users,
          collect all responses, send one summary email

Module 1: Get 50 users (array)
Module 2: Iterator (50 bundles)
Module 3: HTTP Request for each user (50 operations)
Module 4: Array Aggregator
  - Source module: Module 3 (HTTP Request)
  - Aggregated array: collect response bodies
Module 5: Email with aggregated results
```

The Array Aggregator collapses the 50 individual response bundles back into 1 bundle containing an array of 50 results. Now you can send one email with all 50 results instead of 50 separate emails.

## Step By Step Tutorial — Process a CSV Array with Iterator

**Goal**: A Google Sheet has a list of 100 email addresses. For each email, check if it exists in your Mailchimp list. If not, add it. Send a summary Slack message with the count added.

**Step 1: Get all rows from Google Sheets**
- Module 1: Google Sheets "Get Many Rows (Advanced)"
- Spreadsheet: Email List
- Sheet: Sheet1
- This returns 1 bundle with array `{{1.[]}}` containing all rows

**Step 2: Add Iterator**
- Module 2: Iterator
- Array: `{{1.[]}}`  (the array of rows from Sheets)
- Now each row becomes its own bundle

**Step 3: Extract email from each bundle**
- The iterator output bundle contains your sheet columns as fields
- Access email as `{{2.email}}` or whatever your column header is

**Step 4: Search Mailchimp**
- Module 3: Mailchimp "Search Subscribers"
- Search by email: `{{2.email}}`

**Step 5: Filter — Only proceed if NOT found**
- Filter: `{{3.total_items}} = 0` (no matching subscriber found)

**Step 6: Add to Mailchimp**
- Module 4: Mailchimp "Add/Update Subscriber"
- Email: `{{2.email}}`
- Status: subscribed

**Step 7: Array Aggregator**
- Module 5: Array Aggregator
- Source module: Module 4 (Mailchimp Add)
- Aggregated fields: email address, status
- This collects results from all successfully added subscribers

**Step 8: Count and notify**
- Module 6: Slack "Create a Message"
- Message: `Added {{length(5.array)}} new subscribers to Mailchimp`

**Step 9: Test with 3-5 rows**
- Limit Google Sheets to 5 rows during testing
- Run once, verify each step

## Practice Exercises

**Exercise 1**: Fetch a GitHub repository's list of open issues via HTTP API. Iterate over the issues array. For each issue with label "bug", create a Jira ticket. Aggregate results and post a count to Slack.

**Exercise 2**: Get a list of 10 RSS feed URLs from a Google Sheet. Iterate over URLs. For each URL, call the RSS feed (HTTP GET). Iterate over the feed's items array (nested iterator). Filter for items from today. Collect all today's articles in an array and email the list.

**Exercise 3**: You receive a webhook with an array of 20 user objects. Use an iterator to process each user. Use the bundle position (`{{bundle.position}}`) to add a sequence number field to each user. Aggregate back to an array and POST it to your API.

**Exercise 4 (Advanced)**: Implement pagination using an iterator. Create an array of page numbers [1, 2, 3, 4, 5]. Iterate over page numbers. For each page number, make an API call to fetch that page's data. Aggregate all pages' results into one flat array.

## Interview Questions

**Q1: What is the difference between an Iterator and a Search module that returns multiple results?**
A Search module that returns multiple results actually returns them as multiple bundles automatically — Make handles this internally (each search result becomes its own bundle). An Iterator is specifically for when you have an array inside a single bundle (like a line_items field) and need to split that internal array into separate bundles. Beginners sometimes add unnecessary iterators after search modules that already produce multiple bundles.

**Q2: How do operations scale with iterators?**
The iterator module itself counts as 1 operation. Each downstream module counts 1 operation per bundle passing through it. If you iterate 100 items and have 3 downstream modules, that's 1 + (100 × 3) = 301 operations. This is critical for operation budget planning. Large arrays with many downstream modules can consume thousands of operations per scenario run.

**Q3: What happens if the array passed to an iterator is empty?**
The iterator produces zero output bundles. All downstream modules never execute. The scenario completes without error. This is correct behavior — there's nothing to process. If this situation needs a notification ("no items found"), add a branch before the iterator that checks `{{length(array)}} = 0` and handles the empty case.

**Q4: Can you nest iterators?**
Yes, and it's sometimes necessary. Iterating an array where each element contains another array requires a second iterator. The operation multiplication can become significant with deeply nested structures. Consider whether you can flatten the data structure before iterating, or break into sub-scenarios.

**Q5: How do you access the original (pre-iteration) bundle data inside an iterator's downstream modules?**
Using the module number from before the iterator. If Module 1 returned the parent data and Module 2 is the iterator, in Module 3 you can still reference `{{1.parent_field}}` alongside `{{2.item_field}}`. Make keeps all previous modules' data accessible via their module numbers, regardless of iterator branching.

## Common Mistakes

1. **Adding iterator after a module that already returns multiple bundles**: Search modules, watch modules — these already return one bundle per result. Adding an iterator after them (unless they return an array INSIDE a bundle) creates confusion. Check whether the module returns multiple bundles or one bundle with an array.

2. **Forgetting operation costs**: Iterating 1,000 items with 5 downstream modules = 5,000+ operations per run. On a 10,000 ops/month plan, one daily run of this scenario consumes your entire monthly budget.

3. **Not handling the empty array case**: If the array is empty, no bundles are produced and downstream modules never run. Build a pre-iterator check for empty arrays if downstream processing is always expected.

4. **Modifying data inside the iterator without tracking parent context**: When you need to update a parent record based on processed children, you lose reference to the parent if you only track the iterator output. Store parent identifiers explicitly.

5. **Using iterator when a batch operation is available**: Some APIs accept arrays. Instead of iterating 100 items and making 100 API calls, check if the API has a batch endpoint that accepts an array — one API call instead of 100.

## Best Practices

- **Always pair with an aggregator when you need summary data**: Iterator expands, aggregator collapses. Use both for the expand-process-collapse pattern.
- **Filter before iterating when possible**: Filter at the array level before the iterator to reduce the number of bundles created.
- **Check API rate limits before iterating large arrays**: 500 API calls from an iterator can trigger rate limiting. Add a sleep (Tools → Sleep) module between iterations if needed.
- **Name your iterator module clearly**: "Iterate order line items" is better than "Iterator 1"
- **Test with small arrays first**: Use a filter to limit to 5 items during development, then remove the limit for production.
- **Consider pagination**: If iterating over data that could grow unboundedly, build pagination into your trigger to cap the array size per run.

## Further Reading

- Make Iterator documentation: https://www.make.com/en/help/modules/iterator
- Make Aggregator documentation: https://www.make.com/en/help/modules/aggregator
- Make Academy — Iterators and Aggregators lesson
- Community pattern: "Batch processing with iterators" — community.make.com
- Make functions for arrays: https://www.make.com/en/help/functions/array-functions
