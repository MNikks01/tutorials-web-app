# AI Research Agent

## Overview

This project builds a multi-step AI research agent that autonomously researches a given topic: it searches the web using SerpAPI, fetches and reads the top articles, uses OpenAI to summarize each source, maintains context memory across steps, synthesizes everything into a structured research report, and saves the final output to Notion. The agent can be triggered on-demand via a webhook or run on a schedule.

This is your first true AI agent project. Unlike the previous projects where workflow steps were deterministic, this agent makes decisions about what to search, which results to follow up on, and how to structure its findings. You will implement the ReAct (Reasoning + Acting) pattern manually in n8n using a loop with an exit condition.

**Estimated build time:** 8–12 hours  
**Difficulty:** Advanced  
**Tools:** n8n, OpenAI (GPT-4o), SerpAPI, Notion

---

## Requirements

### Accounts and Credentials
- OpenAI API key (GPT-4o recommended — complex reasoning requires the latest models)
- SerpAPI account and API key (free tier: 100 searches/month)
- Notion integration token with write access to a Research Reports database

### n8n Features Used
- Loop nodes (Split in Batches)
- Wait nodes (for rate limiting)
- Static workflow data (agent memory)
- Sub-workflow execution
- Binary data handling (for article fetching)

### Understanding Prerequisites
Before building this project, ensure you understand:
- How LLM context windows work (why we can't pass all content at once)
- The ReAct prompting pattern (Thought → Action → Observation loop)
- Token counting basics (GPT-4o: $5/1M input, $15/1M output tokens)

---

## Architecture Diagram

```
┌───────────────────────────────────────────────────────────────────────┐
│                         Entry Points                                  │
│                                                                       │
│    ┌──────────────────┐          ┌──────────────────┐                 │
│    │  Webhook Trigger │          │ Schedule Trigger │                 │
│    │  POST /research  │          │  (weekly batch)  │                 │
│    │  { topic, depth }│          │                  │                 │
│    └────────┬─────────┘          └────────┬─────────┘                 │
│             └───────────┬─────────────────┘                           │
└─────────────────────────┼─────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Research Agent Core                             │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 1: Planning Phase                                      │  │
│  │  OpenAI: "Given this topic, generate 3-5 search queries"    │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 2: Search Phase (Loop per query)                       │  │
│  │  SerpAPI: Execute each search query                          │  │
│  │  Collect: top 5 organic results per query                   │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 3: Relevance Filtering                                 │  │
│  │  OpenAI: Score each result 1-10 for relevance               │  │
│  │  Keep top 5-8 most relevant URLs                            │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 4: Reading Phase (Loop per URL)                        │  │
│  │  HTTP: Fetch each article                                    │  │
│  │  Function: Extract main content, strip boilerplate          │  │
│  │  OpenAI: Summarize article (key facts, claims, data)        │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 5: Synthesis Phase                                     │  │
│  │  OpenAI: Combine all summaries into coherent research report│  │
│  │  Structure: Executive Summary, Key Findings, Deep Dive,     │  │
│  │             Controversies, Gaps, Sources, Recommendations   │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Step 6: Output Phase                                        │  │
│  │  Notion: Create structured research report page             │  │
│  │  Return: report URL + summary via webhook response          │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

```
[Webhook: POST { topic, depth: "shallow|deep", format: "report|brief" }]
   │
   ▼
[Function: Initialize Agent State]
   │  Create agent memory object:
   │  { topic, queries: [], searchResults: [], summaries: [], status: "planning" }
   │
   ▼
[OpenAI: Generate Search Queries]
   │  Prompt: "You are a research planner. Given the topic '{topic}',
   │   generate exactly 4 specific, diverse search queries that will
   │   help gather comprehensive information. Return JSON array of strings."
   │
   ▼
[Function: Parse Query List]
   │  Extract queries array from OpenAI response
   │  Store in agent memory
   │
   ▼
[Split in Batches: Process Each Query]
   │  Batch size: 1 (one query at a time to avoid rate limits)
   │
   ▼
[HTTP: SerpAPI Search]
   │  GET https://serpapi.com/search.json?q={query}&num=5&api_key={key}
   │
   ▼
[Function: Extract Search Results]
   │  Parse organic_results: [{title, url, snippet}]
   │  Add query context to each result
   │
   ▼
[Wait: 500ms] (SerpAPI rate limiting)
   │
   ▼
[Merge: Collect All Search Results]
   │
   ▼
[OpenAI: Score Relevance]
   │  Input: all search results (title + snippet)
   │  Output: relevance score 1-10 per result + reason
   │
   ▼
[Function: Filter Top Results]
   │  Keep results with score >= 6
   │  Deduplicate by domain
   │  Limit to 8 articles max
   │
   ▼
[Split in Batches: Fetch Each Article]
   │
   ▼
[HTTP: Fetch Article HTML]
   │  Timeout: 10s, Continue on fail: true
   │
   ▼
[Function: Extract Main Content]
   │  Strip nav, footer, ads, scripts
   │  Extract article body using heuristics
   │  Truncate to 4000 chars
   │
   ▼
[OpenAI: Summarize Article]
   │  Extract: key facts, statistics, arguments, quotes, date published
   │
   ▼
[Wait: 200ms] (OpenAI rate limiting)
   │
   ▼
[Merge: Collect All Summaries]
   │
   ▼
[Function: Build Synthesis Prompt]
   │  Combine all summaries with metadata
   │  Build structured synthesis prompt
   │
   ▼
[OpenAI: Synthesize Final Report]
   │  Model: GPT-4o (128k context for long synthesis)
   │  Temperature: 0.3 (balanced creativity/accuracy)
   │
   ▼
[Notion: Create Research Report Page]
   │
   ▼
[Webhook Response: Return report URL + executive summary]
```

---

## Step-by-Step Implementation

### Step 1: Initialize Agent State

```javascript
const { topic, depth = 'shallow', format = 'report' } = $input.item.json.body || {};

if (!topic) throw new Error('Missing required field: topic');

const agentId = Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
const startTime = new Date().toISOString();

return {
  json: {
    agentId,
    topic,
    depth,
    format,
    startTime,
    queries: [],
    searchResults: [],
    articleSummaries: [],
    status: 'planning',
    maxArticles: depth === 'deep' ? 8 : 4,
    maxQueriesPerTopic: depth === 'deep' ? 5 : 3,
  }
};
```

### Step 2: Generate Search Queries

**OpenAI prompt (System):**
```
You are a research planning assistant. Your job is to generate targeted search queries for deep research on a topic. Always respond with valid JSON only.
```

**OpenAI prompt (User, built in Function node):**
```javascript
const { topic, depth, maxQueriesPerTopic } = $input.item.json;

const prompt = `Generate ${maxQueriesPerTopic} diverse search queries to comprehensively research the topic: "${topic}"

Requirements:
- Queries should cover different aspects (overview, technical details, criticism, recent developments, use cases)
- Make queries specific enough to return focused results
- Vary the query structure (some questions, some factual, some comparative)
- Include a query for recent news/developments

Return this exact JSON: {"queries": ["query1", "query2", "query3"]}`;

return { json: { ...$input.item.json, queryGenerationPrompt: prompt } };
```

**Parse the response:**
```javascript
const response = $input.item.json;
const content = response.message?.content || response.choices?.[0]?.message?.content || '{}';

let parsed;
try {
  parsed = JSON.parse(content);
} catch {
  // Fallback: generate basic queries if OpenAI formatting fails
  const topic = $('Initialize').first().json.topic;
  parsed = {
    queries: [
      `${topic} overview`,
      `${topic} how it works`,
      `${topic} benefits limitations`,
    ]
  };
}

const agentState = $('Initialize').first().json;
return {
  json: {
    ...agentState,
    queries: parsed.queries,
    status: 'searching',
  }
};
```

### Step 3: SerpAPI Search

```javascript
// In Function node before HTTP request — build the URL
const query = $input.item.json; // Each item is one query string from Split node
const agentState = $('Parse Queries').first().json;
const apiKey = process.env.SERPAPI_KEY;

const url = `https://serpapi.com/search.json?` + new URLSearchParams({
  q: query,
  num: '5',
  gl: 'us',
  hl: 'en',
  api_key: apiKey,
});

return { json: { ...agentState, searchQuery: query, searchUrl: url } };
```

**Extract results:**
```javascript
const data = $input.item.json;
const organicResults = data.organic_results || [];

return organicResults.slice(0, 5).map(result => ({
  json: {
    title: result.title,
    url: result.link,
    snippet: result.snippet || '',
    position: result.position,
    searchQuery: data.searchQuery,
    domain: new URL(result.link).hostname,
  }
}));
```

### Step 4: Relevance Scoring

```javascript
// Build prompt with all collected results
const allResults = $input.all().map(item => item.json);
const topic = allResults[0]?.topic || $('Initialize').first().json.topic;

const resultsForScoring = allResults.map((r, i) => 
  `[${i}] Title: ${r.title}\nSnippet: ${r.snippet}\nURL: ${r.url}`
).join('\n\n');

const prompt = `Rate each search result's relevance to the topic "${topic}" on a scale of 1-10.

Results:
${resultsForScoring}

Return JSON: {"scores": [{"index": 0, "score": 8, "reason": "..."},...]}`;

return { json: { prompt, allResults, topic } };
```

**Filter results:**
```javascript
const { allResults } = $('Build Scoring Prompt').first().json;
const scoringResponse = $input.item.json;

let scores;
try {
  const content = scoringResponse.message?.content || '{}';
  scores = JSON.parse(content).scores || [];
} catch {
  // Default all to 5 if parsing fails
  scores = allResults.map((_, i) => ({ index: i, score: 5 }));
}

// Merge scores with results
const scored = allResults.map((result, i) => {
  const scoreData = scores.find(s => s.index === i) || { score: 5 };
  return { ...result, relevanceScore: scoreData.score };
});

// Filter: score >= 6, unique domains, max 8
const seen = new Set();
const filtered = scored
  .filter(r => r.relevanceScore >= 6)
  .filter(r => {
    if (seen.has(r.domain)) return false;
    seen.add(r.domain);
    return true;
  })
  .sort((a, b) => b.relevanceScore - a.relevanceScore)
  .slice(0, 8);

return filtered.map(r => ({ json: r }));
```

### Step 5: Article Content Extraction

```javascript
// After fetching HTML
const html = $input.item.json.data || '';
const url = $input.item.json.url;

// Simple content extractor — for production use Readability.js
function extractContent(html) {
  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, '')
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  // Extract date if available
  const dateMatch = html.match(/published["\s:>]+([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
  
  return {
    text: text.substring(0, 4000),
    publishedDate: dateMatch ? dateMatch[1] : null,
    wordCount: text.split(' ').length,
  };
}

const { text, publishedDate, wordCount } = extractContent(html);

return {
  json: {
    ...$input.item.json,
    articleText: text,
    publishedDate,
    wordCount,
    fetchSuccess: text.length > 100,
  }
};
```

### Step 6: Article Summarization

```javascript
const { title, url, articleText, searchQuery, publishedDate } = $input.item.json;

const prompt = `Summarize this article for research purposes. Focus on facts, data, key arguments, and insights.

Article Title: ${title}
URL: ${url}
${publishedDate ? `Published: ${publishedDate}` : ''}
Content: ${articleText}

Provide a JSON response:
{
  "key_facts": ["fact1", "fact2", ...],
  "main_argument": "...",
  "supporting_evidence": "...",
  "statistics_or_data": ["stat1", ...],
  "limitations_or_caveats": "...",
  "relevance_to_query": "${searchQuery}",
  "credibility_assessment": "high|medium|low",
  "summary": "2-3 sentence summary"
}`;

return { json: { ...$input.item.json, summarizationPrompt: prompt } };
```

### Step 7: Final Synthesis

```javascript
const allSummaries = $input.all().map(item => {
  const s = item.json;
  return `SOURCE: ${s.title} (${s.url})
Key Facts: ${s.summary_result?.key_facts?.join('; ')}
Main Argument: ${s.summary_result?.main_argument}
Summary: ${s.summary_result?.summary}
Credibility: ${s.summary_result?.credibility_assessment}
---`;
}).join('\n\n');

const topic = $('Initialize').first().json.topic;

const synthesisPrompt = `You are a research analyst. Using the following source summaries, write a comprehensive research report on: "${topic}"

SOURCES:
${allSummaries}

Structure the report with these exact sections:
1. **Executive Summary** (3-4 sentences)
2. **Key Findings** (bulleted list of 5-8 most important discoveries)
3. **Deep Dive** (detailed analysis, 3-4 paragraphs)
4. **Contrasting Views & Controversies** (if any)
5. **Data & Statistics** (notable numbers and figures)
6. **Knowledge Gaps** (what's unknown or needs more research)
7. **Recommendations** (practical next steps based on research)
8. **Sources** (formatted citation list)

Write in a clear, professional tone. Be objective and note where sources disagree.`;

return { json: { synthesisPrompt, allSummaries, topic } };
```

### Step 8: Create Notion Report

```javascript
const { topic, report } = $input.item.json;
const notionToken = process.env.NOTION_TOKEN;
const databaseId = process.env.NOTION_RESEARCH_DB_ID;

// Build Notion blocks from the report text
function textToBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    if (line.startsWith('# ')) {
      blocks.push({ object: 'block', type: 'heading_1', heading_1: { rich_text: [{ type: 'text', text: { content: line.slice(2) } }] } });
    } else if (line.startsWith('## ') || line.match(/^\d\.\s\*\*/)) {
      const content = line.replace(/^#+\s|^\d\.\s\*\*|\*\*/g, '');
      blocks.push({ object: 'block', type: 'heading_2', heading_2: { rich_text: [{ type: 'text', text: { content } }] } });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({ object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: [{ type: 'text', text: { content: line.slice(2) } }] } });
    } else {
      blocks.push({ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: line } }] } });
    }
  }
  
  return blocks.slice(0, 100); // Notion max 100 blocks per request
}

