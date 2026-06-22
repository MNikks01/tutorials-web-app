# Search Engine — API

## POST /index
Body: `{ docs: [{ id, url, title, body, fields }] }`.

## GET /search?q=...&from=0&size=10
Returns top-K with snippets.

## POST /search/query
Structured query:
```json
{ "query":{"bool":{"must":[{"match":{"body":"ML"}}],"filter":[{"term":{"lang":"en"}}]}}, "size":10 }
```
