# Module 18 -- Capstone Projects

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-17 (All previous modules)
> **Duration:** ~120 hours of development across 7 projects
> **Goal:** Build 7 production-grade AI agent products that demonstrate mastery of every concept from this course. Each project is deployable, scalable, and portfolio-ready. This is where you prove -- to yourself and to employers or investors -- that you can ship real AI products.

---

## Why This Module Exists

You have spent 17 modules learning every component of AI agent development. You understand
LLMs, prompt engineering, RAG, tools, memory, architectures, multi-agent systems, MCP,
frameworks, evaluation, observability, security, production engineering, deployment, scaling,
and business use cases.

But knowing components is not the same as building products.

Building a product means making hundreds of decisions that tutorials never cover. Which
architecture fits this problem? How do you handle the edge case where the LLM returns
garbage? What happens when your vector database is down? How do you structure your code so
a team of five can work on it without stepping on each other? How do you deploy it so it
does not fall over at 3 AM on a Saturday?

These 7 projects are designed to force every one of those decisions. Each project combines
multiple modules. Each project has real requirements, real constraints, and real deployment
targets. None of them are toys.

**The MERN analogy:** Think about the difference between completing a React tutorial and
building a production e-commerce platform. The tutorial teaches you useState and useEffect.
The platform teaches you state management at scale, payment integration, inventory
synchronization, cart abandonment recovery, search optimization, and handling 10,000
concurrent users during a flash sale. These capstone projects are your production
e-commerce platform for AI agents.

**How to use this module:**

1. Pick the project that excites you most. Start there.
2. Build it end-to-end. Do not skip the deployment or monitoring sections.
3. Add it to your portfolio with a live demo link.
4. Then pick the next project that fills a gap in your skills.
5. You do not need to build all 7. Two or three strong projects will set you apart from
   99% of candidates in the AI engineering market.

**What "production-grade" means in this module:**

- Containerized with Docker, deployable to cloud infrastructure
- Environment-based configuration (no hardcoded secrets)
- Error handling that does not crash the server
- Logging and monitoring that tells you what went wrong
- Rate limiting and cost controls that prevent $10,000 LLM bills
- Authentication and authorization that actually works
- Tests that catch real bugs, not just happy paths
- Documentation that a new team member can follow

---

## Table of Contents

