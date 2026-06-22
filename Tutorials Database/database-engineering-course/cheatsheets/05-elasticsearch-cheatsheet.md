# Elasticsearch Cheatsheet

## Index Management
```json
// Create index with mappings
PUT /products
{
  "mappings": {
    "properties": {
      "name": { "type": "text", "analyzer": "english" },
      "description": { "type": "text" },
      "price": { "type": "float" },
      "category": { "type": "keyword" },
      "tags": { "type": "keyword" },
      "created_at": { "type": "date" }
    }
  },
  "settings": {
    "number_of_shards": 3,
    "number_of_replicas": 1
  }
}
```

## Search Queries
```json
// Bool query (most common pattern)
GET /products/_search
{
  "query": {
    "bool": {
      "must": [
        { "multi_match": { "query": "wireless headphones", "fields": ["name^3", "description"] } }
      ],
      "filter": [
        { "term": { "category": "electronics" } },
        { "range": { "price": { "gte": 50, "lte": 200 } } }
      ],
      "should": [
        { "term": { "tags": "bestseller" } }
      ]
    }
  },
  "sort": [{ "_score": "desc" }, { "price": "asc" }],
  "from": 0,
  "size": 20
}

// Autocomplete
GET /products/_search
{
  "suggest": {
    "product_suggest": {
      "prefix": "wire",
      "completion": { "field": "name_suggest" }
    }
  }
}

// Aggregations (facets)
GET /products/_search
{
  "size": 0,
  "aggs": {
    "categories": { "terms": { "field": "category", "size": 20 } },
    "price_ranges": {
      "range": {
        "field": "price",
        "ranges": [
          { "to": 50 }, { "from": 50, "to": 100 }, { "from": 100 }
        ]
      }
    },
    "avg_price": { "avg": { "field": "price" } }
  }
}
```

## Node.js Client
```javascript
const { Client } = require('@elastic/elasticsearch');
const client = new Client({ node: 'http://localhost:9200' });

// Index document
await client.index({ index: 'products', id: '1', body: { name: 'Widget', price: 29.99 } });

// Search
const { hits } = await client.search({
  index: 'products',
  body: { query: { match: { name: 'widget' } } }
});
```
