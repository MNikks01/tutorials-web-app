# n8n — Expressions

## What They Are

Expressions in n8n let you dynamically reference data from other nodes, transform values, and use built-in functions. They use double curly braces: `{{ expression }}`.

## Syntax Reference

```
{{ $json.fieldName }}                      — current item field
{{ $json["field-with-dashes"] }}           — bracket notation
{{ $json.nested.deep.value }}              — nested access
{{ $('Node Name').item.json.field }}       — another node's data
{{ $input.first().json.field }}            — first input item
{{ $input.last().json.field }}             — last input item
{{ $input.all() }}                         — all input items
{{ $now }}                                 — current DateTime (Luxon)
{{ $today }}                               — today at midnight
{{ $runIndex }}                            — execution run index
{{ $itemIndex }}                           — current item index
{{ $workflow.id }}                         — workflow ID
{{ $workflow.name }}                       — workflow name
{{ $execution.id }}                        — execution ID
```

## String Operations

```
{{ $json.name.toUpperCase() }}              → "JOHN DOE"
{{ $json.name.toLowerCase() }}              → "john doe"
{{ $json.email.includes('@gmail.com') }}    → true/false
{{ $json.text.replace('old', 'new') }}      → replaced string
{{ $json.text.slice(0, 100) }}              → first 100 chars
{{ $json.csv.split(',') }}                  → array of values
{{ 'Hello ' + $json.name }}                 → concatenation
```

## Number Operations

```
{{ $json.price * 1.2 }}                     → add 20%
{{ Math.round($json.score * 100) / 100 }}   → round to 2 decimals
{{ parseInt($json.stringNum) }}             → convert to integer
```

## Date Operations (Luxon)

```
{{ $now.toISO() }}                          → ISO timestamp
{{ $now.toFormat('yyyy-MM-dd') }}           → 2025-01-15
{{ $now.plus({ days: 7 }) }}                → 7 days from now
{{ $now.minus({ hours: 2 }) }}              → 2 hours ago
{{ $now.startOf('month') }}                 → first of month
{{ DateTime.fromISO($json.date) }}          → parse ISO string
{{ DateTime.fromFormat($json.date, 'MM/dd/yyyy') }}  → parse custom format
```

## Conditional Expressions

```
{{ $json.score > 80 ? 'Pass' : 'Fail' }}
{{ $json.name || 'Unknown' }}               → fallback for null
{{ $json.items?.length ?? 0 }}              → optional chaining + nullish coalescing
```

## Accessing Other Nodes

```
{{ $('Fetch Users').item.json.name }}       — specific node's current item
{{ $('Fetch Users').all() }}                — all items from that node
{{ $('Fetch Users').first().json.email }}   — first item
{{ $('Fetch Users').all().length }}         — item count
```

## JMESPath Queries

```
{{ $jmespath($json.users, "[?status=='active'].name") }}
{{ $jmespath($json.users, '[].email') }}
{{ $jmespath($json.items, 'sort_by([], &price)') }}
```

## Common Mistakes

1. Writing `{{ name }}` instead of `{{ $json.name }}`
2. Not handling null — use `$json.field?.nested ?? 'default'`
3. String/number confusion — `'5' + 3` gives `'53'`; use `parseInt()`
4. Wrong node name in `$('Node Name')` — must match canvas exactly

## Best Practices

1. Use optional chaining (`?.`) for any field that might not exist
2. Keep expressions short — move complex logic to a Code node
3. Test with the expression editor preview before saving
4. Name nodes descriptively so `$('Name')` references are self-documenting

## Further Reading

- [n8n Expressions Docs](https://docs.n8n.io/code/expressions/)
- [Luxon DateTime Reference](https://moment.github.io/luxon/)
- [JMESPath Tutorial](https://jmespath.org/tutorial.html)