1. [Project 1: AI Research Agent](#project-1-ai-research-agent)
2. [Project 2: Customer Support Agent](#project-2-customer-support-agent)
3. [Project 3: Coding Agent](#project-3-coding-agent)
4. [Project 4: Personal Assistant Agent](#project-4-personal-assistant-agent)
5. [Project 5: Multi-Agent Startup Copilot](#project-5-multi-agent-startup-copilot)
6. [Project 6: Enterprise Knowledge Agent](#project-6-enterprise-knowledge-agent)
7. [Project 7: Autonomous Business Agent](#project-7-autonomous-business-agent)
8. [Cross-Project Patterns](#cross-project-patterns)
9. [Portfolio Presentation Guide](#portfolio-presentation-guide)
10. [Final Checklist](#final-checklist)

---

## Project 1: AI Research Agent

**Difficulty:** Intermediate
**Estimated Development Time:** 15-20 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 4 (RAG), 5 (Tools), 6 (Memory), 7 (Architectures -- ReAct, Plan-and-Execute), 11 (Evaluation), 12 (Observability), 14 (Production), 15 (Deployment)

### 1.1 Overview

Build an autonomous research agent that takes any topic, searches multiple sources (web,
academic papers, news), cross-references facts across sources, identifies contradictions,
and generates a structured research report with proper citations. The agent should be
capable of multi-step research -- breaking a broad question into sub-questions, researching
each one, and synthesizing the results into a coherent narrative.

This is the kind of agent that GPT Researcher pioneered and that every consultancy, VC
firm, and research team now wants. You are building a production version with real source
verification, not a wrapper around a single LLM call.

### 1.2 Learning Objectives

- Implement the ReAct pattern for iterative research loops
- Build a plan-and-execute architecture for breaking complex topics into sub-queries
- Integrate multiple external data sources via tool calling
- Implement source credibility scoring and fact cross-referencing
- Build a RAG pipeline for storing and retrieving past research
- Generate structured, citation-backed reports
- Handle LLM rate limits and failures gracefully in long-running tasks

### 1.3 Functional Requirements

1. **Topic Input:** Accept a research topic in natural language (e.g., "Compare the
   effectiveness of transformer architectures vs. state-space models for long-context
   tasks in 2024-2025")
2. **Query Decomposition:** Break the topic into 3-8 sub-questions automatically
3. **Multi-Source Search:** Search at least 3 source types:
   - Web search (Tavily, SerpAPI, or Brave Search)
   - Academic papers (Semantic Scholar API, arXiv API)
   - News articles (NewsAPI or similar)
4. **Content Extraction:** Scrape and extract clean text from URLs
5. **Fact Cross-Referencing:** Compare claims across sources, flag contradictions
6. **Source Credibility:** Score sources based on domain authority, recency, and citation count
7. **Report Generation:** Produce a structured report with:
   - Executive summary
   - Detailed findings per sub-question
   - Source comparison table
   - Confidence scores per claim
   - Full citation list with URLs
8. **Research History:** Store completed research for future reference and retrieval
9. **Progress Tracking:** Real-time updates on research progress via WebSocket
10. **Export Formats:** PDF, Markdown, and JSON

### 1.4 Non-Functional Requirements

- Complete a research report within 5 minutes for typical topics
- Handle at least 10 concurrent research sessions
- Gracefully degrade when external APIs are unavailable
- Keep total LLM cost under $0.50 per research report
- Rate limit external API calls to stay within free tiers

### 1.5 System Architecture

```
+------------------------------------------------------------------+
|                        Client (React)                            |
|  [Topic Input] [Progress Bar] [Report Viewer] [History Panel]    |
+------------------------------|-----------------------------------+
                               | WebSocket + REST
+------------------------------|-----------------------------------+
|                     API Gateway (Express)                        |
|  /api/research   /api/reports   /api/history   /ws/progress      |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|     v            v             v            v                    |
|  +----------+ +----------+ +----------+ +----------+            |
|  | Research  | | Report   | | History  | | Progress |            |
|  | Service   | | Generator| | Service  | | Tracker  |            |
|  +-----|-----+ +----^-----+ +----^-----+ +----^-----+            |
|        |            |            |             |                  |
|  +-----|------------|------------|-------------|--+               |
|  |     v            |            |             |  |               |
|  |  +-----------+   |   +-------+-------+     |  |               |
|  |  | Planner   |   |   |   MongoDB     |     |  |               |
|  |  | (Plan &   |   |   | - reports     |     |  |               |
|  |  |  Execute) |   |   | - sessions    |     |  |               |
|  |  +-----|-----+   |   | - sources     |     |  |               |
|  |        |         |   +---------------+     |  |               |
|  |  +-----|-----+   |                         |  |               |
|  |  | Researcher|   |   +---------------+     |  |               |
|  |  | (ReAct    |---+   |   Pinecone    |     |  |               |
|  |  |  Loop)    |       | (past research|     |  |               |
|  |  +-----|-----+       |  embeddings)  |     |  |               |
|  |        |             +---------------+     |  |               |
|  |  +-----|-----+                             |  |               |
|  |  | Tools     |                             |  |               |
|  |  | - Search  |   +---------------+         |  |               |
|  |  | - Scrape  |   | Redis (Queue  |         |  |               |
|  |  | - Extract |   | + Cache)      |---------+  |               |
|  |  | - Analyze |   +---------------+             |               |
|  |  +-----------+                                 |               |
|  |          Agent Core                            |               |
|  +------------------------------------------------+               |
|                     Backend Services                              |
+------------------------------------------------------------------+
```

### 1.6 Folder Structure

```
ai-research-agent/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- TopicInput.tsx
|   |   |   +-- ProgressTracker.tsx
|   |   |   +-- ReportViewer.tsx
|   |   |   +-- SourceList.tsx
|   |   |   +-- HistoryPanel.tsx
|   |   |   +-- ConfidenceIndicator.tsx
|   |   +-- hooks/
|   |   |   +-- useWebSocket.ts
|   |   |   +-- useResearch.ts
|   |   +-- pages/
|   |   |   +-- ResearchPage.tsx
|   |   |   +-- HistoryPage.tsx
|   |   |   +-- ReportPage.tsx
|   |   +-- services/
|   |   |   +-- api.ts
|   |   +-- App.tsx
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- config/
|   |   |   +-- index.ts
|   |   |   +-- llm.ts
|   |   |   +-- database.ts
|   |   +-- agent/
|   |   |   +-- planner.ts              # Plan-and-execute: decomposes topic
|   |   |   +-- researcher.ts           # ReAct loop: search-reason-act
|   |   |   +-- synthesizer.ts          # Combines sub-research into report
|   |   |   +-- fact-checker.ts         # Cross-references claims
|   |   |   +-- prompts/
|   |   |   |   +-- planner.prompt.ts
|   |   |   |   +-- researcher.prompt.ts
|   |   |   |   +-- synthesizer.prompt.ts
|   |   |   |   +-- fact-checker.prompt.ts
|   |   +-- tools/
|   |   |   +-- web-search.ts           # Tavily/SerpAPI integration
|   |   |   +-- academic-search.ts      # Semantic Scholar/arXiv
|   |   |   +-- news-search.ts          # NewsAPI
|   |   |   +-- web-scraper.ts          # Content extraction
|   |   |   +-- tool-registry.ts        # Central tool management
|   |   +-- services/
|   |   |   +-- research.service.ts     # Orchestrates full research flow
|   |   |   +-- report.service.ts       # Report generation + export
|   |   |   +-- history.service.ts      # Past research management
|   |   |   +-- embedding.service.ts    # Vector storage for past research
|   |   +-- models/
|   |   |   +-- research-session.model.ts
|   |   |   +-- report.model.ts
|   |   |   +-- source.model.ts
|   |   +-- routes/
|   |   |   +-- research.routes.ts
|   |   |   +-- report.routes.ts
|   |   |   +-- history.routes.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- rate-limiter.ts
|   |   |   +-- error-handler.ts
|   |   +-- websocket/
|   |   |   +-- progress.ws.ts
|   |   +-- utils/
|   |   |   +-- token-counter.ts
|   |   |   +-- cost-tracker.ts
|   |   |   +-- logger.ts
|   |   +-- app.ts
|   +-- tests/
|   |   +-- agent/
|   |   |   +-- planner.test.ts
|   |   |   +-- researcher.test.ts
|   |   +-- tools/
|   |   |   +-- web-search.test.ts
|   |   +-- integration/
|   |   |   +-- research-flow.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
+-- README.md
```

### 1.7 Database Design

```javascript
// MongoDB Schemas

// research-session.model.ts
const ResearchSessionSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  topic:           { type: String, required: true },
  status:          { type: String, enum: ['planning', 'researching', 'synthesizing',
                     'fact-checking', 'generating', 'completed', 'failed'],
                     default: 'planning' },
  subQuestions:     [{ 
    question:      String,
    status:        { type: String, enum: ['pending', 'in-progress', 'completed', 'failed'] },
    sources:       [{ type: Schema.Types.ObjectId, ref: 'Source' }],
    findings:      String,
    confidence:    { type: Number, min: 0, max: 1 }
  }],
  plan:            {
    originalTopic: String,
    decomposition: [String],
    searchStrategy: String,
    estimatedTime:  Number
  },
  costTracking:    {
    totalTokensIn:   { type: Number, default: 0 },
    totalTokensOut:  { type: Number, default: 0 },
    totalCostUSD:    { type: Number, default: 0 },
    apiCalls:        { type: Number, default: 0 }
  },
  reportId:        { type: Schema.Types.ObjectId, ref: 'Report' },
  createdAt:       { type: Date, default: Date.now },
  completedAt:     Date,
  error:           String
}, { timestamps: true });

// source.model.ts
const SourceSchema = new Schema({
  url:             { type: String, required: true },
  title:           String,
  domain:          String,
  sourceType:      { type: String, enum: ['web', 'academic', 'news', 'book'] },
  content:         String,                        // extracted text
  contentHash:     String,                        // for dedup
  credibilityScore: { type: Number, min: 0, max: 1 },
  credibilityFactors: {
    domainAuthority:  Number,
    recency:          Number,
    citationCount:    Number,
    authorCredibility: Number
  },
  claims:          [{
    text:           String,
    confidence:     Number,
    supportedBy:    [{ type: Schema.Types.ObjectId, ref: 'Source' }],
    contradictedBy: [{ type: Schema.Types.ObjectId, ref: 'Source' }]
  }],
  retrievedAt:     { type: Date, default: Date.now },
  sessionId:       { type: Schema.Types.ObjectId, ref: 'ResearchSession' }
});

// report.model.ts
const ReportSchema = new Schema({
  sessionId:       { type: Schema.Types.ObjectId, ref: 'ResearchSession', required: true },
  title:           String,
  executiveSummary: String,
  sections:        [{
    heading:       String,
    subQuestion:   String,
    content:       String,
    sources:       [{ type: Schema.Types.ObjectId, ref: 'Source' }],
    confidence:    Number
  }],
  contradictions:  [{
    claim1:        { text: String, source: Schema.Types.ObjectId },
    claim2:        { text: String, source: Schema.Types.ObjectId },
    analysis:      String
  }],
  citations:       [{
    index:         Number,
    url:           String,
    title:         String,
    author:        String,
    date:          String,
    accessedAt:    Date
  }],
  metadata:        {
    totalSources:   Number,
    totalClaims:    Number,
    avgConfidence:  Number,
    researchTimeMs: Number,
    totalCostUSD:   Number
  },
  format:          { type: String, enum: ['markdown', 'pdf', 'json'], default: 'markdown' },
  content:         String,                        // rendered final output
  createdAt:       { type: Date, default: Date.now }
});
```

### 1.8 API Design

```
POST   /api/research              Start a new research session
  Body: { topic: string, depth?: 'quick' | 'standard' | 'deep', 
          sourceTypes?: string[] }
  Response: { sessionId, status: 'planning', estimatedTime }

GET    /api/research/:sessionId   Get research session status and results
  Response: { session, progress, currentStep }

DELETE /api/research/:sessionId   Cancel an in-progress research session
  Response: { status: 'cancelled' }

GET    /api/reports/:reportId     Get a completed report
  Query: { format: 'markdown' | 'pdf' | 'json' }
  Response: Report object or file download

GET    /api/reports               List all reports for the user
  Query: { page, limit, sort, search }
  Response: { reports[], total, page }

GET    /api/history               Get research history
  Query: { page, limit }
  Response: { sessions[], total }

POST   /api/history/search        Search past research using semantic similarity
  Body: { query: string, limit?: number }
  Response: { results: [{ session, similarity }] }

WS     /ws/progress/:sessionId    Real-time progress updates
  Messages: { step, subQuestion, progress, sourcesFound, message }
```

### 1.9 Key Implementation Details

**Plan-and-Execute Architecture (Module 7):**

The planner decomposes the user's topic into sub-questions. This is not a single prompt --
it is a structured planning step that outputs a JSON plan with dependencies between
sub-questions (some questions depend on answers to others).

```javascript
// planner.ts -- simplified core logic
async function createResearchPlan(topic: string): Promise<ResearchPlan> {
  const planPrompt = `
    You are a research planner. Given a topic, decompose it into 3-8 
    sub-questions that, when answered, will provide a comprehensive 
    understanding of the topic.

    For each sub-question, specify:
    1. The question itself
    2. Which source types are most likely to have answers (web, academic, news)
    3. Dependencies on other sub-questions (by index)
    4. Priority (1-5, where 1 is highest)

    Topic: ${topic}

    Return JSON: { subQuestions: [{ question, sourceTypes, dependencies, priority }] }
  `;

  const plan = await llm.generateStructured(planPrompt, ResearchPlanSchema);
  
  // Topological sort by dependencies to determine execution order
  const executionOrder = topologicalSort(plan.subQuestions);
  
  return { ...plan, executionOrder };
}
```

**ReAct Loop for Each Sub-Question (Module 7):**

Each sub-question runs through a ReAct loop: the agent reasons about what to search,
executes a search, observes the results, and decides whether it has enough information
or needs to search again.

```javascript
// researcher.ts -- simplified ReAct loop
async function researchSubQuestion(
  question: string, 
  sourceTypes: string[],
  maxIterations: number = 5
): Promise<SubQuestionResult> {
  const context: SearchResult[] = [];
  
  for (let i = 0; i < maxIterations; i++) {
    // REASON: What do I know? What do I still need?
    const reasoning = await llm.generate(`
      Question: ${question}
      Sources found so far: ${JSON.stringify(context.map(s => s.summary))}
      
      Decide: Do you have enough information to answer this question 
      comprehensively? If not, what specific search query would help?
      
      Return JSON: { sufficient: boolean, nextQuery?: string, 
                      searchType?: 'web'|'academic'|'news', reasoning: string }
    `);
    
    if (reasoning.sufficient) break;
    
    // ACT: Execute the search
    const results = await tools.search(reasoning.nextQuery, reasoning.searchType);
    
    // OBSERVE: Extract and evaluate the results
    for (const result of results) {
      const extracted = await tools.extractContent(result.url);
      const evaluated = await evaluateSource(extracted);
      context.push({ ...result, content: extracted, credibility: evaluated });
    }
    
    // Emit progress via WebSocket
    progressTracker.emit(sessionId, { 
      step: 'researching', question, iteration: i + 1, sourcesFound: context.length 
    });
  }
  
  return { question, sources: context, findings: await synthesize(question, context) };
}
```

**Source Credibility Scoring (Module 3 -- Prompt Engineering):**

```javascript
// fact-checker.ts
async function crossReferenceClaims(sources: Source[]): Promise<ClaimAnalysis[]> {
  // Extract claims from each source
  const allClaims = await Promise.all(
    sources.map(s => extractClaims(s))
  );
  
  // Compare claims across sources
  const flatClaims = allClaims.flat();
  for (const claim of flatClaims) {
    const supporting = flatClaims.filter(c => 
      c.id !== claim.id && semanticSimilarity(c.text, claim.text) > 0.85
    );
    const contradicting = flatClaims.filter(c =>
      c.id !== claim.id && isContradiction(c.text, claim.text)
    );
    
    claim.supportedBy = supporting.map(c => c.sourceId);
    claim.contradictedBy = contradicting.map(c => c.sourceId);
    claim.confidence = calculateConfidence(claim, supporting, contradicting);
  }
  
  return flatClaims;
}
```

**Cost Tracking (Module 14 -- Production):**

Every LLM call is wrapped in a cost tracker that accumulates token usage per session
and aborts if the session exceeds the $0.50 budget.

**Caching (Module 14 -- Production):**

Redis caches search results for 24 hours. If two users research similar topics, the
second user benefits from cached search results, reducing both latency and cost.

### 1.10 Deployment Strategy

```yaml
# docker-compose.yml
version: '3.8'
services:
  client:
    build: ./client
    ports: ['3000:3000']
    environment:
      - REACT_APP_API_URL=http://api:4000
      
  api:
    build: ./server
    ports: ['4000:4000']
    environment:
      - MONGODB_URI=mongodb://mongo:27017/research-agent
      - REDIS_URL=redis://redis:6379
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - TAVILY_API_KEY=${TAVILY_API_KEY}
    depends_on: [mongo, redis]
    
  mongo:
    image: mongo:7
    volumes: ['mongo-data:/data/db']
    
  redis:
    image: redis:7-alpine
    volumes: ['redis-data:/data']

volumes:
  mongo-data:
  redis-data:
```

Deploy to a single VPS (DigitalOcean $24/mo or Railway) for initial launch. The
long-running research tasks mean you need a persistent server, not serverless.

### 1.11 Scaling Strategy

- **Vertical first:** A single 4-core VPS handles 10-20 concurrent research sessions
- **Queue-based scaling:** Move research jobs to BullMQ (Redis-backed). Add worker
  containers when queue depth exceeds threshold
- **Cache aggressively:** Search results cached 24h in Redis. Embedding similarity
  search against past research before hitting external APIs
- **LLM fallback chain:** Primary model (GPT-4o) with fallback to Claude Sonnet, then
  GPT-4o-mini for non-critical steps (content extraction, summarization)

### 1.12 Monitoring Strategy

- **Application metrics (Prometheus):** Research completion rate, average time per
  report, LLM cost per session, cache hit ratio, source retrieval success rate
- **Error tracking (Sentry):** LLM parsing failures, external API timeouts, WebSocket
  disconnections
- **LLM observability (Langfuse):** Trace every LLM call with input/output, latency,
  tokens, cost. Tag by research phase (planning, researching, synthesizing)
- **Alerting:** Slack alert if cost per session exceeds $1, if error rate exceeds 10%,
  or if average research time exceeds 10 minutes

### 1.13 Security Considerations

- Sanitize all scraped web content before passing to LLM (prevent prompt injection
  from malicious web pages)
- Rate limit research requests per user (5 per hour free tier, 50 per hour paid)
- Store API keys in environment variables, never in code or database
- Validate and sanitize the topic input (max 500 characters, no injection patterns)
- Content extraction should use a sandboxed environment (no JavaScript execution)
- CORS configured for your frontend domain only

---

## Project 2: Customer Support Agent

**Difficulty:** Intermediate-Advanced
**Estimated Development Time:** 20-25 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 4 (RAG), 5 (Tools), 6 (Memory), 7 (Architectures -- Router), 8 (Multi-Agent), 11 (Evaluation), 12 (Observability), 13 (Security), 14 (Production), 15 (Deployment), 17 (Business)

### 2.1 Overview

Build a production customer support agent for an e-commerce platform. The agent handles
customer inquiries using a knowledge base, classifies intents, maintains multi-turn
conversations, uses tools to look up orders and process refunds, escalates to human agents
when confidence is low, and provides an analytics dashboard showing resolution rates,
customer satisfaction, and cost savings.

This is the most commercially validated AI agent use case. Companies like Intercom, Zendesk,
and Ada have built billion-dollar businesses around this. You are building a self-hosted
version that demonstrates every production pattern.

### 2.2 Learning Objectives

- Build a router architecture that classifies intents and routes to specialized handlers
- Implement RAG over a product knowledge base with citation tracking
- Create tool integrations for order management and refund processing
- Build conversation memory that persists across sessions
- Implement human escalation with context handoff
- Create an analytics pipeline that tracks key support metrics
- Handle edge cases: angry customers, off-topic queries, adversarial inputs

### 2.3 Functional Requirements

1. **Knowledge Base Management:**
   - Upload product documentation, FAQs, return policies (PDF, Markdown, HTML)
   - Automatic chunking, embedding, and indexing
   - Admin UI for adding/editing/removing knowledge base articles
   - Version tracking for knowledge base updates

2. **Intent Classification:**
   - Classify incoming messages into categories: order_status, product_question,
     refund_request, complaint, general_inquiry, escalation_needed
   - Confidence score per classification
   - Route to appropriate handler based on intent

3. **Conversation Management:**
   - Multi-turn conversation with full context retention
   - Conversation history stored per customer
   - Session timeout and resumption
   - Typing indicators and read receipts

4. **Tool Integration:**
   - Order lookup by order ID, email, or phone number
   - Refund initiation (with approval workflow for amounts > $50)
   - Shipping status tracking
   - Product availability check
   - Customer account information retrieval

5. **Human Escalation:**
   - Automatic escalation when agent confidence < 0.6
   - Automatic escalation after 3 failed resolution attempts
   - Customer-requested escalation ("speak to a human")
   - Full conversation context passed to human agent
   - Queue management with estimated wait times

6. **Analytics Dashboard:**
   - Resolution rate (resolved without human / total conversations)
   - Average handling time
   - Customer satisfaction scores (post-conversation survey)
   - Cost per conversation (LLM costs + human agent costs)
   - Top intents and trending issues
   - Escalation rate and reasons

7. **Widget:**
   - Embeddable chat widget (JavaScript snippet)
   - Customizable appearance (colors, logo, position)
   - Mobile-responsive

### 2.4 Non-Functional Requirements

- Response latency < 3 seconds for 95th percentile
- Support 100 concurrent conversations
- 99.9% uptime (the support agent cannot go down during business hours)
- Knowledge base updates reflected within 5 minutes
- Conversation data encrypted at rest and in transit
- GDPR-compliant data handling (deletion, export)

### 2.5 System Architecture

```
+------------------------------------------------------------------+
|                  Embeddable Chat Widget (React)                   |
|  [Customer Web App]  [Admin Dashboard]  [Agent Console]          |
+-------------|-------------------|----------------|---------------+
              |                   |                |
              | WebSocket         | REST           | REST + WS
+-------------|-------------------|----------------|---------------+
|                     API Gateway (Express)                         |
|  Rate Limiting | Auth | CORS | Request Logging                  |
+-----|------------|-------------|------------|---------------------+
      |            |             |            |
+-----|------------|-------------|------------|---------------------+
|  +--v--------+  +--v-------+  +--v------+  +--v---------+       |
|  | Convo     |  | Knowledge|  | Admin   |  | Analytics  |       |
|  | Manager   |  | Base     |  | Service |  | Service    |       |
|  +-----|-----+  | Service  |  +---------+  +-----^------+       |
|        |        +-----|----+                     |               |
|  +-----|--------------|---------------------------+--+            |
|  |     v              v                             |            |
|  |  +-----------+  +----------+  +---------------+  |            |
|  |  | Router    |  | RAG      |  | Escalation    |  |            |
|  |  | (Intent   |  | Pipeline |  | Manager       |  |            |
|  |  | Classify) |  +----^-----+  +-------^-------+  |            |
|  |  +-----|-----+       |                |           |            |
|  |        |        +----+-----+   +------+------+   |            |
|  |  +-----|-----+  | Pinecone |   | Human Agent |   |            |
|  |  | Handler   |  | (KB      |   | Queue       |   |            |
|  |  | Registry  |  | Vectors) |   | (BullMQ)    |   |            |
|  |  | - Order   |  +----------+   +-------------+   |            |
|  |  | - Refund  |                                    |            |
|  |  | - Product |  +----------+   +-------------+   |            |
|  |  | - General |  | MongoDB  |   | Redis       |   |            |
|  |  +-----------+  | - convos |   | - sessions  |   |            |
|  |                 | - tickets|   | - cache     |   |            |
|  |    Agent Core   | - kb     |   | - queues    |   |            |
|  |                 +----------+   +-------------+   |            |
|  +--------------------------------------------------+            |
+------------------------------------------------------------------+
```

### 2.6 Folder Structure

```
customer-support-agent/
+-- widget/
|   +-- src/
|   |   +-- ChatWidget.tsx
|   |   +-- MessageBubble.tsx
|   |   +-- TypingIndicator.tsx
|   |   +-- SatisfactionSurvey.tsx
|   |   +-- widget-loader.js           # Embeddable snippet
|   +-- package.json
+-- dashboard/
|   +-- src/
|   |   +-- pages/
|   |   |   +-- Analytics.tsx
|   |   |   +-- KnowledgeBase.tsx
|   |   |   +-- Conversations.tsx
|   |   |   +-- Settings.tsx
|   |   +-- components/
|   |   |   +-- MetricsCard.tsx
|   |   |   +-- ConversationList.tsx
|   |   |   +-- IntentChart.tsx
|   |   |   +-- EscalationQueue.tsx
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- agent/
|   |   |   +-- router.ts              # Intent classification + routing
|   |   |   +-- handlers/
|   |   |   |   +-- order-status.handler.ts
|   |   |   |   +-- product-question.handler.ts
|   |   |   |   +-- refund-request.handler.ts
|   |   |   |   +-- complaint.handler.ts
|   |   |   |   +-- general-inquiry.handler.ts
|   |   |   +-- prompts/
|   |   |   |   +-- router.prompt.ts
|   |   |   |   +-- order-status.prompt.ts
|   |   |   |   +-- refund.prompt.ts
|   |   |   |   +-- knowledge-qa.prompt.ts
|   |   +-- rag/
|   |   |   +-- ingestion.ts           # Document processing pipeline
|   |   |   +-- chunker.ts             # Smart chunking strategies
|   |   |   +-- embedder.ts            # Embedding generation
|   |   |   +-- retriever.ts           # Vector search + reranking
|   |   |   +-- kb-manager.ts          # Knowledge base CRUD
|   |   +-- tools/
|   |   |   +-- order-lookup.ts
|   |   |   +-- refund-processor.ts
|   |   |   +-- shipping-tracker.ts
|   |   |   +-- product-catalog.ts
|   |   |   +-- customer-account.ts
|   |   +-- services/
|   |   |   +-- conversation.service.ts
|   |   |   +-- escalation.service.ts
|   |   |   +-- analytics.service.ts
|   |   |   +-- notification.service.ts
|   |   +-- models/
|   |   |   +-- conversation.model.ts
|   |   |   +-- message.model.ts
|   |   |   +-- ticket.model.ts
|   |   |   +-- kb-article.model.ts
|   |   |   +-- analytics-event.model.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- rate-limiter.ts
|   |   |   +-- widget-auth.ts         # Validates widget origin
|   |   +-- routes/
|   |   |   +-- conversation.routes.ts
|   |   |   +-- knowledge-base.routes.ts
|   |   |   +-- analytics.routes.ts
|   |   |   +-- admin.routes.ts
|   |   +-- websocket/
|   |   |   +-- chat.ws.ts
|   |   |   +-- agent-console.ws.ts
|   +-- tests/
|   |   +-- agent/
|   |   |   +-- router.test.ts
|   |   |   +-- handlers/
|   |   |   |   +-- order-status.test.ts
|   |   |   |   +-- refund.test.ts
|   |   +-- rag/
|   |   |   +-- retriever.test.ts
|   |   +-- integration/
|   |   |   +-- conversation-flow.test.ts
|   |   |   +-- escalation.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 2.7 Database Design

```javascript
// conversation.model.ts
const ConversationSchema = new Schema({
  customerId:      { type: String, required: true, index: true },
  customerEmail:   String,
  channel:         { type: String, enum: ['widget', 'api', 'email'], default: 'widget' },
  status:          { type: String, enum: ['active', 'waiting_human', 'escalated',
                     'resolved', 'abandoned'], default: 'active' },
  intent:          { type: String, enum: ['order_status', 'product_question',
                     'refund_request', 'complaint', 'general_inquiry', 'unknown'] },
  intentConfidence: Number,
  messages:        [{
    role:          { type: String, enum: ['customer', 'agent', 'system', 'human_agent'] },
    content:       String,
    timestamp:     { type: Date, default: Date.now },
    metadata:      {
      toolsUsed:    [String],
      sourcesUsed:  [{ articleId: String, chunkId: String, score: Number }],
      tokensUsed:   Number,
      latencyMs:    Number
    }
  }],
  escalation:      {
    escalated:     { type: Boolean, default: false },
    reason:        String,
    escalatedAt:   Date,
    humanAgentId:  String,
    resolvedByHuman: Boolean
  },
  satisfaction:    {
    score:         { type: Number, min: 1, max: 5 },
    feedback:      String,
    submittedAt:   Date
  },
  metrics:         {
    totalMessages:    Number,
    resolutionTimeMs: Number,
    totalCostUSD:     Number,
    toolCallCount:    Number,
    ragRetrievalCount: Number
  },
  metadata:        {
    userAgent:     String,
    referrerUrl:   String,
    widgetVersion: String
  }
}, { timestamps: true });

// Add indexes for analytics queries
ConversationSchema.index({ status: 1, createdAt: -1 });
ConversationSchema.index({ intent: 1, createdAt: -1 });
ConversationSchema.index({ 'escalation.escalated': 1 });

// kb-article.model.ts
const KBArticleSchema = new Schema({
  title:           { type: String, required: true },
  content:         { type: String, required: true },
  category:        String,
  tags:            [String],
  chunks:          [{
    content:       String,
    embedding:     { type: String },           // Reference to vector store
    vectorId:      String,
    tokenCount:    Number
  }],
  version:         { type: Number, default: 1 },
  isActive:        { type: Boolean, default: true },
  source:          { type: String, enum: ['upload', 'manual', 'crawl'] },
  lastUpdatedBy:   { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// ticket.model.ts
const TicketSchema = new Schema({
  conversationId:  { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  type:            { type: String, enum: ['refund', 'complaint', 'bug', 'feature_request'] },
  priority:        { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
  status:          { type: String, enum: ['open', 'in_progress', 'pending_approval',
                     'resolved', 'closed'], default: 'open' },
  assignedTo:      String,
  refundDetails:   {
    orderId:       String,
    amount:        Number,
    reason:        String,
    approved:      Boolean,
    approvedBy:    String,
    processedAt:   Date
  },
  resolution:      {
    summary:       String,
    resolvedBy:    { type: String, enum: ['agent', 'human'] },
    resolvedAt:    Date
  }
}, { timestamps: true });
```

### 2.8 API Design

```
# Customer-facing (Widget)
POST   /api/conversations                   Start a new conversation
  Body: { customerId, metadata }
  Response: { conversationId, greeting }

POST   /api/conversations/:id/messages      Send a message
  Body: { content }
  Response: { reply, toolsUsed, sources, confidence }

POST   /api/conversations/:id/escalate      Request human escalation
  Response: { queuePosition, estimatedWait }

POST   /api/conversations/:id/satisfaction  Submit satisfaction rating
  Body: { score: 1-5, feedback? }

GET    /api/conversations/:id               Get conversation history
  Response: { conversation, messages }

# Admin/Dashboard
GET    /api/admin/conversations             List all conversations
  Query: { status, intent, dateRange, page, limit }

GET    /api/admin/analytics/summary         Get analytics summary
  Query: { dateRange }
  Response: { resolutionRate, avgHandlingTime, satisfaction, costPerConvo,
              intentBreakdown, escalationRate }

GET    /api/admin/analytics/trends          Get trend data
  Query: { metric, dateRange, granularity }

POST   /api/admin/kb/articles               Add knowledge base article
  Body: { title, content, category, tags }

PUT    /api/admin/kb/articles/:id           Update article
DELETE /api/admin/kb/articles/:id           Remove article
POST   /api/admin/kb/upload                 Bulk upload documents
  Body: FormData (files)

GET    /api/admin/escalation/queue          Get escalation queue
POST   /api/admin/escalation/:id/assign     Assign to human agent
POST   /api/admin/escalation/:id/resolve    Mark as resolved

# Agent Console (for human agents)
WS     /ws/agent-console                    Real-time escalated conversations
WS     /ws/chat/:conversationId             Real-time chat connection
```

### 2.9 Key Implementation Details

**Router Architecture (Module 7):**

The router is the brain of the support agent. Every incoming message goes through intent
classification first, which determines which specialized handler processes it.

```javascript
// router.ts
class SupportRouter {
  private handlers: Map<string, IntentHandler>;
  
  async route(message: string, conversation: Conversation): Promise<Response> {
    // Step 1: Classify intent with confidence
    const classification = await this.classifyIntent(message, conversation);
    
    // Step 2: Check escalation triggers
    if (classification.confidence < 0.6 || 
        conversation.consecutiveFailures >= 3 ||
        this.detectEscalationRequest(message)) {
      return this.escalationManager.escalate(conversation, classification);
    }
    
    // Step 3: Route to handler
    const handler = this.handlers.get(classification.intent);
    if (!handler) {
      return this.handlers.get('general_inquiry').handle(message, conversation);
    }
    
    // Step 4: Execute with tool access
    const response = await handler.handle(message, conversation, {
      tools: this.getToolsForIntent(classification.intent),
      ragRetriever: this.retriever,
      memory: conversation.messages
    });
    
    // Step 5: Track analytics
    await this.analytics.track({
      conversationId: conversation.id,
      intent: classification.intent,
      confidence: classification.confidence,
      toolsUsed: response.toolsUsed,
      latencyMs: response.latencyMs,
      costUSD: response.costUSD
    });
    
    return response;
  }
}
```

**RAG with Citations (Module 4):**

Product questions use RAG to search the knowledge base. Every answer includes which
articles were used and the relevance score for each.

**Refund Tool with Approval Workflow (Module 5):**

Refunds under $50 are auto-approved. Refunds over $50 create a ticket that requires
human approval. The agent informs the customer that their refund has been submitted
for review.

**Memory and Context (Module 6):**

The conversation maintains full history. If a customer returns after 24 hours, the
agent has context from the previous conversation. Short-term memory is the current
conversation. Long-term memory is the customer's conversation history stored in MongoDB.

### 2.10 Deployment Strategy

- **Widget:** Deploy as a static JS bundle to CDN (CloudFront or Vercel)
- **Dashboard:** Deploy to Vercel as a Next.js app
- **API Server:** Deploy to Railway or a VPS with Docker Compose
- **Databases:** MongoDB Atlas (free tier for development, M10 for production),
  Pinecone (free tier for up to 100K vectors)
- Use GitHub Actions for CI/CD: lint, test, build, deploy

### 2.11 Scaling Strategy

- **Stateless API servers:** Scale horizontally behind a load balancer. Conversation
  state lives in MongoDB and Redis, not in server memory
- **WebSocket scaling:** Use Redis Pub/Sub adapter with Socket.IO so WebSocket connections
  can span multiple server instances
- **RAG performance:** Use Pinecone serverless for auto-scaling vector search. Cache
  frequent queries in Redis (TTL 1 hour)
- **Queue for heavy operations:** Document ingestion and embedding generation go through
  BullMQ workers, not the API server

### 2.12 Monitoring Strategy

- **Business metrics dashboard:** Resolution rate, CSAT score, cost per conversation,
  escalation rate (tracked in MongoDB, displayed in admin dashboard)
- **Technical monitoring:** Response latency p50/p95/p99, WebSocket connection count,
  active conversations, queue depth
- **LLM tracing (Langfuse):** Every LLM call traced with intent, handler, RAG retrieval
  results, and response quality
- **Alerts:** CSAT drops below 3.5 average, escalation rate exceeds 30%, response latency
  exceeds 5 seconds

### 2.13 Security Considerations

- Widget authentication: Generate a session token per widget instance, validated against
  allowed domains. Prevent unauthorized embedding
- Customer data encryption: PII (email, phone) encrypted at rest using AES-256
- Rate limiting: 30 messages per minute per conversation, 5 new conversations per minute
  per IP
- Input sanitization: Strip HTML, limit message length to 2000 characters
- Refund authorization: Refunds require a valid order ID that belongs to the customer's
  email. No cross-account refunds
- Audit logging: Every tool use (especially refund processing) logged with timestamp,
  conversation ID, and parameters
- GDPR: Endpoint for data export and deletion per customer email

---

## Project 3: Coding Agent

**Difficulty:** Advanced
**Estimated Development Time:** 25-30 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 5 (Tools), 6 (Memory), 7 (Architectures -- Plan-and-Execute, Reflection), 11 (Evaluation), 12 (Observability), 13 (Security), 14 (Production)

### 3.1 Overview

Build a coding agent that can read codebases, understand project structure, generate code,
write tests, review pull requests, and debug issues. The agent uses a sandboxed code
execution environment to run and validate its own output. Think of this as building a
simplified version of Cursor or GitHub Copilot Workspace.

This is the most technically challenging project in this module. It requires deep
integration with file systems, code execution, and version control, plus the ability
to self-correct through reflection.

### 3.2 Learning Objectives

- Build file system tools for code reading, writing, and navigation
- Implement a sandboxed code execution environment (Docker-based)
- Create a plan-and-execute architecture for multi-file code changes
- Implement the reflection pattern for code self-review and correction
- Build a code context window manager (fitting relevant code into LLM context)
- Handle large codebases that exceed LLM context limits

### 3.3 Functional Requirements

1. **Codebase Understanding:**
   - Index a project directory (file tree, imports, exports, function signatures)
   - Answer questions about the codebase ("Where is authentication handled?")
   - Generate codebase summaries and dependency graphs

2. **Code Generation:**
   - Generate new files from natural language descriptions
   - Modify existing files based on instructions
   - Generate code that follows the project's existing patterns and style
   - Multi-file changes with dependency awareness

3. **Test Generation:**
   - Generate unit tests for existing functions
   - Generate integration tests for API endpoints
   - Ensure tests actually pass by running them in the sandbox

4. **PR Review:**
   - Accept a diff or list of changed files
   - Identify bugs, security issues, performance problems, and style violations
   - Suggest specific fixes with code snippets
   - Severity classification per issue (critical, warning, suggestion)

5. **Debugging:**
   - Accept an error message or failing test
   - Analyze relevant code and identify the root cause
   - Generate and validate a fix
   - Explain the bug and the fix in plain English

6. **Code Execution Sandbox:**
   - Run code in an isolated Docker container
   - Support Node.js/TypeScript and Python
   - Capture stdout, stderr, and exit code
   - Timeout after 30 seconds
   - No network access from sandbox, no file system access outside project

### 3.4 Non-Functional Requirements

- Index a 10,000-file codebase in under 60 seconds
- Generate code responses in under 15 seconds
- Sandbox execution timeout: 30 seconds
- Support codebases up to 500MB
- No data persistence of user code beyond the session (security)

### 3.5 System Architecture

```
+------------------------------------------------------------------+
|                      Client (React + Monaco)                      |
|  [Chat Panel] [Code Editor] [File Explorer] [Terminal Output]    |
+------------------------------|-----------------------------------+
                               | REST + WebSocket
+------------------------------|-----------------------------------+
|                     API Server (Express)                         |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|  +--v--------+  +--v-------+  +--v------+  +--v---------+       |
|  | Task      |  | Code     |  | Review  |  | Debug      |       |
|  | Planner   |  | Generator|  | Engine  |  | Engine     |       |
|  +-----|-----+  +-----|----+  +----^----+  +-----^------+       |
|        |              |            |             |                |
|  +-----|--------------|------------|-------------|------+         |
|  |                Agent Orchestrator                   |         |
|  |  (Plan-and-Execute + Reflection Loop)               |         |
|  +------|-------------|------------|-------------------+         |
|         |             |            |                             |
|  +------v------+ +----v-----+ +---v----------+                  |
|  | File System | | Sandbox  | | Code Index   |                  |
|  | Tools       | | Manager  | | (AST + Embed)|                  |
|  | - read      | | (Docker) | | - tree-sitter|                  |
|  | - write     | | - run    | | - embeddings |                  |
|  | - search    | | - test   | | - search     |                  |
|  | - navigate  | | - lint   | +------|-------+                  |
|  +-------------+ +----------+        |                           |
|                                +-----v------+                    |
|                                | Vector DB   |                    |
|                                | (code chunks|                    |
|                                |  + summaries|                    |
|                                +-------------+                    |
+------------------------------------------------------------------+
```

### 3.6 Folder Structure

```
coding-agent/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- ChatPanel.tsx
|   |   |   +-- CodeEditor.tsx           # Monaco editor integration
|   |   |   +-- FileExplorer.tsx
|   |   |   +-- TerminalOutput.tsx
|   |   |   +-- DiffViewer.tsx
|   |   |   +-- ReviewPanel.tsx
|   |   +-- hooks/
|   |   |   +-- useAgent.ts
|   |   |   +-- useFileSystem.ts
|   |   +-- pages/
|   |   |   +-- WorkspacePage.tsx
|   |   +-- services/
|   |   |   +-- api.ts
|   |   |   +-- websocket.ts
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- agent/
|   |   |   +-- orchestrator.ts          # Main agent loop
|   |   |   +-- planner.ts              # Plan-and-execute for multi-step tasks
|   |   |   +-- generator.ts            # Code generation with context
|   |   |   +-- reviewer.ts             # PR review logic
|   |   |   +-- debugger.ts             # Debug analysis engine
|   |   |   +-- reflector.ts            # Self-review and correction
|   |   |   +-- context-manager.ts      # Manages what code fits in context
|   |   |   +-- prompts/
|   |   |   |   +-- planner.prompt.ts
|   |   |   |   +-- generator.prompt.ts
|   |   |   |   +-- reviewer.prompt.ts
|   |   |   |   +-- debugger.prompt.ts
|   |   |   |   +-- reflector.prompt.ts
|   |   +-- tools/
|   |   |   +-- file-read.ts
|   |   |   +-- file-write.ts
|   |   |   +-- file-search.ts          # Grep-like search across project
|   |   |   +-- directory-list.ts
|   |   |   +-- code-search.ts          # Semantic code search via embeddings
|   |   |   +-- sandbox-execute.ts      # Run code in Docker
|   |   |   +-- test-runner.ts          # Run tests in sandbox
|   |   |   +-- lint-runner.ts          # Run linter in sandbox
|   |   +-- indexer/
|   |   |   +-- project-indexer.ts      # Indexes entire project
|   |   |   +-- ast-parser.ts           # Tree-sitter for code structure
|   |   |   +-- code-chunker.ts         # Smart code chunking
|   |   |   +-- embedding-generator.ts  # Code embeddings
|   |   |   +-- dependency-graph.ts     # Import/export analysis
|   |   +-- sandbox/
|   |   |   +-- docker-manager.ts       # Container lifecycle management
|   |   |   +-- execution-engine.ts     # Run code safely
|   |   |   +-- resource-limiter.ts     # CPU, memory, time limits
|   |   +-- services/
|   |   |   +-- workspace.service.ts    # Project/workspace management
|   |   |   +-- session.service.ts      # User session management
|   |   +-- models/
|   |   |   +-- workspace.model.ts
|   |   |   +-- session.model.ts
|   |   |   +-- code-index.model.ts
|   |   +-- routes/
|   |   |   +-- agent.routes.ts
|   |   |   +-- workspace.routes.ts
|   |   |   +-- files.routes.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- workspace-guard.ts      # Ensures user can only access their workspace
|   |   +-- websocket/
|   |   |   +-- agent.ws.ts
|   +-- sandbox-images/
|   |   +-- node/
|   |   |   +-- Dockerfile              # Node.js sandbox image
|   |   +-- python/
|   |   |   +-- Dockerfile              # Python sandbox image
|   +-- tests/
|   |   +-- agent/
|   |   |   +-- planner.test.ts
|   |   |   +-- reflector.test.ts
|   |   +-- sandbox/
|   |   |   +-- execution.test.ts
|   |   +-- integration/
|   |   |   +-- code-generation.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 3.7 Database Design

```javascript
// workspace.model.ts
const WorkspaceSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:            { type: String, required: true },
  path:            String,                        // Path on server filesystem
  language:        { type: String, enum: ['javascript', 'typescript', 'python', 'mixed'] },
  framework:       String,                        // e.g., 'express', 'react', 'fastapi'
  indexStatus:     { type: String, enum: ['pending', 'indexing', 'ready', 'failed'],
                     default: 'pending' },
  index:           {
    totalFiles:     Number,
    totalFunctions: Number,
    totalLines:     Number,
    lastIndexedAt:  Date,
    fileTree:       Schema.Types.Mixed,           // JSON tree structure
    dependencies:   Schema.Types.Mixed            // package.json / requirements.txt parsed
  },
  sandboxConfig:   {
    runtime:       { type: String, default: 'node:20-alpine' },
    timeout:       { type: Number, default: 30000 },
    memoryLimit:   { type: String, default: '256m' },
    cpuLimit:      { type: String, default: '0.5' }
  }
}, { timestamps: true });

// session.model.ts
const CodingSessionSchema = new Schema({
  workspaceId:     { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type:            { type: String, enum: ['generate', 'review', 'debug', 'test', 'chat'] },
  messages:        [{
    role:          { type: String, enum: ['user', 'agent', 'system'] },
    content:       String,
    codeChanges:   [{
      file:        String,
      action:      { type: String, enum: ['create', 'modify', 'delete'] },
      diff:        String,
      before:      String,
      after:       String
    }],
    toolCalls:     [{
      tool:        String,
      input:       Schema.Types.Mixed,
      output:      Schema.Types.Mixed,
      durationMs:  Number
    }],
    reflections:   [{
      issue:       String,
      severity:    String,
      fix:         String,
      iteration:   Number
    }],
    timestamp:     { type: Date, default: Date.now }
  }],
  plan:            {
    steps:         [{ description: String, status: String, files: [String] }],
    currentStep:   Number
  },
  metrics:         {
    totalTokens:   Number,
    totalCostUSD:  Number,
    sandboxRuns:   Number,
    testsRun:      Number,
    testsPassed:   Number
  }
}, { timestamps: true });

// code-index.model.ts
const CodeIndexSchema = new Schema({
  workspaceId:     { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
  filePath:        { type: String, required: true },
  language:        String,
  functions:       [{
    name:          String,
    signature:     String,
    startLine:     Number,
    endLine:       Number,
    docstring:     String,
    complexity:    Number                         // cyclomatic complexity
  }],
  classes:         [{
    name:          String,
    methods:       [String],
    startLine:     Number,
    endLine:       Number
  }],
  imports:         [String],
  exports:         [String],
  vectorId:        String,                        // Reference to embedding in vector DB
  summary:         String,                        // LLM-generated file summary
  lastModified:    Date
});

CodeIndexSchema.index({ workspaceId: 1, filePath: 1 }, { unique: true });
```

### 3.8 API Design

```
# Workspace Management
POST   /api/workspaces                       Create workspace (upload project)
  Body: FormData (zip file) or { gitUrl }
  Response: { workspaceId, indexStatus }

GET    /api/workspaces/:id                   Get workspace info + file tree
GET    /api/workspaces/:id/files/:path       Read a file
PUT    /api/workspaces/:id/files/:path       Write/update a file
GET    /api/workspaces/:id/search            Search code
  Query: { query, type: 'text' | 'semantic' }

# Agent Interactions
POST   /api/workspaces/:id/agent/chat        Send a message to the coding agent
  Body: { message, type: 'generate' | 'review' | 'debug' | 'test' | 'chat' }
  Response: { reply, codeChanges?, plan? }

POST   /api/workspaces/:id/agent/review      Submit files for PR review
  Body: { files: [{ path, diff }] }
  Response: { issues: [{ file, line, severity, message, suggestedFix }] }

POST   /api/workspaces/:id/agent/debug       Submit an error for debugging
  Body: { error, stackTrace?, testFile? }
  Response: { rootCause, fix, explanation }

POST   /api/workspaces/:id/agent/test        Generate tests for files
  Body: { files: [string], testFramework?: string }
  Response: { testFiles: [{ path, content }], runResult }

# Sandbox
POST   /api/workspaces/:id/sandbox/run       Execute code in sandbox
  Body: { command, timeout? }
  Response: { stdout, stderr, exitCode, durationMs }

# Sessions
GET    /api/sessions                         List coding sessions
GET    /api/sessions/:id                     Get session with full history

WS     /ws/agent/:workspaceId                Real-time agent interaction
```

### 3.9 Key Implementation Details

**Plan-and-Execute for Multi-File Changes (Module 7):**

When the user asks for a feature that spans multiple files, the planner creates a step-by-step
plan with file dependencies.

```javascript
// planner.ts
async function planCodeChange(request: string, workspace: Workspace): Promise<Plan> {
  // Gather context: file tree, relevant files via semantic search
  const relevantFiles = await codeSearch.findRelevant(request, workspace.id, 10);
  const fileTree = workspace.index.fileTree;
  
  const plan = await llm.generateStructured(`
    You are a senior developer planning a code change.
    
    Request: ${request}
    
    Project structure:
    ${JSON.stringify(fileTree, null, 2)}
    
    Relevant files:
    ${relevantFiles.map(f => `${f.path}:\n${f.summary}`).join('\n\n')}
    
    Create a step-by-step plan. Each step should:
    1. Describe the change in one sentence
    2. List which files need to be read for context
    3. List which files will be created or modified
    4. Note dependencies on previous steps
    
    Return JSON: { steps: [{ description, readFiles, writeFiles, dependencies }] }
  `, PlanSchema);
  
  return plan;
}
```

**Reflection Loop (Module 7):**

After generating code, the agent reviews its own output. If it finds issues, it corrects
them. This loops up to 3 times.

```javascript
// reflector.ts
async function reflectAndCorrect(
  generatedCode: string,
  originalRequest: string,
  maxIterations: number = 3
): Promise<{ code: string; reflections: Reflection[] }> {
  let currentCode = generatedCode;
  const reflections: Reflection[] = [];
  
  for (let i = 0; i < maxIterations; i++) {
    const review = await llm.generate(`
      Review this code for correctness, edge cases, and style:
      
      Original request: ${originalRequest}
      Generated code:
      \`\`\`
      ${currentCode}
      \`\`\`
      
      Check for:
      1. Logic errors or bugs
      2. Missing error handling
      3. Edge cases not covered
      4. Security vulnerabilities
      5. Performance issues
      
      If the code is correct and complete, return: { issues: [] }
      Otherwise: { issues: [{ description, severity, suggestedFix }] }
    `);
    
    if (review.issues.length === 0) break;
    
    reflections.push(...review.issues.map(i => ({ ...i, iteration: i + 1 })));
    
    // Apply fixes
    currentCode = await llm.generate(`
      Apply these fixes to the code:
      ${JSON.stringify(review.issues)}
      
      Current code:
      \`\`\`
      ${currentCode}
      \`\`\`
      
      Return only the corrected code.
    `);
    
    // Optionally run in sandbox to validate
    const result = await sandbox.execute(currentCode);
    if (result.exitCode !== 0) {
      reflections.push({ 
        description: `Runtime error: ${result.stderr}`, 
        severity: 'critical', 
        iteration: i + 1 
      });
    }
  }
  
  return { code: currentCode, reflections };
}
```

**Context Window Management:**

Large codebases cannot fit in a single LLM context. The context manager uses a combination
of semantic search (find relevant code chunks) and dependency analysis (include imported
modules) to build the most useful context window for each request.

**Sandbox Security (Module 13):**

The Docker sandbox has no network access, limited CPU and memory, and a 30-second timeout.
The workspace directory is mounted read-only for code reading. A temporary directory is
mounted for code execution output. Containers are destroyed after each execution.

### 3.10 Deployment Strategy

- **Server:** VPS with Docker (needs Docker-in-Docker or sibling containers for sandbox)
- **Recommended:** DigitalOcean Droplet with 4 vCPUs, 8GB RAM ($48/mo) to handle sandbox
  containers alongside the API server
- **Alternative:** Use a managed container runtime (AWS ECS, Google Cloud Run) for the
  sandbox, keeping the API server on a smaller instance
- **Storage:** Local SSD for workspace files (low latency for file I/O)
- **Not suitable for serverless:** Sandbox execution requires persistent Docker daemon

### 3.11 Scaling Strategy

- **Sandbox pool:** Pre-warm a pool of Docker containers to reduce cold start time
  from 3-5 seconds to < 500ms
- **Workspace isolation:** Each user gets their own workspace directory. At scale,
  move workspaces to S3 with local SSD cache
- **LLM request batching:** Batch independent code analysis tasks (e.g., reviewing
  multiple files) into parallel LLM calls
- **Horizontal scaling:** API servers scale independently of sandbox workers. Use a
  queue (BullMQ) to distribute sandbox execution across a pool of Docker hosts

### 3.12 Monitoring Strategy

- **Sandbox metrics:** Container creation time, execution duration, memory usage,
  timeout rate, failure rate
- **Code quality metrics:** Tests generated vs. tests passing, reflection iteration
  count, fix success rate
- **LLM tracing:** Track context window usage (% of context filled), token efficiency
  (tokens per useful line of code generated)
- **Alerts:** Sandbox timeout rate exceeds 20%, container pool exhausted, disk space
  below 10GB

### 3.13 Security Considerations

- **Sandbox isolation is critical.** User code runs in containers with:
  - No network access (`--network none`)
  - Read-only root filesystem
  - Limited memory (256MB) and CPU (0.5 cores)
  - No capability escalation (`--no-new-privileges`)
  - Timeout kill after 30 seconds
- **Never execute user code on the host machine.** Always in a container.
- **Workspace isolation:** Users cannot access each other's workspaces. Path traversal
  prevention on all file operations.
- **Code in LLM prompts:** Scrub secrets (API keys, passwords) from code before
  sending to LLM. Use a regex scanner for common secret patterns.
- **Rate limiting:** 10 sandbox executions per minute per user, 100 agent messages
  per hour per user.

---

## Project 4: Personal Assistant Agent

**Difficulty:** Intermediate
**Estimated Development Time:** 20-25 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 5 (Tools), 6 (Memory), 7 (Architectures), 9 (MCP), 12 (Observability), 14 (Production), 15 (Deployment)

### 4.1 Overview

Build a multi-modal personal assistant agent that manages your calendar, email, tasks,
notes, and web search through a unified chat interface. The agent uses MCP (Model Context
Protocol) for standardized tool access, maintains persistent memory across sessions, and
can schedule automated actions. This is your Jarvis -- a single agent that handles your
digital life.

### 4.2 Learning Objectives

- Implement MCP server and client for standardized tool integration
- Build a multi-tool agent that selects the right tool for each request
- Implement persistent memory with both short-term (conversation) and long-term
  (user preferences, past actions) storage
- Create a scheduling system for recurring and delayed actions
- Handle authentication flows for third-party services (Google, Microsoft)
- Build a responsive chat interface with rich content display

### 4.3 Functional Requirements

1. **Calendar Management (via MCP):**
   - View upcoming events
   - Create, update, and delete events
   - Find available time slots
   - Schedule meetings with conflict detection
   - Daily agenda briefing

2. **Email Management (via MCP):**
   - Read and summarize unread emails
   - Draft and send emails (with user confirmation)
   - Search emails by sender, subject, or content
   - Categorize and prioritize inbox
   - Smart reply suggestions

3. **Task Management:**
   - Create, update, and complete tasks
   - Set priorities and due dates
   - Organize tasks into projects
   - Daily task summaries and reminders
   - Natural language due dates ("next Tuesday", "end of week")

4. **Notes:**
   - Create and search notes
   - Tag-based organization
   - Link notes to calendar events or tasks
   - Quick capture from conversations

5. **Web Search:**
   - Search the web for real-time information
   - Summarize search results
   - Save interesting findings to notes

6. **Memory and Preferences:**
   - Remember user preferences ("I prefer meetings in the morning")
   - Learn from past interactions ("Last time you asked about X, you wanted Y")
   - Proactive suggestions based on patterns

7. **Scheduling:**
   - "Remind me to X at Y time"
   - "Every Monday morning, send me a weekly summary"
   - Automated daily briefing at configured time

### 4.4 Non-Functional Requirements

- Response time < 3 seconds for simple queries, < 10 seconds for complex operations
- Support offline mode for tasks and notes (sync when online)
- OAuth 2.0 authentication for Google and Microsoft services
- Encrypted storage for user tokens and personal data
- Mobile-responsive interface

### 4.5 System Architecture

```
+------------------------------------------------------------------+
|                    Client (React / Next.js)                       |
|  [Chat] [Calendar View] [Task Board] [Notes] [Settings]         |
+------------------------------|-----------------------------------+
                               | REST + WebSocket
+------------------------------|-----------------------------------+
|                     API Server (Express)                         |
|  Auth | Rate Limit | Session Management                         |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|  +--v--------+  +--v-------+  +--v------+  +--v---------+       |
|  | Agent     |  | Scheduler|  | Memory  |  | Auth       |       |
|  | Core      |  | (Cron +  |  | Manager |  | Service    |       |
|  | (Multi-   |  | BullMQ)  |  +----|----+  | (OAuth)    |       |
|  |  Tool)    |  +----------+       |       +-----+------+       |
|  +-----|-----+                     |             |               |
|        |                     +-----v------+ +----v------+        |
|  +-----|-----+               | MongoDB    | | Redis     |        |
|  | MCP Client|               | - memory   | | - sessions|        |
|  +-----|-----+               | - tasks    | | - cache   |        |
|        |                     | - notes    | | - tokens  |        |
|  +-----|-----+               +------------+ +-----------+        |
|  | MCP Servers|                                                  |
|  | +--------+|  +----------+                                     |
|  | |Calendar|| |Google API |                                     |
|  | +--------+|  +----------+                                     |
|  | +--------+|  +----------+                                     |
|  | |Email   || |MS Graph   |                                     |
|  | +--------+|  +----------+                                     |
|  | +--------+|  +----------+                                     |
|  | |Search  || |Tavily API |                                     |
|  | +--------+|  +----------+                                     |
|  | +--------+|                                                   |
|  | |Tasks   ||                                                   |
|  | +--------+|                                                   |
|  | +--------+|                                                   |
|  | |Notes   ||                                                   |
|  +-+--------++                                                   |
+------------------------------------------------------------------+
```

### 4.6 Folder Structure

```
personal-assistant/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- Chat.tsx
|   |   |   +-- CalendarView.tsx
|   |   |   +-- TaskBoard.tsx
|   |   |   +-- NoteEditor.tsx
|   |   |   +-- DailyBriefing.tsx
|   |   |   +-- SettingsPanel.tsx
|   |   |   +-- RichMessageDisplay.tsx
|   |   +-- pages/
|   |   |   +-- Dashboard.tsx
|   |   |   +-- CalendarPage.tsx
|   |   |   +-- TasksPage.tsx
|   |   |   +-- NotesPage.tsx
|   |   |   +-- SettingsPage.tsx
|   |   +-- hooks/
|   |   |   +-- useAgent.ts
|   |   |   +-- useCalendar.ts
|   |   |   +-- useTasks.ts
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- agent/
|   |   |   +-- agent-core.ts            # Multi-tool agent orchestrator
|   |   |   +-- tool-selector.ts         # Decides which tool(s) to use
|   |   |   +-- response-formatter.ts    # Formats rich responses
|   |   |   +-- prompts/
|   |   |   |   +-- system.prompt.ts
|   |   |   |   +-- tool-selection.prompt.ts
|   |   +-- mcp/
|   |   |   +-- client.ts               # MCP client implementation
|   |   |   +-- servers/
|   |   |   |   +-- calendar.server.ts   # MCP server for calendar
|   |   |   |   +-- email.server.ts      # MCP server for email
|   |   |   |   +-- tasks.server.ts      # MCP server for tasks
|   |   |   |   +-- notes.server.ts      # MCP server for notes
|   |   |   |   +-- search.server.ts     # MCP server for web search
|   |   |   +-- types.ts                 # MCP type definitions
|   |   +-- memory/
|   |   |   +-- short-term.ts            # Conversation memory
|   |   |   +-- long-term.ts             # User preferences, past actions
|   |   |   +-- memory-manager.ts        # Decides what to remember
|   |   +-- scheduler/
|   |   |   +-- scheduler.service.ts     # Cron + delayed jobs
|   |   |   +-- briefing-generator.ts    # Daily briefing logic
|   |   |   +-- reminder.service.ts      # Reminder delivery
|   |   +-- services/
|   |   |   +-- auth.service.ts          # OAuth flow management
|   |   |   +-- google.service.ts        # Google API wrapper
|   |   |   +-- microsoft.service.ts     # Microsoft Graph wrapper
|   |   +-- models/
|   |   |   +-- user.model.ts
|   |   |   +-- task.model.ts
|   |   |   +-- note.model.ts
|   |   |   +-- memory.model.ts
|   |   |   +-- scheduled-job.model.ts
|   |   +-- routes/
|   |   |   +-- agent.routes.ts
|   |   |   +-- auth.routes.ts
|   |   |   +-- tasks.routes.ts
|   |   |   +-- notes.routes.ts
|   |   |   +-- settings.routes.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- rate-limiter.ts
|   +-- tests/
|   |   +-- mcp/
|   |   |   +-- calendar.test.ts
|   |   |   +-- tasks.test.ts
|   |   +-- agent/
|   |   |   +-- tool-selector.test.ts
|   |   +-- integration/
|   |   |   +-- assistant-flow.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 4.7 Database Design

```javascript
// user.model.ts
const UserSchema = new Schema({
  email:           { type: String, required: true, unique: true },
  name:            String,
  preferences:     {
    timezone:      { type: String, default: 'UTC' },
    briefingTime:  { type: String, default: '08:00' },
    preferredMeetingTimes: { start: String, end: String },
    language:      { type: String, default: 'en' },
    theme:         { type: String, default: 'light' }
  },
  integrations:    {
    google:        {
      connected:   { type: Boolean, default: false },
      accessToken: String,                        // encrypted
      refreshToken: String,                       // encrypted
      expiresAt:   Date,
      scopes:      [String]
    },
    microsoft:     {
      connected:   { type: Boolean, default: false },
      accessToken: String,
      refreshToken: String,
      expiresAt:   Date,
      scopes:      [String]
    }
  }
}, { timestamps: true });

// task.model.ts
const TaskSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title:           { type: String, required: true },
  description:     String,
  status:          { type: String, enum: ['todo', 'in_progress', 'done', 'cancelled'],
                     default: 'todo' },
  priority:        { type: String, enum: ['low', 'medium', 'high', 'urgent'],
                     default: 'medium' },
  dueDate:         Date,
  project:         String,
  tags:            [String],
  linkedCalendarEvent: String,                    // Calendar event ID
  linkedNotes:     [{ type: Schema.Types.ObjectId, ref: 'Note' }],
  createdVia:      { type: String, enum: ['chat', 'ui', 'scheduled'], default: 'chat' },
  completedAt:     Date
}, { timestamps: true });

TaskSchema.index({ userId: 1, status: 1, dueDate: 1 });

// note.model.ts
const NoteSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title:           String,
  content:         { type: String, required: true },
  tags:            [String],
  source:          { type: String, enum: ['chat', 'ui', 'web_search', 'email'] },
  linkedTasks:     [{ type: Schema.Types.ObjectId, ref: 'Task' }],
  vectorId:        String                         // For semantic search
}, { timestamps: true });

// memory.model.ts
const MemorySchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type:            { type: String, enum: ['preference', 'fact', 'pattern', 'context'] },
  content:         { type: String, required: true },
  importance:      { type: Number, min: 0, max: 1, default: 0.5 },
  accessCount:     { type: Number, default: 0 },
  lastAccessedAt:  Date,
  expiresAt:       Date,                          // null = never expires
  vectorId:        String
}, { timestamps: true });

MemorySchema.index({ userId: 1, type: 1, importance: -1 });

// scheduled-job.model.ts
const ScheduledJobSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type:            { type: String, enum: ['reminder', 'briefing', 'recurring_task',
                     'custom'] },
  description:     String,
  schedule:        {
    type:          { type: String, enum: ['once', 'recurring'] },
    cronExpression: String,                       // For recurring
    executeAt:     Date,                          // For one-time
    timezone:      String
  },
  action:          {
    type:          { type: String, enum: ['send_message', 'create_task', 'send_email',
                     'generate_briefing'] },
    payload:       Schema.Types.Mixed
  },
  status:          { type: String, enum: ['active', 'paused', 'completed', 'failed'],
                     default: 'active' },
  lastRunAt:       Date,
  nextRunAt:       Date,
  runCount:        { type: Number, default: 0 }
}, { timestamps: true });
```

### 4.8 API Design

```
# Authentication
GET    /api/auth/google                      Initiate Google OAuth flow
GET    /api/auth/google/callback             Google OAuth callback
GET    /api/auth/microsoft                   Initiate Microsoft OAuth flow
GET    /api/auth/microsoft/callback          Microsoft OAuth callback
GET    /api/auth/status                      Check which integrations are connected

# Agent
POST   /api/agent/chat                       Send message to assistant
  Body: { message, context? }
  Response: { reply, actions?, richContent? }

# Tasks
GET    /api/tasks                            List tasks
  Query: { status, priority, project, dueDate, page, limit }
POST   /api/tasks                            Create task
PUT    /api/tasks/:id                        Update task
DELETE /api/tasks/:id                        Delete task
GET    /api/tasks/summary                    Get task summary (due today, overdue, etc.)

# Notes
GET    /api/notes                            List notes
  Query: { tags, search, page, limit }
POST   /api/notes                            Create note
PUT    /api/notes/:id                        Update note
DELETE /api/notes/:id                        Delete note
POST   /api/notes/search                     Semantic search
  Body: { query }

# Scheduled Jobs
GET    /api/schedules                        List scheduled jobs
POST   /api/schedules                        Create scheduled job
PUT    /api/schedules/:id                    Update scheduled job
DELETE /api/schedules/:id                    Delete scheduled job

# Settings
GET    /api/settings                         Get user settings
PUT    /api/settings                         Update settings

WS     /ws/assistant                         Real-time chat connection
```

### 4.9 Key Implementation Details

**MCP Integration (Module 9):**

Each integration (calendar, email, tasks, notes, search) is implemented as an MCP server.
The agent uses an MCP client to discover available tools and call them.

```javascript
// calendar.server.ts -- MCP server for Google Calendar
import { McpServer } from '@modelcontextprotocol/sdk/server';

const calendarServer = new McpServer({
  name: 'calendar',
  version: '1.0.0'
});

calendarServer.tool(
  'calendar_list_events',
  'List calendar events for a date range',
  {
    startDate: { type: 'string', description: 'ISO date string' },
    endDate:   { type: 'string', description: 'ISO date string' },
    calendarId: { type: 'string', description: 'Calendar ID', optional: true }
  },
  async ({ startDate, endDate, calendarId }) => {
    const events = await googleCalendar.listEvents(startDate, endDate, calendarId);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(events, null, 2)
      }]
    };
  }
);

calendarServer.tool(
  'calendar_create_event',
  'Create a new calendar event',
  {
    title:     { type: 'string', required: true },
    startTime: { type: 'string', required: true },
    endTime:   { type: 'string', required: true },
    attendees: { type: 'array', items: { type: 'string' }, optional: true },
    location:  { type: 'string', optional: true },
    description: { type: 'string', optional: true }
  },
  async (params) => {
    const event = await googleCalendar.createEvent(params);
    return {
      content: [{ type: 'text', text: `Event created: ${event.htmlLink}` }]
    };
  }
);

// Additional tools: update_event, delete_event, find_free_slots
```

**Memory Manager (Module 6):**

The memory manager decides what to remember from each conversation. Explicit preferences
("I prefer morning meetings") are always stored. Implicit patterns (the user always asks
about tasks before calendar) are detected over time.

**Scheduler (Module 14):**

Uses node-cron for recurring jobs and BullMQ for delayed one-time jobs. The daily briefing
job runs at the user's configured time and generates a summary of today's events, overdue
tasks, and important emails.

### 4.10 Deployment Strategy

- **Full stack on Railway:** Express API, React client, MongoDB, Redis all on Railway
  for simple deployment
- **Alternative:** Vercel for frontend, Railway for API, MongoDB Atlas, Upstash Redis
- **OAuth redirect URIs** must match your deployment domain exactly
- **Cron jobs:** Railway supports cron services, or use the BullMQ scheduler within the
  API server process

### 4.11 Scaling Strategy

- **Single user focus:** This is a personal assistant, so scaling means supporting
  many individual users, not high concurrency per user
- **Stateless API:** OAuth tokens in encrypted Redis, conversation state in MongoDB
- **MCP server pooling:** Keep MCP server connections alive per user session to avoid
  reconnection overhead
- **LLM caching:** Cache tool discovery responses and common query patterns

### 4.12 Monitoring Strategy

- **User activity:** Messages per day, tools used, task completion rate
- **Integration health:** OAuth token refresh success rate, API call failure rate per
  integration
- **Scheduler reliability:** Job execution success rate, missed schedule rate
- **Cost tracking:** LLM cost per user per day (target: < $0.10/user/day)

### 4.13 Security Considerations

- **OAuth tokens:** Encrypted at rest (AES-256-GCM). Never sent to LLM prompts.
  Refresh token rotation enabled.
- **MCP server isolation:** Each MCP server runs with only the permissions it needs.
  Calendar server cannot access email tokens.
- **Confirmation for sensitive actions:** Sending emails, deleting events, and modifying
  tasks require explicit user confirmation before execution.
- **Token refresh:** Background job refreshes OAuth tokens before expiry.
  If refresh fails, notify user to re-authenticate.
- **No email content in logs:** Email bodies and subjects are never written to
  application logs.

---

## Project 5: Multi-Agent Startup Copilot

**Difficulty:** Advanced
**Estimated Development Time:** 25-30 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 6 (Memory), 7 (Architectures -- Supervisor), 8 (Multi-Agent Systems), 12 (Observability), 14 (Production)

### 5.1 Overview

Build a multi-agent system where a team of specialized AI agents (CEO, Product Manager,
Engineer, Marketer, Sales Lead) collaborates on startup tasks. The CEO agent acts as a
supervisor, delegating tasks to specialists and synthesizing their outputs. The system
handles complex workflows like market research, product specification, technical
architecture design, and go-to-market strategy -- with agents debating, iterating, and
building on each other's work.

This project demonstrates the supervisor pattern and hierarchical agent architecture.
It is the most architecturally complex project in this module.

### 5.2 Learning Objectives

- Implement the supervisor pattern with a CEO agent that delegates and coordinates
- Build specialized agents with distinct personas, tools, and knowledge domains
- Create a shared memory system where agents can read each other's outputs
- Implement structured debate and iteration between agents
- Handle agent disagreements and convergence
- Build a visualization of agent collaboration in real time

### 5.3 Functional Requirements

1. **Agent Team:**
   - **CEO Agent (Supervisor):** Receives user requests, creates execution plans,
     delegates to specialists, synthesizes final outputs, resolves disagreements
   - **Product Agent:** Market research, user personas, feature prioritization,
     product specs, competitive analysis
   - **Engineering Agent:** Technical architecture, technology selection, effort
     estimation, system design, API design
   - **Marketing Agent:** Go-to-market strategy, messaging, content plans,
     channel selection, brand positioning
   - **Sales Agent:** Target customer profiles, pricing strategy, sales playbook,
     objection handling, pipeline design

2. **Workflows:**
   - Market Research: Product + Marketing agents collaborate, CEO synthesizes
   - Product Spec: Product + Engineering agents collaborate
   - Go-to-Market: Marketing + Sales agents, with Product input
   - Full Business Plan: All agents contribute, CEO orchestrates
   - Technical Architecture: Engineering agent leads, Product provides requirements

3. **Collaboration Features:**
   - Agents can request information from other agents
   - Agents can challenge each other's conclusions (structured debate)
   - CEO resolves conflicting recommendations
   - All agent outputs stored in shared workspace
   - Iteration: agents refine their work based on feedback from other agents

4. **User Interface:**
   - Chat with the CEO agent (entry point for all requests)
   - Workspace view: see all agent outputs organized by topic
   - Collaboration timeline: watch agents work in real time
   - Agent detail view: see individual agent's reasoning and sources
   - Export workspace as a document (PDF/Markdown)

5. **Shared Memory/Workspace:**
   - Structured workspace with sections (Market, Product, Tech, Marketing, Sales)
   - Agents read from and write to shared workspace
   - Version history for each workspace section
   - Cross-referencing between sections

### 5.4 Non-Functional Requirements

- Complete a full business plan workflow in under 10 minutes
- Support concurrent execution of independent agent tasks
- Keep total LLM cost under $2 per full business plan
- Visualize agent collaboration with < 1 second latency on updates
- Handle graceful degradation if one agent's LLM call fails

### 5.5 System Architecture

```
+------------------------------------------------------------------+
|                      Client (React)                               |
|  [CEO Chat] [Workspace View] [Timeline] [Agent Cards] [Export]   |
+------------------------------|-----------------------------------+
                               | WebSocket + REST
+------------------------------|-----------------------------------+
|                     API Server (Express)                         |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|  +--v-----------+                                                |
|  | Supervisor   |  (CEO Agent)                                   |
|  | - Plan       |                                                |
|  | - Delegate   |                                                |
|  | - Synthesize |                                                |
|  | - Resolve    |                                                |
|  +--|----|---|----|--+                                           |
|     |    |   |    |                                              |
|  +--v-+  v  v  +-v--+  +------+                                 |
|  |Prod| |Eng| |Mktg|  |Sales |                                  |
|  |Agt | |Agt| |Agt |  |Agent |                                  |
|  +-|--+ +-|-+ +-|--+  +--|---+                                  |
|    |      |     |         |                                      |
|  +-v------v-----v---------v--+                                   |
|  |    Shared Workspace       |   +-----------+                   |
|  |    (MongoDB + Redis)      |   | Message   |                   |
|  |  +--------+ +--------+   |   | Bus       |                   |
|  |  | Market | | Product|   |   | (Redis    |                   |
|  |  | Section| | Section|   |   |  Pub/Sub) |                   |
|  |  +--------+ +--------+   |   +-----------+                   |
|  |  +--------+ +--------+   |                                   |
|  |  | Tech   | | GTM    |   |   +-----------+                   |
|  |  | Section| | Section|   |   | Event     |                   |
|  |  +--------+ +--------+   |   | Store     |                   |
|  |  +--------+              |   | (Timeline)|                   |
|  |  | Sales  |              |   +-----------+                   |
|  |  | Section|              |                                   |
|  |  +--------+              |                                   |
|  +---------------------------+                                   |
+------------------------------------------------------------------+
```

### 5.6 Folder Structure

```
startup-copilot/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- CEOChat.tsx
|   |   |   +-- WorkspaceView.tsx
|   |   |   +-- CollaborationTimeline.tsx
|   |   |   +-- AgentCard.tsx
|   |   |   +-- SectionEditor.tsx
|   |   |   +-- DebateView.tsx
|   |   |   +-- ExportPanel.tsx
|   |   +-- pages/
|   |   |   +-- DashboardPage.tsx
|   |   |   +-- WorkspacePage.tsx
|   |   |   +-- TimelinePage.tsx
|   |   +-- hooks/
|   |   |   +-- useAgentStream.ts
|   |   |   +-- useWorkspace.ts
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- agents/
|   |   |   +-- supervisor.ts            # CEO agent -- orchestrates everything
|   |   |   +-- product-agent.ts
|   |   |   +-- engineering-agent.ts
|   |   |   +-- marketing-agent.ts
|   |   |   +-- sales-agent.ts
|   |   |   +-- base-agent.ts            # Shared agent interface
|   |   |   +-- agent-registry.ts        # Registers and manages all agents
|   |   |   +-- prompts/
|   |   |   |   +-- supervisor.prompt.ts
|   |   |   |   +-- product.prompt.ts
|   |   |   |   +-- engineering.prompt.ts
|   |   |   |   +-- marketing.prompt.ts
|   |   |   |   +-- sales.prompt.ts
|   |   +-- collaboration/
|   |   |   +-- workspace-manager.ts     # Shared workspace CRUD
|   |   |   +-- message-bus.ts           # Agent-to-agent messaging
|   |   |   +-- debate-engine.ts         # Structured debate between agents
|   |   |   +-- consensus-resolver.ts    # CEO resolves disagreements
|   |   +-- workflows/
|   |   |   +-- workflow-engine.ts       # Defines and executes workflows
|   |   |   +-- market-research.workflow.ts
|   |   |   +-- product-spec.workflow.ts
|   |   |   +-- go-to-market.workflow.ts
|   |   |   +-- business-plan.workflow.ts
|   |   |   +-- tech-architecture.workflow.ts
|   |   +-- services/
|   |   |   +-- workspace.service.ts
|   |   |   +-- timeline.service.ts      # Event tracking for visualization
|   |   |   +-- export.service.ts        # PDF/Markdown generation
|   |   +-- models/
|   |   |   +-- workspace.model.ts
|   |   |   +-- workspace-section.model.ts
|   |   |   +-- agent-event.model.ts
|   |   |   +-- debate.model.ts
|   |   +-- routes/
|   |   |   +-- agent.routes.ts
|   |   |   +-- workspace.routes.ts
|   |   |   +-- export.routes.ts
|   |   +-- websocket/
|   |   |   +-- collaboration.ws.ts      # Real-time updates
|   +-- tests/
|   |   +-- agents/
|   |   |   +-- supervisor.test.ts
|   |   |   +-- product-agent.test.ts
|   |   +-- collaboration/
|   |   |   +-- debate-engine.test.ts
|   |   +-- workflows/
|   |   |   +-- market-research.test.ts
|   |   +-- integration/
|   |   |   +-- full-business-plan.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 5.7 Database Design

```javascript
// workspace.model.ts
const WorkspaceSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:            { type: String, required: true },
  description:     String,
  startupIdea:     String,                        // The original idea/prompt
  status:          { type: String, enum: ['active', 'completed', 'archived'],
                     default: 'active' },
  sections:        [{
    type:          { type: String, enum: ['market', 'product', 'tech',
                     'marketing', 'sales', 'executive_summary'] },
    title:         String,
    content:       String,
    lastUpdatedBy: { type: String, enum: ['ceo', 'product', 'engineering',
                     'marketing', 'sales'] },
    version:       { type: Number, default: 1 },
    history:       [{
      content:     String,
      updatedBy:   String,
      updatedAt:   Date,
      reason:      String
    }]
  }],
  metrics:         {
    totalAgentCalls:  Number,
    totalTokens:      Number,
    totalCostUSD:     Number,
    totalTimeMs:      Number,
    debatesResolved:  Number
  }
}, { timestamps: true });

// agent-event.model.ts (for timeline visualization)
const AgentEventSchema = new Schema({
  workspaceId:     { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
  agentRole:       { type: String, enum: ['ceo', 'product', 'engineering',
                     'marketing', 'sales'], required: true },
  eventType:       { type: String, enum: ['thinking', 'writing', 'delegating',
                     'debating', 'resolving', 'requesting_info', 'completed',
                     'error'] },
  description:     String,
  details:         {
    section:       String,
    targetAgent:   String,                        // For delegation/debate
    input:         String,
    output:        String,
    tokensUsed:    Number,
    durationMs:    Number
  },
  timestamp:       { type: Date, default: Date.now }
});

AgentEventSchema.index({ workspaceId: 1, timestamp: 1 });

// debate.model.ts
const DebateSchema = new Schema({
  workspaceId:     { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
  topic:           { type: String, required: true },
  participants:    [{ type: String, enum: ['ceo', 'product', 'engineering',
                     'marketing', 'sales'] }],
  rounds:          [{
    agentRole:     String,
    position:      String,
    arguments:     [String],
    evidence:      [String],
    timestamp:     Date
  }],
  resolution:      {
    resolvedBy:    { type: String, default: 'ceo' },
    decision:      String,
    reasoning:     String,
    resolvedAt:    Date
  },
  status:          { type: String, enum: ['active', 'resolved', 'tabled'],
                     default: 'active' }
}, { timestamps: true });
```

### 5.8 API Design

```
# Workspace Management
POST   /api/workspaces                       Create a new workspace
  Body: { name, startupIdea }
  Response: { workspaceId, status }

GET    /api/workspaces                       List workspaces
GET    /api/workspaces/:id                   Get workspace with all sections
GET    /api/workspaces/:id/sections/:type    Get specific section with history
PUT    /api/workspaces/:id/sections/:type    Manually edit a section
DELETE /api/workspaces/:id                   Archive workspace

# Agent Interaction
POST   /api/workspaces/:id/chat              Chat with CEO agent
  Body: { message }
  Response: { reply, delegations?, workspaceUpdates? }

POST   /api/workspaces/:id/workflows/:type   Start a specific workflow
  Body: { parameters? }
  Response: { workflowId, estimatedTime }

GET    /api/workspaces/:id/workflows/:wfId   Get workflow status

# Timeline & Collaboration
GET    /api/workspaces/:id/timeline          Get agent collaboration timeline
  Query: { agent?, eventType?, since? }

GET    /api/workspaces/:id/debates           List debates
GET    /api/workspaces/:id/debates/:id       Get debate with all rounds

# Export
POST   /api/workspaces/:id/export            Export workspace
  Body: { format: 'pdf' | 'markdown', sections? }
  Response: File download

WS     /ws/workspace/:id                     Real-time workspace updates
  Messages: { agentEvent, sectionUpdate, debateUpdate }
```

### 5.9 Key Implementation Details

**Supervisor Pattern (Module 8):**

The CEO agent receives all user requests and decides which agents to involve and in what
order. It does not do the work itself -- it delegates, coordinates, and synthesizes.

```javascript
// supervisor.ts
class SupervisorAgent {
  private agents: Map<string, BaseAgent>;
  private workspaceManager: WorkspaceManager;
  private messageBus: MessageBus;
  
  async handleRequest(message: string, workspaceId: string): Promise<SupervisorResponse> {
    // Step 1: Analyze the request and create an execution plan
    const plan = await this.createExecutionPlan(message, workspaceId);
    
    // Step 2: Execute the plan (may involve multiple agents)
    const results: AgentResult[] = [];
    
    for (const step of plan.steps) {
      // Parallel execution for independent steps
      if (step.parallel) {
        const parallelResults = await Promise.all(
          step.agents.map(agentRole => 
            this.delegateToAgent(agentRole, step.task, workspaceId, results)
          )
        );
        results.push(...parallelResults);
      } else {
        const result = await this.delegateToAgent(
          step.agent, step.task, workspaceId, results
        );
        results.push(result);
      }
      
      // Check if agents disagree -- trigger debate if needed
      if (step.requiresConsensus) {
        const consensus = await this.checkConsensus(results, step);
        if (!consensus.agreed) {
          const debateResult = await this.runDebate(
            consensus.disagreements, workspaceId
          );
          results.push(debateResult);
        }
      }
    }
    
    // Step 3: Synthesize results into a coherent response
    const synthesis = await this.synthesize(message, results, workspaceId);
    
    return synthesis;
  }
  
  private async delegateToAgent(
    role: string, task: string, workspaceId: string, 
    previousResults: AgentResult[]
  ): Promise<AgentResult> {
    const agent = this.agents.get(role);
    
    // Provide agent with shared workspace context
    const workspaceContext = await this.workspaceManager.getContext(workspaceId, role);
    
    // Emit timeline event
    this.messageBus.emit('agent_event', {
      workspaceId, agentRole: role, eventType: 'thinking', 
      description: `Working on: ${task}`
    });
    
    const result = await agent.execute(task, {
      workspaceContext,
      previousResults: previousResults.map(r => ({
        agent: r.agentRole, summary: r.summary
      }))
    });
    
    // Write result to shared workspace
    await this.workspaceManager.updateSection(
      workspaceId, agent.sectionType, result.content, role
    );
    
    return result;
  }
}
```

**Structured Debate (Module 8):**

When agents disagree (e.g., Engineering says "build with microservices" but Product says
"time-to-market requires a monolith"), the CEO agent runs a structured debate with up to
3 rounds. Each agent presents arguments and evidence. The CEO then makes a final decision.

**Shared Workspace (Module 6 -- Memory):**

The shared workspace is the multi-agent equivalent of memory. Each agent reads context from
other agents' sections before producing its own output. This creates coherence -- the
Marketing agent's messaging aligns with the Product agent's target personas.

**Event-Driven Timeline:**

Every agent action (thinking, writing, debating) is emitted as an event via Redis Pub/Sub.
The WebSocket connection streams these events to the client for real-time visualization.

### 5.10 Deployment Strategy

- **Docker Compose** with Express API, React client, MongoDB, Redis
- Deploy to a VPS with at least 2 vCPUs and 4GB RAM (agent calls are LLM-heavy, but
  they are I/O bound, not CPU bound)
- Railway or Render for managed deployment
- Use environment variables for all LLM API keys

### 5.11 Scaling Strategy

- **LLM parallelism:** Independent agent tasks run concurrently. A full business plan
  can have Product and Engineering working simultaneously while Marketing waits for
  Product output
- **Queue-based workflows:** Long workflows run as background jobs. The user can
  start a business plan and come back when it is done
- **Model tiering:** CEO uses GPT-4o (needs strong reasoning), specialist agents can
  use Claude Sonnet or GPT-4o-mini (domain-specific, lower complexity)
- **Workspace caching:** Workspace context is cached in Redis to avoid repeated
  MongoDB reads during multi-agent workflows

### 5.12 Monitoring Strategy

- **Agent performance:** Per-agent execution time, token usage, output quality scores
- **Workflow metrics:** Completion rate, total time, total cost, debate frequency
- **Collaboration patterns:** Which agents are delegated to most, average debate rounds
  before resolution
- **LLM tracing:** Full trace of supervisor planning, delegation, and synthesis.
  Tag each trace with workflow type and participating agents

### 5.13 Security Considerations

- **No sensitive business data in logs:** Workspace content may contain proprietary
  business ideas. Log agent events (which agent did what) but not the content itself
- **User isolation:** Workspaces are strictly per-user. No cross-user data access
- **Rate limiting:** Limit workflow executions (5 per hour) to prevent runaway LLM costs
- **Cost caps:** Hard cap at $5 per workspace per day. Alert user when approaching limit
- **Export security:** Generated documents do not contain raw LLM system prompts or
  internal agent reasoning

---

## Project 6: Enterprise Knowledge Agent

**Difficulty:** Advanced
**Estimated Development Time:** 25-30 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 4 (RAG), 5 (Tools), 6 (Memory), 7 (Architectures), 13 (Security), 14 (Production), 15 (Deployment), 16 (Scaling)

### 6.1 Overview

Build a secure, multi-tenant knowledge management system for organizations. Teams upload
documents (PDFs, Word docs, Confluence pages, Notion exports), the system ingests and
indexes them, and team members can ask questions and receive answers with citations. The
system includes role-based access control (RBAC), audit logging, and compliance features
for enterprise deployment.

This is the enterprise version of RAG. The challenge is not just retrieval accuracy -- it
is security, multi-tenancy, access control, and audit compliance. This is what companies
like Glean, Guru, and Danswer are building.

### 6.2 Learning Objectives

- Build a multi-tenant RAG system with strict data isolation
- Implement role-based access control for document access and query authorization
- Create a document ingestion pipeline that handles multiple formats
- Build an audit logging system for compliance requirements
- Implement tenant-scoped vector search with metadata filtering
- Handle enterprise concerns: SSO, data residency, retention policies

### 6.3 Functional Requirements

1. **Multi-Tenant Architecture:**
   - Each organization (tenant) has completely isolated data
   - Tenant-scoped vector search (no cross-tenant data leakage)
   - Tenant-level configuration (LLM model, embedding model, chunk size)
   - Tenant admin dashboard

2. **Document Management:**
   - Upload: PDF, DOCX, Markdown, HTML, TXT, CSV
   - Batch upload via ZIP
   - Folder/collection organization
   - Document versioning
   - Metadata extraction (author, date, department)
   - Automatic language detection

3. **Ingestion Pipeline:**
   - Document parsing and text extraction
   - Smart chunking (respects document structure -- headings, paragraphs, tables)
   - Embedding generation (configurable model)
   - Vector storage with tenant isolation
   - Incremental re-indexing when documents are updated

4. **Question Answering:**
   - Natural language questions with cited answers
   - Source highlighting (show exact passage that answers the question)
   - Follow-up questions with conversation context
   - "I don't know" responses when the answer is not in the knowledge base
   - Confidence scoring

5. **Access Control:**
   - Roles: Admin, Editor, Viewer
   - Document-level permissions (some docs restricted to certain teams)
   - Query filtering: users only see results from documents they have access to
   - Admin can manage users and permissions
   - SSO integration (SAML/OIDC) for enterprise environments

6. **Audit Logging:**
   - Every query logged with user, timestamp, query text, sources retrieved,
     response generated
   - Document access logged
   - Permission changes logged
   - Admin audit dashboard with filters and export
   - Retention policy (configurable per tenant: 30/90/365 days)

7. **Analytics:**
   - Most queried topics
   - Unanswered questions (knowledge gaps)
   - Active users and usage patterns
   - Document usage statistics (most/least referenced)

### 6.4 Non-Functional Requirements

- Query response time < 5 seconds for 99th percentile
- Support 50 concurrent queries per tenant
- Support tenants with up to 100,000 documents
- Document ingestion: process 1000 pages per minute
- 99.95% uptime SLA
- SOC 2 Type II alignment (audit logging, access controls, encryption)
- GDPR-compliant (data export, deletion, consent management)

### 6.5 System Architecture

```
+------------------------------------------------------------------+
|                Client (React / Next.js)                           |
|  [Q&A Chat] [Doc Manager] [Admin Panel] [Analytics] [Audit Log] |
+------------------------------|-----------------------------------+
                               | REST + WebSocket
+------------------------------|-----------------------------------+
|                  API Gateway (Express)                            |
|  Tenant Resolution | Auth (JWT + RBAC) | Rate Limiting           |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|  +--v--------+  +--v-------+  +--v------+  +--v---------+       |
|  | Q&A       |  | Document |  | Admin   |  | Analytics  |       |
|  | Service   |  | Service  |  | Service |  | Service    |       |
|  +-----|-----+  +-----|----+  +----^----+  +-----^------+       |
|        |              |            |             |                |
|  +-----|-----+  +-----|-----+     |       +-----|------+         |
|  | RAG       |  | Ingestion |     |       | Audit      |         |
|  | Pipeline  |  | Pipeline  |     |       | Logger     |         |
|  | - Retrieve|  | - Parse   |     |       +-----|------+         |
|  | - Rerank  |  | - Chunk   |     |             |                |
|  | - Generate|  | - Embed   |     |       +-----v------+         |
|  +-----|-----+  | - Store   |     |       | Audit DB   |         |
|        |        +-----|-----+     |       | (Postgres) |         |
|  +-----|-----+        |          |       +-------------+         |
|  | Vector DB |  +-----|-----+    |                               |
|  | (Pinecone |  | Doc Store |    |       +-------------+         |
|  |  per-     |  | (S3 +     |    |       | Redis       |         |
|  |  tenant   |  |  MongoDB) |    |       | - Sessions  |         |
|  |  namespace|  +-----------+    |       | - Cache     |         |
|  +-----------+                    |       | - Rate Limit|         |
|                                   |       +-------------+         |
|                            +------+------+                        |
|                            | MongoDB     |                        |
|                            | - tenants   |                        |
|                            | - users     |                        |
|                            | - documents |                        |
|                            | - analytics |                        |
|                            +-------------+                        |
+------------------------------------------------------------------+
```

### 6.6 Folder Structure

```
enterprise-knowledge-agent/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- QAChat.tsx
|   |   |   +-- DocumentUploader.tsx
|   |   |   +-- DocumentBrowser.tsx
|   |   |   +-- SourceHighlight.tsx
|   |   |   +-- AdminPanel.tsx
|   |   |   +-- UserManagement.tsx
|   |   |   +-- AuditLogViewer.tsx
|   |   |   +-- AnalyticsDashboard.tsx
|   |   |   +-- PermissionEditor.tsx
|   |   +-- pages/
|   |   |   +-- SearchPage.tsx
|   |   |   +-- DocumentsPage.tsx
|   |   |   +-- AdminPage.tsx
|   |   |   +-- AnalyticsPage.tsx
|   |   +-- hooks/
|   |   |   +-- useAuth.ts
|   |   |   +-- useTenant.ts
|   |   |   +-- useDocuments.ts
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- config/
|   |   |   +-- index.ts
|   |   |   +-- database.ts
|   |   |   +-- tenancy.ts
|   |   +-- rag/
|   |   |   +-- ingestion/
|   |   |   |   +-- pipeline.ts          # Orchestrates full ingestion
|   |   |   |   +-- parsers/
|   |   |   |   |   +-- pdf-parser.ts
|   |   |   |   |   +-- docx-parser.ts
|   |   |   |   |   +-- markdown-parser.ts
|   |   |   |   |   +-- html-parser.ts
|   |   |   |   |   +-- csv-parser.ts
|   |   |   |   +-- chunker.ts           # Structure-aware chunking
|   |   |   |   +-- embedder.ts          # Embedding generation
|   |   |   |   +-- metadata-extractor.ts
|   |   |   +-- retrieval/
|   |   |   |   +-- retriever.ts         # Vector search with tenant scope
|   |   |   |   +-- reranker.ts          # Cross-encoder reranking
|   |   |   |   +-- permission-filter.ts # Filter results by user permissions
|   |   |   +-- generation/
|   |   |   |   +-- answer-generator.ts  # Generate answer with citations
|   |   |   |   +-- prompts/
|   |   |   |   |   +-- qa.prompt.ts
|   |   |   |   |   +-- citation.prompt.ts
|   |   +-- auth/
|   |   |   +-- jwt.ts
|   |   |   +-- rbac.ts                 # Role-based access control
|   |   |   +-- sso.ts                  # SAML/OIDC integration
|   |   |   +-- tenant-resolver.ts      # Resolve tenant from request
|   |   +-- audit/
|   |   |   +-- audit-logger.ts         # Central audit logging
|   |   |   +-- audit-queries.ts        # Query audit logs
|   |   |   +-- retention.ts            # Data retention policies
|   |   +-- services/
|   |   |   +-- document.service.ts
|   |   |   +-- qa.service.ts
|   |   |   +-- tenant.service.ts
|   |   |   +-- user.service.ts
|   |   |   +-- analytics.service.ts
|   |   +-- models/
|   |   |   +-- tenant.model.ts
|   |   |   +-- user.model.ts
|   |   |   +-- document.model.ts
|   |   |   +-- collection.model.ts
|   |   |   +-- query-log.model.ts
|   |   |   +-- audit-event.model.ts
|   |   +-- routes/
|   |   |   +-- qa.routes.ts
|   |   |   +-- document.routes.ts
|   |   |   +-- admin.routes.ts
|   |   |   +-- analytics.routes.ts
|   |   |   +-- audit.routes.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- tenant.ts               # Injects tenant context
|   |   |   +-- rbac.ts                 # Permission checks
|   |   |   +-- rate-limiter.ts
|   |   |   +-- audit.ts                # Auto-audit middleware
|   +-- tests/
|   |   +-- rag/
|   |   |   +-- retriever.test.ts
|   |   |   +-- permission-filter.test.ts
|   |   +-- auth/
|   |   |   +-- rbac.test.ts
|   |   +-- integration/
|   |   |   +-- multi-tenant.test.ts
|   |   |   +-- ingestion.test.ts
|   +-- migrations/                      # For Postgres audit DB
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 6.7 Database Design

```javascript
// tenant.model.ts
const TenantSchema = new Schema({
  name:            { type: String, required: true },
  slug:            { type: String, required: true, unique: true },
  plan:            { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free' },
  config:          {
    llmModel:      { type: String, default: 'gpt-4o-mini' },
    embeddingModel: { type: String, default: 'text-embedding-3-small' },
    chunkSize:     { type: Number, default: 512 },
    chunkOverlap:  { type: Number, default: 50 },
    maxDocuments:  { type: Number, default: 1000 },
    maxQueriesPerDay: { type: Number, default: 500 },
    retentionDays: { type: Number, default: 90 }
  },
  sso:             {
    enabled:       { type: Boolean, default: false },
    provider:      { type: String, enum: ['saml', 'oidc'] },
    issuer:        String,
    certificate:   String,                        // encrypted
    callbackUrl:   String
  },
  vectorNamespace: { type: String, required: true },  // Pinecone namespace
  status:          { type: String, enum: ['active', 'suspended', 'cancelled'],
                     default: 'active' }
}, { timestamps: true });

// user.model.ts (within tenant context)
const UserSchema = new Schema({
  tenantId:        { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  email:           { type: String, required: true },
  name:            String,
  role:            { type: String, enum: ['admin', 'editor', 'viewer'], default: 'viewer' },
  department:      String,
  documentAccess:  {
    type:          { type: String, enum: ['all', 'restricted'], default: 'all' },
    allowedCollections: [{ type: Schema.Types.ObjectId, ref: 'Collection' }],
    allowedDocuments:   [{ type: Schema.Types.ObjectId, ref: 'Document' }]
  },
  lastLoginAt:     Date,
  isActive:        { type: Boolean, default: true }
}, { timestamps: true });

UserSchema.index({ tenantId: 1, email: 1 }, { unique: true });

// document.model.ts
const DocumentSchema = new Schema({
  tenantId:        { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  collectionId:    { type: Schema.Types.ObjectId, ref: 'Collection' },
  title:           { type: String, required: true },
  originalFilename: String,
  mimeType:        String,
  fileSize:        Number,
  s3Key:           String,                        // Original file stored in S3
  status:          { type: String, enum: ['uploaded', 'processing', 'indexed',
                     'failed'], default: 'uploaded' },
  content:         {
    rawText:       String,
    chunks:        [{
      content:     String,
      chunkIndex:  Number,
      startPage:   Number,
      endPage:     Number,
      heading:     String,
      vectorId:    String,
      tokenCount:  Number
    }],
    pageCount:     Number,
    wordCount:     Number,
    language:      String
  },
  metadata:        {
    author:        String,
    department:    String,
    createdDate:   Date,
    tags:          [String],
    customFields:  Schema.Types.Mixed
  },
  permissions:     {
    visibility:    { type: String, enum: ['all', 'restricted'], default: 'all' },
    allowedRoles:  [String],
    allowedUsers:  [{ type: Schema.Types.ObjectId, ref: 'User' }]
  },
  version:         { type: Number, default: 1 },
  uploadedBy:      { type: Schema.Types.ObjectId, ref: 'User' },
  processingError: String
}, { timestamps: true });

DocumentSchema.index({ tenantId: 1, status: 1 });
DocumentSchema.index({ tenantId: 1, 'metadata.tags': 1 });

// collection.model.ts
const CollectionSchema = new Schema({
  tenantId:        { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  name:            { type: String, required: true },
  description:     String,
  parentId:        { type: Schema.Types.ObjectId, ref: 'Collection' },
  documentCount:   { type: Number, default: 0 },
  permissions:     {
    visibility:    { type: String, enum: ['all', 'restricted'], default: 'all' },
    allowedRoles:  [String],
    allowedUsers:  [{ type: Schema.Types.ObjectId, ref: 'User' }]
  }
}, { timestamps: true });

// audit-event.model.ts (stored in PostgreSQL for compliance)
// Using SQL schema:
// CREATE TABLE audit_events (
//   id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
//   tenant_id   UUID NOT NULL,
//   user_id     UUID NOT NULL,
//   user_email  VARCHAR(255) NOT NULL,
//   action      VARCHAR(50) NOT NULL,
//   resource    VARCHAR(50) NOT NULL,
//   resource_id VARCHAR(255),
//   details     JSONB,
//   ip_address  INET,
//   user_agent  TEXT,
//   created_at  TIMESTAMPTZ DEFAULT NOW(),
//   
//   -- Indexes for common query patterns
//   INDEX idx_audit_tenant_date (tenant_id, created_at DESC),
//   INDEX idx_audit_user (tenant_id, user_id, created_at DESC),
//   INDEX idx_audit_action (tenant_id, action, created_at DESC)
// );
//
// -- Partitioned by month for efficient retention management
// CREATE TABLE audit_events PARTITION BY RANGE (created_at);

// query-log.model.ts
const QueryLogSchema = new Schema({
  tenantId:        { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  query:           { type: String, required: true },
  answer:          String,
  sources:         [{
    documentId:    Schema.Types.ObjectId,
    chunkId:       String,
    relevanceScore: Number,
    passage:       String
  }],
  confidence:      Number,
  answered:        { type: Boolean, default: true },   // false = "I don't know"
  feedback:        {
    helpful:       Boolean,
    comment:       String
  },
  metrics:         {
    retrievalTimeMs: Number,
    generationTimeMs: Number,
    totalTokens:     Number,
    costUSD:         Number
  }
}, { timestamps: true });

QueryLogSchema.index({ tenantId: 1, createdAt: -1 });
QueryLogSchema.index({ tenantId: 1, answered: 1 });   // Find unanswered queries
```

### 6.8 API Design

```
# Authentication
POST   /api/auth/login                       Login (email + password or SSO)
POST   /api/auth/sso/callback                SSO callback
POST   /api/auth/refresh                     Refresh JWT token

# Q&A
POST   /api/qa/ask                           Ask a question
  Body: { question, conversationId?, collectionIds? }
  Response: { answer, sources: [{ document, passage, score }], confidence,
              conversationId }
  Headers: X-Tenant-ID (resolved from JWT)

POST   /api/qa/feedback                      Submit feedback on an answer
  Body: { queryLogId, helpful: boolean, comment? }

# Documents
POST   /api/documents/upload                 Upload document(s)
  Body: FormData (files + metadata)
  Response: { documentIds, processingStatus }

GET    /api/documents                        List documents
  Query: { collection, search, status, page, limit }

GET    /api/documents/:id                    Get document details
DELETE /api/documents/:id                    Delete document (admin/editor only)
PUT    /api/documents/:id/permissions        Update document permissions

# Collections
GET    /api/collections                      List collections
POST   /api/collections                      Create collection
PUT    /api/collections/:id                  Update collection
DELETE /api/collections/:id                  Delete collection

# Admin
GET    /api/admin/users                      List users in tenant
POST   /api/admin/users/invite               Invite user
PUT    /api/admin/users/:id/role             Update user role
PUT    /api/admin/users/:id/access           Update document access
GET    /api/admin/tenant/config              Get tenant configuration
PUT    /api/admin/tenant/config              Update tenant configuration

# Analytics
GET    /api/analytics/overview               Usage overview
GET    /api/analytics/queries                Query analytics
  Query: { dateRange, groupBy }
GET    /api/analytics/gaps                   Knowledge gap analysis
GET    /api/analytics/documents              Document usage stats

# Audit
GET    /api/audit/logs                       Query audit logs
  Query: { action, userId, resource, dateRange, page, limit }
POST   /api/audit/export                     Export audit logs (CSV)
```

### 6.9 Key Implementation Details

**Multi-Tenant Vector Search (Module 4 + Module 13):**

Tenant isolation in vector search is critical. Use Pinecone namespaces (one per tenant)
to ensure zero cross-tenant data leakage. Every vector operation includes the tenant
namespace.

```javascript
// retriever.ts
class TenantScopedRetriever {
  async retrieve(
    query: string, tenantId: string, userId: string, options: RetrievalOptions
  ): Promise<RetrievalResult[]> {
    const tenant = await Tenant.findById(tenantId);
    const user = await User.findById(userId);
    
    // Generate query embedding
    const queryEmbedding = await this.embedder.embed(query);
    
    // Search within tenant's namespace only
    const vectorResults = await this.pinecone
      .namespace(tenant.vectorNamespace)
      .query({
        vector: queryEmbedding,
        topK: 20,
        filter: this.buildPermissionFilter(user, options.collectionIds),
        includeMetadata: true
      });
    
    // Rerank results for better relevance
    const reranked = await this.reranker.rerank(query, vectorResults);
    
    // Filter by user permissions (double-check at application level)
    const permitted = await this.permissionFilter.filter(reranked, user);
    
    return permitted.slice(0, options.topK || 5);
  }
  
  private buildPermissionFilter(user: User, collectionIds?: string[]): object {
    const filter: any = {};
    
    // If user has restricted access, only search their allowed documents
    if (user.documentAccess.type === 'restricted') {
      filter.documentId = { 
        $in: user.documentAccess.allowedDocuments.map(String) 
      };
    }
    
    // Scope to specific collections if requested
    if (collectionIds?.length) {
      filter.collectionId = { $in: collectionIds };
    }
    
    return filter;
  }
}
```

**RBAC Middleware (Module 13):**

```javascript
// rbac.ts
function requireRole(...roles: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;  // Set by auth middleware
    
    if (!roles.includes(user.role)) {
      await auditLogger.log({
        tenantId: req.tenantId,
        userId: user.id,
        action: 'ACCESS_DENIED',
        resource: req.path,
        details: { requiredRoles: roles, userRole: user.role }
      });
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    
    next();
  };
}

// Usage: router.delete('/documents/:id', requireRole('admin', 'editor'), deleteDocument);
```

**Audit Logging (Module 13):**

Every significant action is logged to PostgreSQL (not MongoDB) because audit logs may
have legal requirements for immutability and specific retention periods. PostgreSQL
with table partitioning by month enables efficient retention management -- drop the
partition when it expires.

**Document Ingestion Pipeline:**

The ingestion pipeline runs as a background job (BullMQ). When a document is uploaded,
it goes through: parse -> extract text -> chunk -> embed -> store vectors. Progress
is tracked and reported via WebSocket.

### 6.10 Deployment Strategy

- **Production-grade deployment:** Kubernetes (EKS/GKE) for auto-scaling
- **Minimum viable:** Docker Compose on a VPS with 4 vCPUs, 8GB RAM
- **Storage:** S3 for original documents, MongoDB Atlas for application data,
  Pinecone for vectors, PostgreSQL (RDS) for audit logs
- **CDN:** CloudFront for client assets
- **SSL:** Required (enterprise requirement). Use Let's Encrypt or AWS ACM

### 6.11 Scaling Strategy

- **Per-tenant scaling:** Large tenants get dedicated Pinecone namespaces with higher
  query limits. Small tenants share infrastructure
- **Ingestion workers:** Scale BullMQ workers based on ingestion queue depth.
  10 workers can process 1000 pages per minute
- **Read replicas:** MongoDB read replicas for analytics queries that should not
  impact the primary database
- **Caching layers:** Redis cache for frequent queries (TTL 1 hour), tenant
  configuration (TTL 5 minutes), user permissions (TTL 1 minute)
- **LLM cost management:** Use smaller models (GPT-4o-mini) for tenants on free tier,
  larger models (GPT-4o) for enterprise tier

### 6.12 Monitoring Strategy

- **Tenant health dashboard:** Per-tenant metrics: query volume, latency, error rate,
  document count, storage usage
- **Ingestion monitoring:** Documents in queue, processing time, failure rate,
  embedding generation throughput
- **RAG quality:** Retrieval precision (tracked via user feedback), "I don't know"
  rate, knowledge gap trends
- **Security monitoring:** Failed login attempts, permission denied events,
  unusual query patterns (possible data exfiltration)
- **Cost allocation:** LLM cost per tenant per day for billing and capacity planning

### 6.13 Security Considerations

- **Tenant isolation is the highest priority.** Every database query, every vector search,
  every API call must be scoped to the authenticated tenant. Test for cross-tenant
  access as part of CI.
- **Encryption:** Documents encrypted at rest in S3 (SSE-S3 or SSE-KMS). PII encrypted
  in MongoDB (field-level encryption for email, name). Audit logs encrypted in
  PostgreSQL (TDE or application-level).
- **SSO:** Support SAML 2.0 and OIDC for enterprise SSO. Do not store passwords for
  SSO-only tenants.
- **API security:** JWT with short expiry (15 minutes) + refresh tokens. CORS restricted
  to tenant's configured domain.
- **Document security:** Uploaded files scanned for malware before processing. File type
  validation (no executables). Maximum file size: 50MB.
- **Rate limiting per tenant:** Prevent one tenant from consuming all resources.
  Configurable limits per plan tier.
- **Data deletion:** Hard delete capability for GDPR. When a document is deleted,
  remove from S3, MongoDB, and Pinecone. Audit log of deletion retained.

---

## Project 7: Autonomous Business Agent

**Difficulty:** Expert
**Estimated Development Time:** 30-35 hours
**Modules Used:** 2 (LLMs), 3 (Prompts), 5 (Tools), 6 (Memory), 7 (Architectures -- Autonomous, Goal-Driven), 8 (Multi-Agent), 11 (Evaluation), 12 (Observability), 13 (Security), 14 (Production), 15 (Deployment), 16 (Scaling)

### 7.1 Overview

Build an autonomous agent that monitors data sources, identifies business opportunities
or issues, drafts responses, executes workflows, and reports results -- all with minimal
human intervention. This is the most advanced project: an agent that runs continuously,
makes decisions, and takes actions on behalf of the business.

Use cases: monitor competitor pricing and alert the team, watch social media mentions
and draft responses, analyze incoming leads and route them, track industry news and
generate briefings, monitor application metrics and trigger incident response.

### 7.2 Learning Objectives

- Build an autonomous agent architecture with goal decomposition
- Implement a scheduling system for continuous monitoring
- Create a goal-tracking system that measures progress toward objectives
- Build approval workflows for high-impact actions
- Implement circuit breakers and safety constraints
- Handle long-running autonomous operations with state persistence
- Build a control dashboard for monitoring and overriding agent behavior

### 7.3 Functional Requirements

1. **Data Source Monitoring:**
   - RSS/Atom feeds (industry news, competitor blogs)
   - Social media mentions (Twitter/X API, Reddit API)
   - Email inbox monitoring (specific senders/subjects)
   - Web page change detection (competitor pricing, job postings)
   - Custom API integrations (CRM events, analytics alerts)
   - Configurable polling intervals per source

2. **Goal System:**
   - Define business goals ("Increase inbound leads by 20%",
     "Respond to all social mentions within 1 hour")
   - Decompose goals into actionable sub-tasks
   - Track progress metrics per goal
   - Automatically adjust strategies based on results

3. **Analysis Engine:**
   - Classify incoming data by relevance and urgency
   - Identify patterns and trends across data sources
   - Score opportunities (potential impact vs. effort)
   - Generate recommendations with supporting evidence

4. **Action Engine:**
   - Draft email responses
   - Create social media responses
   - Generate reports and summaries
   - Update CRM records
   - Send Slack notifications
   - Create calendar events
   - Execute custom workflows

5. **Approval Workflow:**
   - Low-risk actions: execute automatically (notifications, internal reports)
   - Medium-risk actions: execute with notification (CRM updates)
   - High-risk actions: require human approval before execution (emails, social posts)
   - Configurable risk levels per action type
   - Approval via Slack, email, or dashboard

6. **Control Dashboard:**
   - Real-time view of agent activity
   - Goal progress tracking
   - Action log with approval status
   - Manual override: pause agent, modify goals, reject actions
   - Performance metrics: actions per day, approval rate, goal progress

7. **Safety and Constraints:**
   - Maximum actions per hour (configurable)
   - Budget limits for any cost-incurring actions
   - Blocklist for topics/entities the agent should not engage with
   - Mandatory human review after N autonomous actions
   - Emergency stop button

### 7.4 Non-Functional Requirements

- Process incoming data within 5 minutes of arrival
- Support monitoring 50+ data sources simultaneously
- Maintain state across restarts (no lost monitoring data or pending actions)
- Keep total LLM cost under $10 per day for typical usage
- Audit trail for every autonomous action
- Graceful degradation when individual data sources are unavailable

### 7.5 System Architecture

```
+------------------------------------------------------------------+
|                    Control Dashboard (React)                      |
|  [Activity Feed] [Goals] [Approvals] [Sources] [Settings]       |
+------------------------------|-----------------------------------+
                               | REST + WebSocket + SSE
+------------------------------|-----------------------------------+
|                     API Server (Express)                         |
|  Auth | Rate Limit | Audit Logging                               |
+-----|------------|-------------|------------|--------------------+
      |            |             |            |
+-----|------------|-------------|------------|--------------------+
|                                                                  |
|  +-------------------+     +-------------------+                 |
|  | Monitor Service   |     | Action Engine      |                |
|  | (Scheduled Jobs)  |     | - Draft            |                |
|  | - RSS Poller      |     | - Approval Check   |                |
|  | - Social Listener |     | - Execute          |                |
|  | - Email Watcher   |     | - Report           |                |
|  | - Web Scraper     |     +--------|----------+                 |
|  | - API Poller      |              |                            |
|  +--------|----------+     +--------v----------+                 |
|           |                | Approval Workflow  |                 |
|  +--------v----------+    | - Auto-approve     |                 |
|  | Analysis Engine   |    | - Notify + execute |                 |
|  | - Classify        |    | - Await approval   |                 |
|  | - Score           |    +---------+----------+                 |
|  | - Recommend       |              |                            |
|  +--------|----------+    +---------v----------+                 |
|           |               | Integration Layer  |                 |
|  +--------v----------+   | - Email (SendGrid) |                 |
|  | Goal Tracker      |   | - Slack            |                 |
|  | - Decompose       |   | - Twitter/X        |                 |
|  | - Measure         |   | - CRM (HubSpot)   |                 |
|  | - Adapt           |   | - Calendar         |                 |
|  +-------------------+   +--------------------+                 |
|                                                                  |
|  +--------------------+  +-------------+  +------------------+   |
|  | MongoDB            |  | Redis       |  | BullMQ           |   |
|  | - goals            |  | - state     |  | - monitor jobs   |   |
|  | - actions          |  | - cache     |  | - action jobs    |   |
|  | - sources          |  | - locks     |  | - approval jobs  |   |
|  | - audit            |  |             |  |                  |   |
|  +--------------------+  +-------------+  +------------------+   |
+------------------------------------------------------------------+
```

### 7.6 Folder Structure

```
autonomous-business-agent/
+-- client/
|   +-- src/
|   |   +-- components/
|   |   |   +-- ActivityFeed.tsx
|   |   |   +-- GoalTracker.tsx
|   |   |   +-- ApprovalQueue.tsx
|   |   |   +-- SourceMonitor.tsx
|   |   |   +-- ActionLog.tsx
|   |   |   +-- EmergencyStop.tsx
|   |   |   +-- MetricsPanel.tsx
|   |   |   +-- SettingsPanel.tsx
|   |   +-- pages/
|   |   |   +-- DashboardPage.tsx
|   |   |   +-- GoalsPage.tsx
|   |   |   +-- SourcesPage.tsx
|   |   |   +-- SettingsPage.tsx
|   |   +-- hooks/
|   |   |   +-- useAgentStream.ts
|   |   |   +-- useApprovals.ts
|   +-- package.json
+-- server/
|   +-- src/
|   |   +-- agent/
|   |   |   +-- autonomous-core.ts       # Main autonomous loop
|   |   |   +-- goal-decomposer.ts       # Breaks goals into tasks
|   |   |   +-- strategy-adapter.ts      # Adjusts strategy based on results
|   |   |   +-- prompts/
|   |   |   |   +-- analysis.prompt.ts
|   |   |   |   +-- goal-decomposition.prompt.ts
|   |   |   |   +-- action-drafting.prompt.ts
|   |   |   |   +-- strategy-review.prompt.ts
|   |   +-- monitors/
|   |   |   +-- base-monitor.ts          # Monitor interface
|   |   |   +-- rss-monitor.ts
|   |   |   +-- social-monitor.ts
|   |   |   +-- email-monitor.ts
|   |   |   +-- web-change-monitor.ts
|   |   |   +-- api-monitor.ts
|   |   |   +-- monitor-registry.ts      # Manages all monitors
|   |   +-- analysis/
|   |   |   +-- classifier.ts            # Relevance + urgency classification
|   |   |   +-- pattern-detector.ts      # Cross-source pattern analysis
|   |   |   +-- opportunity-scorer.ts    # Impact vs. effort scoring
|   |   |   +-- recommendation-engine.ts # Generate actionable recommendations
|   |   +-- actions/
|   |   |   +-- action-engine.ts         # Orchestrates action execution
|   |   |   +-- action-drafters/
|   |   |   |   +-- email-drafter.ts
|   |   |   |   +-- social-drafter.ts
|   |   |   |   +-- report-generator.ts
|   |   |   |   +-- notification-drafter.ts
|   |   |   +-- approval-workflow.ts     # Approval logic
|   |   |   +-- action-executor.ts       # Executes approved actions
|   |   +-- goals/
|   |   |   +-- goal-tracker.ts          # Track progress toward goals
|   |   |   +-- metrics-collector.ts     # Collect goal-relevant metrics
|   |   +-- integrations/
|   |   |   +-- email.integration.ts     # SendGrid
|   |   |   +-- slack.integration.ts
|   |   |   +-- twitter.integration.ts
|   |   |   +-- crm.integration.ts       # HubSpot
|   |   |   +-- calendar.integration.ts
|   |   +-- safety/
|   |   |   +-- circuit-breaker.ts       # Rate limiting and kill switch
|   |   |   +-- constraint-checker.ts    # Validates actions against rules
|   |   |   +-- blocklist.ts            # Topics/entities to avoid
|   |   |   +-- budget-tracker.ts       # Cost tracking and limits
|   |   +-- services/
|   |   |   +-- goal.service.ts
|   |   |   +-- action.service.ts
|   |   |   +-- source.service.ts
|   |   |   +-- approval.service.ts
|   |   +-- models/
|   |   |   +-- goal.model.ts
|   |   |   +-- data-source.model.ts
|   |   |   +-- data-item.model.ts
|   |   |   +-- action.model.ts
|   |   |   +-- approval.model.ts
|   |   |   +-- agent-state.model.ts
|   |   +-- routes/
|   |   |   +-- dashboard.routes.ts
|   |   |   +-- goals.routes.ts
|   |   |   +-- sources.routes.ts
|   |   |   +-- actions.routes.ts
|   |   |   +-- approvals.routes.ts
|   |   |   +-- settings.routes.ts
|   |   +-- middleware/
|   |   |   +-- auth.ts
|   |   |   +-- rate-limiter.ts
|   |   +-- websocket/
|   |   |   +-- activity-stream.ws.ts
|   +-- tests/
|   |   +-- agent/
|   |   |   +-- goal-decomposer.test.ts
|   |   +-- monitors/
|   |   |   +-- rss-monitor.test.ts
|   |   +-- safety/
|   |   |   +-- circuit-breaker.test.ts
|   |   |   +-- constraint-checker.test.ts
|   |   +-- integration/
|   |   |   +-- autonomous-loop.test.ts
|   |   |   +-- approval-workflow.test.ts
|   +-- package.json
+-- docker-compose.yml
+-- Dockerfile
+-- .env.example
```

### 7.7 Database Design

```javascript
// goal.model.ts
const GoalSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title:           { type: String, required: true },
  description:     String,
  type:            { type: String, enum: ['growth', 'engagement', 'efficiency',
                     'monitoring', 'custom'] },
  status:          { type: String, enum: ['active', 'paused', 'completed', 'failed'],
                     default: 'active' },
  targetMetric:    {
    name:          String,                        // e.g., "inbound_leads"
    currentValue:  Number,
    targetValue:   Number,
    unit:          String,
    deadline:      Date
  },
  subTasks:        [{
    description:   String,
    status:        { type: String, enum: ['pending', 'in_progress', 'completed'] },
    assignedMonitors: [String],                   // Which monitors feed this task
    assignedActions:  [String],                   // Which action types this task produces
    completionCriteria: String,
    progress:      { type: Number, min: 0, max: 100, default: 0 }
  }],
  strategy:        {
    current:       String,                        // Current approach description
    history:       [{
      strategy:    String,
      startedAt:   Date,
      endedAt:     Date,
      results:     String
    }],
    lastReviewedAt: Date,
    nextReviewAt:  Date
  },
  constraints:     {
    maxActionsPerDay: { type: Number, default: 20 },
    budgetPerDay:    { type: Number, default: 5.00 },
    blockedTopics:   [String],
    blockedEntities: [String],
    requireApproval: { type: Boolean, default: true }
  }
}, { timestamps: true });

// data-source.model.ts
const DataSourceSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:            { type: String, required: true },
  type:            { type: String, enum: ['rss', 'social', 'email', 'web_change',
                     'api'], required: true },
  config:          {
    url:           String,                        // RSS URL, web page URL
    apiEndpoint:   String,                        // For API sources
    credentials:   {                              // Encrypted
      apiKey:      String,
      apiSecret:   String,
      accessToken: String
    },
    filters:       {
      keywords:    [String],
      excludeKeywords: [String],
      minRelevance: { type: Number, default: 0.5 }
    },
    pollInterval:  { type: Number, default: 300000 },  // ms (5 min default)
    lastPolledAt:  Date,
    lastItemHash:  String                          // For dedup
  },
  status:          { type: String, enum: ['active', 'paused', 'error'],
                     default: 'active' },
  errorCount:      { type: Number, default: 0 },
  lastError:       String,
  linkedGoals:     [{ type: Schema.Types.ObjectId, ref: 'Goal' }],
  stats:           {
    totalItemsProcessed: { type: Number, default: 0 },
    relevantItems:       { type: Number, default: 0 },
    actionsTriggered:    { type: Number, default: 0 }
  }
}, { timestamps: true });

// data-item.model.ts
const DataItemSchema = new Schema({
  sourceId:        { type: Schema.Types.ObjectId, ref: 'DataSource', required: true },
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  contentHash:     { type: String, unique: true },  // For dedup
  title:           String,
  content:         String,
  url:             String,
  author:          String,
  publishedAt:     Date,
  classification:  {
    relevance:     { type: Number, min: 0, max: 1 },
    urgency:       { type: String, enum: ['low', 'medium', 'high', 'critical'] },
    category:      String,
    sentiment:     { type: String, enum: ['positive', 'negative', 'neutral'] },
    summary:       String
  },
  opportunity:     {
    identified:    { type: Boolean, default: false },
    score:         Number,
    recommendation: String,
    potentialImpact: String
  },
  actionTaken:     {
    actionId:      { type: Schema.Types.ObjectId, ref: 'Action' },
    takenAt:       Date
  },
  processed:       { type: Boolean, default: false }
}, { timestamps: true });

DataItemSchema.index({ userId: 1, processed: 1, createdAt: -1 });
DataItemSchema.index({ sourceId: 1, contentHash: 1 });

// action.model.ts
const ActionSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true },
  goalId:          { type: Schema.Types.ObjectId, ref: 'Goal' },
  dataItemId:      { type: Schema.Types.ObjectId, ref: 'DataItem' },
  type:            { type: String, enum: ['email', 'social_post', 'slack_message',
                     'crm_update', 'report', 'calendar_event', 'notification',
                     'custom'] },
  riskLevel:       { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  status:          { type: String, enum: ['drafted', 'pending_approval', 'approved',
                     'rejected', 'executed', 'failed'], default: 'drafted' },
  draft:           {
    subject:       String,
    body:          String,
    recipient:     String,
    channel:       String,
    metadata:      Schema.Types.Mixed
  },
  approval:        {
    required:      { type: Boolean, default: true },
    requestedAt:   Date,
    respondedAt:   Date,
    approvedBy:    String,
    channel:       { type: String, enum: ['dashboard', 'slack', 'email'] },
    comment:       String
  },
  execution:       {
    executedAt:    Date,
    result:        Schema.Types.Mixed,
    error:         String
  },
  reasoning:       String,                        // Why the agent decided to take this action
  costUSD:         { type: Number, default: 0 }
}, { timestamps: true });

ActionSchema.index({ userId: 1, status: 1, createdAt: -1 });

// agent-state.model.ts (for persistence across restarts)
const AgentStateSchema = new Schema({
  userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  isRunning:       { type: Boolean, default: false },
  lastHeartbeat:   Date,
  dailyStats:      {
    date:          { type: Date, default: Date.now },
    actionsExecuted: { type: Number, default: 0 },
    actionsApproved: { type: Number, default: 0 },
    actionsRejected: { type: Number, default: 0 },
    itemsProcessed:  { type: Number, default: 0 },
    totalCostUSD:    { type: Number, default: 0 }
  },
  circuitBreaker:  {
    isOpen:        { type: Boolean, default: false },
    openedAt:      Date,
    reason:        String,
    consecutiveErrors: { type: Number, default: 0 }
  }
});
```

### 7.8 API Design

```
# Dashboard
GET    /api/dashboard/activity               Get recent activity feed
  Query: { limit, since }
  Response: { items: [{ type, timestamp, description, status }] }

GET    /api/dashboard/stats                  Get daily/weekly stats
  Query: { dateRange }
  Response: { actionsExecuted, itemsProcessed, goalsProgress, costUSD }

# Goals
GET    /api/goals                            List goals
POST   /api/goals                            Create a goal
  Body: { title, description, type, targetMetric, constraints }
PUT    /api/goals/:id                        Update goal
DELETE /api/goals/:id                        Archive goal
POST   /api/goals/:id/decompose              Trigger goal decomposition
GET    /api/goals/:id/progress               Get detailed progress

# Data Sources
GET    /api/sources                          List data sources
POST   /api/sources                          Add data source
  Body: { name, type, config }
PUT    /api/sources/:id                      Update source
DELETE /api/sources/:id                      Remove source
POST   /api/sources/:id/test                 Test source connectivity
GET    /api/sources/:id/items                Get items from source
  Query: { processed, relevance, page, limit }

# Actions
GET    /api/actions                          List actions
  Query: { status, type, goalId, page, limit }
GET    /api/actions/:id                      Get action details

# Approvals
GET    /api/approvals/pending                Get pending approvals
POST   /api/approvals/:actionId/approve      Approve an action
  Body: { comment? }
POST   /api/approvals/:actionId/reject       Reject an action
  Body: { comment? }

# Agent Control
POST   /api/agent/start                      Start the autonomous agent
POST   /api/agent/stop                       Stop the autonomous agent (graceful)
POST   /api/agent/emergency-stop             Emergency stop (immediate)
GET    /api/agent/status                     Get agent status
PUT    /api/agent/settings                   Update agent settings
  Body: { maxActionsPerHour, budgetPerDay, blocklist }

# Streaming
WS     /ws/activity                          Real-time activity stream
SSE    /api/stream/activity                  Alternative: Server-Sent Events
```

### 7.9 Key Implementation Details

**Autonomous Loop (Module 7 -- Autonomous Architecture):**

The core of this project is a continuous loop that monitors, analyzes, decides, and acts.
Unlike the other projects, this agent runs indefinitely without user prompting.

```javascript
// autonomous-core.ts
class AutonomousAgent {
  private monitors: MonitorRegistry;
  private analysisEngine: AnalysisEngine;
  private actionEngine: ActionEngine;
  private goalTracker: GoalTracker;
  private circuitBreaker: CircuitBreaker;
  private state: AgentState;
  
  async run(): Promise<void> {
    this.state.isRunning = true;
    
    while (this.state.isRunning) {
      try {
        // Heartbeat
        this.state.lastHeartbeat = new Date();
        await this.state.save();
        
        // Check circuit breaker
        if (this.circuitBreaker.isOpen) {
          await this.sleep(60000);  // Wait 1 minute before retry
          this.circuitBreaker.attemptReset();
          continue;
        }
        
        // Step 1: Collect new data from all active sources
        const newItems = await this.monitors.pollAll();
        
        // Step 2: Classify and analyze each item
        for (const item of newItems) {
          const analysis = await this.analysisEngine.analyze(item);
          item.classification = analysis.classification;
          item.opportunity = analysis.opportunity;
          await item.save();
          
          // Step 3: If opportunity identified, determine action
          if (analysis.opportunity.identified && analysis.opportunity.score > 0.7) {
            const action = await this.actionEngine.planAction(item, analysis);
            
            // Step 4: Check constraints
            const constraintResult = await this.checkConstraints(action);
            if (!constraintResult.allowed) {
              await this.logSkippedAction(action, constraintResult.reason);
              continue;
            }
            
            // Step 5: Route through approval workflow
            if (action.riskLevel === 'low') {
              await this.actionEngine.execute(action);
            } else if (action.riskLevel === 'medium') {
              await this.actionEngine.execute(action);
              await this.notify('Action executed', action);
            } else {
              await this.actionEngine.requestApproval(action);
            }
            
            // Step 6: Update goal progress
            await this.goalTracker.updateProgress(action);
          }
        }
        
        // Step 7: Periodic strategy review (every 6 hours)
        if (this.shouldReviewStrategy()) {
          await this.reviewAndAdaptStrategy();
        }
        
        // Wait before next iteration
        await this.sleep(30000);  // 30 seconds between iterations
        
      } catch (error) {
        this.circuitBreaker.recordFailure(error);
        await this.logError(error);
        
        if (this.circuitBreaker.shouldOpen()) {
          this.circuitBreaker.open(`Too many errors: ${error.message}`);
          await this.notify('Circuit breaker opened', { error: error.message });
        }
      }
    }
  }
  
  private async checkConstraints(action: Action): Promise<ConstraintResult> {
    // Check daily action limit
    if (this.state.dailyStats.actionsExecuted >= 
        action.goal?.constraints.maxActionsPerDay) {
      return { allowed: false, reason: 'Daily action limit reached' };
    }
    
    // Check budget
    if (this.state.dailyStats.totalCostUSD + action.costUSD > 
        action.goal?.constraints.budgetPerDay) {
      return { allowed: false, reason: 'Daily budget exceeded' };
    }
    
    // Check blocklist
    const blocked = this.blocklist.check(action.draft.body);
    if (blocked) {
      return { allowed: false, reason: `Blocked topic/entity: ${blocked}` };
    }
    
    return { allowed: true };
  }
}
```

**Goal Decomposition (Module 7 -- Goal-Driven Architecture):**

```javascript
// goal-decomposer.ts
async function decomposeGoal(goal: Goal): Promise<SubTask[]> {
  const decomposition = await llm.generateStructured(`
    You are a business strategist. Decompose this goal into actionable sub-tasks
    that an autonomous agent can execute.
    
    Goal: ${goal.title}
    Description: ${goal.description}
    Target metric: ${goal.targetMetric.name} from ${goal.targetMetric.currentValue} 
                   to ${goal.targetMetric.targetValue} by ${goal.targetMetric.deadline}
    
    Available data sources: RSS feeds, social media, email, web monitoring, CRM
    Available actions: send email, post to social, update CRM, send Slack message,
                       generate report, create calendar event
    
    For each sub-task, specify:
    1. What data sources to monitor
    2. What triggers an action
    3. What type of action to take
    4. How to measure if the sub-task is working
    
    Return JSON: { subTasks: [{ description, assignedMonitors, triggerCriteria,
                    actionType, successMetric, completionCriteria }] }
  `, SubTaskArraySchema);
  
  return decomposition.subTasks;
}
```

**Circuit Breaker (Module 14 -- Production):**

The circuit breaker pattern prevents the agent from spiraling when things go wrong. After
3 consecutive errors, the circuit breaker opens and the agent pauses for 1 minute. After
5 consecutive errors, it pauses for 5 minutes and sends a notification. After 10, it
stops entirely and requires manual restart.

**Strategy Adaptation:**

Every 6 hours, the agent reviews its strategy for each active goal. It looks at which
actions were successful (approved, executed, positive results) and which were not, then
adjusts its approach. This is a simplified version of reinforcement learning through
LLM-based reflection.

### 7.10 Deployment Strategy

- **Requires persistent server:** This agent runs continuously, so serverless is not an
  option. Use a VPS or container service with persistent processes.
- **Docker Compose** with Express API, React dashboard, MongoDB, Redis, BullMQ workers
- **Recommended:** DigitalOcean Droplet 4 vCPU / 8GB RAM ($48/mo) or Railway Pro plan
- **Process management:** Use PM2 inside Docker for the autonomous loop process, with
  automatic restart on crash
- **Health checks:** Kubernetes liveness probe or Docker healthcheck that verifies the
  heartbeat is less than 2 minutes old

### 7.11 Scaling Strategy

- **Monitor workers:** Each data source monitor runs as a BullMQ repeatable job. Add
  workers to handle more sources. 1 worker handles approximately 20 sources at default
  polling intervals
- **Analysis parallelism:** Multiple data items can be analyzed concurrently. Use a
  processing queue with configurable concurrency
- **Action batching:** Group similar actions (e.g., 5 social media responses) into
  a single approval request instead of 5 separate ones
- **Multi-user:** Each user has an independent autonomous agent instance. At scale,
  run each user's agent as a separate process or container
- **LLM cost optimization:** Use GPT-4o-mini for classification and scoring. Use
  GPT-4o only for action drafting (where quality matters most)

### 7.12 Monitoring Strategy

- **Agent health:** Heartbeat freshness, circuit breaker state, error rate, restart count
- **Business metrics:** Actions per day, approval rate, goal progress velocity,
  opportunity identification rate
- **Data source health:** Per-source error rate, items per poll, data freshness
- **Cost tracking:** LLM cost per goal, per source, per action type. Daily/weekly rollup
- **Alerts:**
  - Agent stopped unexpectedly
  - Circuit breaker opened
  - Daily cost exceeds 80% of budget
  - Data source error rate exceeds 50%
  - Approval queue has items older than 2 hours

### 7.13 Security Considerations

- **Autonomous actions are the biggest risk.** The approval workflow is not optional.
  Every external action (email, social post, CRM update) must have a risk level
  assigned and follow the approval rules.
- **Credential storage:** All API keys, OAuth tokens, and credentials for integrations
  stored in encrypted environment variables or a secrets manager (AWS Secrets Manager).
  Never in MongoDB.
- **Rate limiting on integrations:** Respect API rate limits for all third-party services.
  Use exponential backoff on failures.
- **Content safety:** All agent-generated content (emails, social posts) passes through
  a content safety check before execution. No profanity, no misleading claims, no
  confidential information.
- **Emergency stop:** The emergency stop endpoint kills the autonomous loop immediately
  and pauses all pending actions. It does not require authentication beyond a pre-shared
  secret (for Slack /command integration).
- **Audit trail:** Every decision the agent makes is logged with reasoning. This is
  not just for debugging -- it is for accountability. If the agent sends a bad email,
  you need to know why it decided to send it.
- **Data isolation:** Agent data (data items, actions, goals) is strictly per-user.
  In a multi-user deployment, no user can see or influence another user's agent.

---

## Cross-Project Patterns

These patterns appear in multiple projects. Implement them once and reuse them.

### Common Infrastructure

```
shared/
+-- llm/
|   +-- client.ts                 # LLM client with retry, fallback, cost tracking
|   +-- token-counter.ts          # Token estimation before API calls
|   +-- rate-limiter.ts           # Per-model rate limiting
|   +-- cost-tracker.ts           # Per-session and per-user cost tracking
+-- auth/
|   +-- jwt.ts                    # JWT generation and verification
|   +-- middleware.ts             # Auth middleware
+-- logging/
|   +-- logger.ts                 # Structured logging (Pino or Winston)
|   +-- tracing.ts                # LLM call tracing (Langfuse integration)
+-- errors/
|   +-- error-handler.ts          # Global error handler
|   +-- app-error.ts              # Custom error classes
+-- testing/
|   +-- llm-mock.ts               # Mock LLM for deterministic testing
|   +-- fixtures.ts               # Shared test data
```

### Shared Patterns Across Projects

| Pattern | Projects | Module |
|---------|----------|--------|
| ReAct loop | 1, 3, 7 | Module 7 |
| Plan-and-Execute | 1, 3, 5 | Module 7 |
| Reflection/Self-correction | 3, 5, 7 | Module 7 |
| Router architecture | 2 | Module 7 |
| Supervisor pattern | 5 | Module 8 |
| Autonomous loop | 7 | Module 7 |
| RAG pipeline | 1, 2, 6 | Module 4 |
| Tool calling | All | Module 5 |
| Conversation memory | 2, 3, 4 | Module 6 |
| Shared workspace memory | 5 | Module 6 |
| MCP integration | 4 | Module 9 |
| Multi-tenancy | 6 | Module 13 |
| RBAC | 6, 7 | Module 13 |
| Audit logging | 6, 7 | Module 13 |
| Cost tracking | All | Module 14 |
| Circuit breaker | 7 | Module 14 |
| WebSocket real-time | 1, 2, 3, 5, 7 | Module 14 |
| Queue-based processing | 1, 2, 6, 7 | Module 16 |
| Docker sandbox | 3 | Module 13 |

---

## Portfolio Presentation Guide

### How to Present These Projects

For each project you complete, create a portfolio entry with:

1. **Live Demo URL:** Deploy the project and provide a working link. Even if it is on a
   free tier with cold starts, a live demo is worth 10x more than a GitHub README.

2. **Architecture Diagram:** A clean version of the ASCII diagrams in this module. Use
   Excalidraw, draw.io, or Mermaid.js. Hiring managers look at architecture diagrams
   first.

3. **Key Technical Decisions:** Write 3-5 bullet points about why you chose specific
   patterns. "I used the ReAct pattern because the research task requires iterative
   refinement -- the agent needs to evaluate search results and decide whether to search
   again." This shows you understand the trade-offs, not just the implementation.

4. **Metrics:** Include real numbers. "Average research report generation: 3.2 minutes.
   LLM cost per report: $0.38. Cache hit rate: 42%." Numbers make it real.

5. **What I Would Do Differently:** Show maturity. "If I rebuilt this, I would use a
   separate embedding model for code search instead of a general-purpose one, because
   code semantics differ from natural language." This shows you learned from building it.

### Which Projects to Build First

- **If you want a job at an AI startup:** Build Projects 2 (Customer Support) and 6
  (Enterprise Knowledge). These are the two most commercially validated agent verticals.

- **If you want to freelance or build your own product:** Build Projects 1 (Research)
  and 4 (Personal Assistant). These are immediately useful and easily extended.

- **If you want to demonstrate deep technical skill:** Build Projects 3 (Coding Agent)
  and 5 (Multi-Agent). These are the most architecturally complex and will generate
  the most interview discussion.

- **If you want to impress with ambition:** Build Project 7 (Autonomous Business Agent).
  This is the hardest project and the one that most clearly demonstrates you can build
  production AI systems.

---

## Final Checklist

Before considering any project "complete," verify every item on this list.

### Code Quality
- [ ] TypeScript strict mode enabled
- [ ] No `any` types except where genuinely necessary (with a comment explaining why)
- [ ] Consistent error handling (no swallowed errors, no raw `try/catch` with empty catch)
- [ ] Environment variables for all configuration (zero hardcoded values)
- [ ] `.env.example` file with all required variables documented

### Testing
- [ ] Unit tests for agent logic (planner, router, tools) with mocked LLM
- [ ] Integration tests for critical flows (end-to-end with real LLM, run manually)
- [ ] Edge case tests: empty input, very long input, malformed LLM response
- [ ] Load test: verify the system handles the stated concurrent user count

### Deployment
- [ ] Dockerfile that builds and runs the application
- [ ] `docker-compose.yml` that starts all dependencies
- [ ] Health check endpoint (`GET /health`) that verifies database and LLM connectivity
- [ ] CI/CD pipeline (GitHub Actions) that runs lint + test + build
- [ ] README with setup instructions that a stranger can follow

### Security
- [ ] Authentication on all API endpoints (except health check)
- [ ] Rate limiting on all public endpoints
- [ ] Input validation and sanitization on all user inputs
- [ ] No secrets in code, logs, or error messages
- [ ] CORS configured for specific origins (not `*`)
- [ ] Helmet.js or equivalent security headers

### Observability
- [ ] Structured logging with request IDs for tracing
- [ ] LLM call tracing with Langfuse or equivalent
- [ ] Error tracking with Sentry or equivalent
- [ ] Basic metrics: request count, latency, error rate, LLM cost

### Production Readiness
- [ ] Graceful shutdown (finish in-progress requests before stopping)
- [ ] Connection pooling for database connections
- [ ] Retry logic with exponential backoff for external API calls
- [ ] Cost tracking and alerting for LLM usage
- [ ] Data backup strategy documented

---

## Conclusion

These 7 projects represent the full spectrum of AI agent development. Building even two
or three of them will give you more practical experience than most AI engineering
bootcamps. The key is to treat each one as a real product: deploy it, monitor it, break
it, fix it, and iterate.

Your MERN stack experience is your advantage. You already know how to build production
web applications. Now you are adding the AI layer on top of that foundation. Every
Express route, every React component, every MongoDB query you have written before applies
directly here. The difference is that now your backend logic includes an LLM that reasons,
plans, and acts -- and your job is to make that LLM reliable enough to trust with real
business operations.

Go build something.