const requestBody = {
  parent: { database_id: databaseId },
  properties: {
    Name: { title: [{ type: 'text', text: { content: `Research: ${topic}` } }] },
    Status: { select: { name: 'Complete' } },
    Created: { date: { start: new Date().toISOString() } },
    Topic: { rich_text: [{ type: 'text', text: { content: topic } }] },
  },
  children: textToBlocks(report),
};

return { json: { notionRequestBody: requestBody, topic, report } };
```

---

## Node Configuration Details

### Managing Agent Context Size

GPT-4o has a 128k token context window. Monitor usage:

```javascript
// Rough token estimation (1 token ≈ 4 chars)
function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

const summariesLength = allSummaries.length;
const promptOverhead = 500;
const estimatedTokens = estimateTokens(allSummaries) + promptOverhead;

if (estimatedTokens > 100000) {
  // Trim least relevant summaries to fit context window
  // Keep top N by relevance score
}
```

### Rate Limiting Strategy

| API | Default Limit | n8n Strategy |
|---|---|---|
| SerpAPI free | 100/month | Add 500ms Wait between calls |
| OpenAI GPT-4o | 10k TPM (tier 1) | Add 1s Wait, batch summarizations |
| Notion API | 3 requests/second | Add 400ms Wait before writes |

### Memory Across Agent Steps

Use n8n's static workflow data to maintain agent state if using multiple sub-workflows:
```javascript
await $workflow.setStaticData('workflow', `agent_${agentId}`, agentState);
// In next sub-workflow:
const state = await $workflow.getStaticData('workflow', `agent_${agentId}`);
```

---

## Testing Strategy

### Test with Simple Topics First

Start with well-defined topics where you know the expected findings:
1. Topic: `"history of the HTTP protocol"` — factual, many good sources
2. Topic: `"Node.js vs Deno performance 2024"` — comparative, technical
3. Topic: `"impact of remote work on productivity"` — nuanced, good for synthesis testing

### Validate Each Stage Independently

1. Run just the query generation — verify queries are diverse and relevant
2. Run search + relevance scoring — verify filter removes off-topic results
3. Run article fetch + extraction — verify meaningful content extracted
4. Run summarization on one article — verify JSON structure
5. Run full pipeline — verify coherent report

### Cost Estimation Per Run

For a `depth: "shallow"` run (3 queries, 4 articles):
- SerpAPI: 3 calls = $0 (free tier)
- OpenAI planning: ~500 tokens = $0.003
- OpenAI relevance scoring: ~1500 tokens = $0.008
- OpenAI summarization (4 articles): ~3000 tokens = $0.015
- OpenAI synthesis: ~8000 tokens = $0.04
- **Total: ~$0.07 per research run**

For `depth: "deep"` (5 queries, 8 articles): ~$0.15–0.25 per run.

---

## Deployment

### Webhook Security

Add API key authentication to the research webhook:
```javascript
const apiKey = $input.item.json.headers['x-api-key'];
if (apiKey !== process.env.RESEARCH_AGENT_API_KEY) {
  throw new Error('Unauthorized');
}
```

### Production Checklist

- [ ] SerpAPI key stored in n8n environment
- [ ] OpenAI key with sufficient budget limits
- [ ] Notion database created with correct schema
- [ ] Error workflow notifies on agent failures
- [ ] Cost guardrails: max spend per run configured
- [ ] Webhook endpoint secured with API key
- [ ] Test run completed and Notion report verified

---

## Common Issues

### Issue: Agent Gets Stuck in Loop

**Symptom:** Workflow runs forever (or until timeout) processing articles.

**Fix:** Set an explicit iteration limit on Split in Batches nodes. Add a timeout check:
```javascript
const startTime = new Date($('Initialize').first().json.startTime);
const elapsed = Date.now() - startTime.getTime();
if (elapsed > 5 * 60 * 1000) { // 5 minute max
  throw new Error('Agent timeout — partial results will be saved');
}
```

### Issue: Articles Return Empty Content

**Symptom:** `articleText` is empty or very short.

**Causes:** Paywalled content, JavaScript-rendered pages, bot detection.

**Fix:** Accept this gracefully — use the snippet from SerpAPI as a fallback summary. Most paywalled sites block scraping, so use the snippet:
```javascript
const text = $json.articleText;
if (text.length < 200) {
  return { json: { ...$json, articleText: $json.snippet, fetchedFromSnippet: true } };
}
```

### Issue: OpenAI Returns Invalid JSON

**Symptom:** JSON.parse fails on OpenAI responses.

**Fix:** Always use `response_format: { type: "json_object" }` when available. Add try/catch with fallback in every parse function. Log the raw response for debugging.

---

## Extensions

### 1. Recursive Search (Agent Iteration)

After the first synthesis, have OpenAI identify knowledge gaps and generate follow-up queries. Run another search-read-summarize cycle to fill those gaps before final synthesis. This creates a truly recursive research loop (limit to 2–3 iterations to control cost).

### 2. Citation Verification

For each factual claim in the final report, run a verification search to confirm the claim appears in at least 2 sources. Flag unverified claims with [UNVERIFIED] in the output.

### 3. Research Memory Database

Store all article summaries in a vector database (Pinecone or Qdrant). On future research requests with similar topics, retrieve relevant cached summaries instead of re-fetching and re-summarizing. This reduces API costs by 60–80% for recurring research topics.

### 4. PDF Export

After creating the Notion report, use the Notion API to export as PDF or use a headless browser (Puppeteer) to render and download the report as a formatted PDF for distribution.

### 5. Scheduled Research Digest

Schedule the agent to research 3 topics every Monday morning (industry news, competitor updates, technology trends) and compile all reports into a weekly intelligence briefing Slack post.
