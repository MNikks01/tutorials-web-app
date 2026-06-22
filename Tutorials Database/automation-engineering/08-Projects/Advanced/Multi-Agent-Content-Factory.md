# Multi-Agent Content Factory

## Overview

This project builds a coordinated pipeline of five specialized AI agents that collaborate to produce publication-ready blog content at scale: a Research Agent gathers facts and sources, a Writer Agent produces a full draft, an Editor Agent revises for clarity and structure, an SEO Agent optimizes for search, and a Publisher Agent formats and posts to WordPress. Each agent is a separate n8n workflow, and they communicate by passing structured JSON payloads through a central orchestration workflow.

This is the most architecturally complex project in the Advanced tier. You will implement the multi-agent orchestration pattern, inter-workflow communication, quality gates between agent steps, and idempotent publishing with rollback capability.

**Estimated build time:** 16–20 hours  
**Difficulty:** Advanced  
**Tools:** n8n, OpenAI (GPT-4o), WordPress REST API, Google Sheets

---

## Requirements

### Accounts and Credentials
- OpenAI API key with GPT-4o access (high token usage — budget $0.50–2.00 per article)
- WordPress site with Application Password (Settings → Users → Application Passwords)
- Google Sheets with Editor access
- SerpAPI key for research (Research Agent)
- n8n instance (self-hosted recommended — Cloud execution limits may apply)

### Content Brief Requirements
The factory requires a content brief per article. Minimum brief:
- Topic/keyword target
- Target audience
- Desired article length (word count)
- Tone (professional, casual, technical)
- Optional: specific points to cover, competitor articles to beat

---

## Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│                       Content Brief Input                              │
│     Google Sheets row, webhook, or Notion database page               │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                    Orchestrator Workflow                               │
│    Manages agent execution order, state, error recovery               │
│                                                                        │
│    State Machine:                                                      │
│    briefed → researching → writing → editing → seo → publishing       │
└───────────────┬───────────────────────────────────────────────────────┘
                │
     ┌──────────┴──────────────────────────────────────────────────┐
     │                                                             │
     ▼                                                             │
┌───────────────┐   ┌───────────────┐   ┌───────────────┐   ┌─────────────┐   ┌───────────────┐
│   AGENT 1     │   │   AGENT 2     │   │   AGENT 3     │   │  AGENT 4   │   │   AGENT 5     │
│   Research    │──▶│   Writer      │──▶│   Editor      │──▶│    SEO     │──▶│   Publisher   │
│               │   │               │   │               │   │            │   │               │
│ - Web search  │   │ - Full draft  │   │ - Structure   │   │ - Title    │   │ - WP format   │
│ - Sources     │   │ - Sections    │   │ - Flow        │   │ - Meta     │   │ - Images      │
│ - Facts       │   │ - Examples    │   │ - Clarity     │   │ - Keywords │   │ - Schedule    │
│ - Competitors │   │ - Voice       │   │ - Accuracy    │   │ - Links    │   │ - Publish     │
└───────────────┘   └───────────────┘   └───────────────┘   └─────────────┘   └───────────────┘
     │                   │                   │                   │                   │
     └───────────────────┴───────────────────┴───────────────────┴───────────────────┘
                                             │
                                             ▼
                                  ┌──────────────────┐
                                  │   Google Sheets   │
                                  │   Content Log     │
                                  │   (State Tracker) │
                                  └──────────────────┘
```

---

## Workflow Diagram

### Orchestrator Workflow

```
[Trigger: New Row in Google Sheets "Content Queue" (Status = "ready")]
   │
   ▼
[Function: Load Content Brief]
   │  Extract: topic, keyword, audience, length, tone, notes
   │  Assign articleId (UUID)
   │
   ▼
[Google Sheets: Update Status → "researching"]
   │
   ▼
[Execute Workflow: Research Agent]
   │  Pass: { articleId, topic, keyword, audience }
   │  Wait for result (synchronous sub-workflow call)
   │
   ▼
[Function: Validate Research Output]
   │  Must have: sources[], keyFacts[], competitorAnalysis
   │  IF incomplete: retry once or flag for manual review
   │
   ▼
[Google Sheets: Update Status → "writing"]
   │
   ▼
[Execute Workflow: Writer Agent]
   │  Pass: { articleId, brief, researchOutput }
   │
   ▼
[Function: Validate Draft]
   │  Word count check, section structure check
   │
   ▼
[Google Sheets: Update Status → "editing"]
   │
   ▼
[Execute Workflow: Editor Agent]
   │  Pass: { articleId, draft, brief }
   │
   ▼
[Google Sheets: Update Status → "seo"]
   │
   ▼
[Execute Workflow: SEO Agent]
   │  Pass: { articleId, editedArticle, keyword, brief }
   │
   ▼
[Google Sheets: Update Status → "publishing"]
   │
   ▼
[Execute Workflow: Publisher Agent]
   │  Pass: { articleId, finalArticle, seoData, brief }
   │
   ▼
[Google Sheets: Update Status → "published" + WordPress URL]
   │
   ▼
[Slack: Post to #content-team]
   "Article published: {title} — {url}"
```

---

## Step-by-Step Implementation

### Step 1: Content Queue Google Sheet

Create a sheet named **Content Factory Queue** with columns:

```
A: Article ID
B: Topic
C: Target Keyword
D: Audience
E: Word Count Target
F: Tone
G: Notes / Specific Points
H: Status
I: Research Done
J: Draft Done
K: Edited Done
L: SEO Done
M: WordPress URL
N: Published At
O: Total Tokens Used
```

Add a second sheet **Content Archive** where completed articles with full content are stored.

### Step 2: Agent 1 — Research Agent

Create workflow: `Content Factory — Research Agent`

#### Inputs (received as webhook payload or passed via Execute Workflow)
```json
{
  "articleId": "abc123",
  "topic": "How to reduce cloud infrastructure costs",
  "keyword": "reduce AWS costs",
  "audience": "DevOps engineers and engineering managers"
}
```

#### Research Agent Logic

```javascript
// Step 1: Generate targeted search queries
const researchPlanPrompt = `You are a research strategist. Generate 4 search queries to research:
Topic: ${topic}
Target keyword: ${keyword}
Audience: ${audience}

Queries should cover: overview, technical details, practical examples, and statistics.
Return JSON: {"queries": ["q1", "q2", "q3", "q4"]}`;

// Step 2: Execute searches via SerpAPI (same as AI Research Agent project)

// Step 3: Fetch and summarize top results (same approach)

// Step 4: Generate structured research report
const synthesisPrompt = `Based on these search results, compile a research brief for a blog post.

Topic: ${topic}
Sources: ${JSON.stringify(allSummaries)}

Return JSON:
{
  "keyFacts": ["fact1", "fact2", ...],
  "statistics": ["stat with source", ...],
  "competitorArticles": [{"title": "", "url": "", "mainAngle": "", "wordCount": 0}],
  "contentGaps": ["gap1", "gap2"],
  "suggestedOutline": [
    {"section": "Introduction", "angle": "..."},
    {"section": "H2 Title", "angle": "...", "subpoints": ["..."]},
    ...
  ],
  "quotableExperts": ["expert name + affiliation + quote if found"],
  "sources": [{"title": "", "url": "", "relevance": "high|medium"}]
}`;
```

#### Agent Return Value

```json
{
  "articleId": "abc123",
  "keyFacts": [...],
  "statistics": [...],
  "competitorArticles": [...],
  "contentGaps": [...],
  "suggestedOutline": [...],
  "sources": [...]
}
```

### Step 3: Agent 2 — Writer Agent

Create workflow: `Content Factory — Writer Agent`

```javascript
const { brief, researchOutput } = $input.item.json;

const systemPrompt = `You are a senior content writer specializing in technical B2B content.
You write clear, engaging articles that provide genuine value.

Writing rules:
- Use short paragraphs (2-4 sentences max)
- Include concrete examples and code snippets when relevant
- Every claim should be backed by a fact from the research
- Introduction hook: start with a problem, statistic, or surprising fact
- Use subheadings every 300-400 words
- Include a clear conclusion with actionable takeaways`;

const writerPrompt = `Write a complete blog post on:

Topic: ${brief.topic}
Target keyword: ${brief.keyword}
Audience: ${brief.audience}
Target length: ${brief.wordCount} words
Tone: ${brief.tone}

Research to incorporate:
Key facts: ${researchOutput.keyFacts.slice(0, 8).join('\n')}
Statistics to use: ${researchOutput.statistics.slice(0, 5).join('\n')}

Suggested outline to follow:
${researchOutput.suggestedOutline.map(s => `- ${s.section}: ${s.angle}`).join('\n')}

Content gaps to address (differentiate from competitors):
${researchOutput.contentGaps.join('\n')}

Return JSON:
{
  "title": "...",
  "metaDescription": "...",
  "content": "Full markdown article",
  "wordCount": number,
  "sectionsUsed": ["Introduction", "H2..."],
  "factsIncorporated": number
}`;
```

### Step 4: Agent 3 — Editor Agent

The Editor Agent performs a structured review and revision pass:

```javascript
const systemPrompt = `You are a senior editor at a top tech publication.
Your job is to improve drafts without changing the author's voice.

Edit for:
1. Clarity: rewrite any confusing sentences
2. Flow: ensure smooth transitions between sections
3. Accuracy: flag any claims that seem unsupported
4. Completeness: identify missing context or unexplained terms
5. Engagement: improve weak introductions, add hooks where missing`;

const editorPrompt = `Edit this article and return the improved version.

Original article:
${draft.content}

Editing instructions:
- Maintain approximately the same word count (±10%)
- Do NOT change the overall structure
- Focus on clarity and engagement improvements
- The target audience is: ${brief.audience}

Return JSON:
{
  "editedContent": "full improved markdown",
  "changesSummary": ["change1", "change2", ...],
  "flaggedIssues": ["any claims to verify", ...],
  "title": "improved title if different",
  "wordCount": number,
  "qualityScore": 0-10
}`;
```

### Step 5: Agent 4 — SEO Agent

```javascript
const systemPrompt = `You are an SEO specialist. Your job is to optimize content for search without making it unnatural.`;

const seoPrompt = `Optimize this article for the target keyword.

Target keyword: ${brief.keyword}
Article: ${editedContent}

Tasks:
1. Check keyword placement in title, first 100 words, subheadings
2. Suggest keyword variations (LSI keywords) to include naturally
3. Optimize meta title (55-60 chars) and meta description (150-160 chars)
4. Identify internal linking opportunities (topics to link to)
5. Suggest external authoritative sources to link to
6. Check for featured snippet opportunity (add a concise definition if applicable)

Return JSON:
{
  "seoOptimizedContent": "full markdown with natural keyword placements",
  "metaTitle": "...",
  "metaDescription": "...",
  "targetKeyword": "${brief.keyword}",
  "secondaryKeywords": ["kw1", "kw2", ...],
  "suggestedInternalLinks": [{"anchor": "...", "topicToLinkTo": "..."}],
  "suggestedExternalLinks": [{"anchor": "...", "url": "...", "reason": "..."}],
  "keywordDensity": 0.0-5.0,
  "readabilityScore": "estimated Flesch-Kincaid grade level"
}`;
```

### Step 6: Agent 5 — Publisher Agent

The Publisher Agent formats the markdown content for WordPress and publishes it:

```javascript
// Convert markdown to HTML (WordPress accepts HTML or you can use Gutenberg blocks)
function markdownToHtml(markdown) {
  // Simple converter — for production use a library like marked.js
  return markdown
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^([^<\n].+)$/gm, '<p>$1</p>');
}

// WordPress REST API call
const wpPost = {
  title: seoData.metaTitle,
  content: markdownToHtml(seoData.seoOptimizedContent),
  status: brief.publishImmediately ? 'publish' : 'draft',
  slug: brief.keyword.toLowerCase().replace(/\s+/g, '-'),
  meta: {
    _yoast_wpseo_title: seoData.metaTitle,
    _yoast_wpseo_metadesc: seoData.metaDescription,
    _yoast_wpseo_focuskw: seoData.targetKeyword,
  },
  categories: [brief.categoryId],
  tags: seoData.secondaryKeywords,
};

// POST https://yoursite.com/wp-json/wp/v2/posts
// Authorization: Basic base64(username:applicationPassword)
```

---

## Node Configuration Details

### Inter-Workflow Communication in n8n

Use the **Execute Workflow** node to call sub-workflows synchronously:

1. In each Agent workflow, add a **Respond to Webhook** node at the end to return results.
2. In the Orchestrator, use **Execute Workflow** node:
   - Set **Workflow**: [Agent Workflow Name]
   - Set **Wait for Sub-Workflow**: true (synchronous)
   - Pass input as JSON

For the n8n Cloud / self-hosted with multiple workers, use a **Webhook** trigger in each Agent and call via HTTP Request from the Orchestrator for better reliability.

### Token Budget Management

Each article consumes significant tokens. Track and limit:

```javascript
// In Orchestrator — accumulate token counts
const researchTokens = $('Research Agent').first().json.tokenUsage || 0;
const writerTokens = $('Writer Agent').first().json.tokenUsage || 0;
const editorTokens = $('Editor Agent').first().json.tokenUsage || 0;
const seoTokens = $('SEO Agent').first().json.tokenUsage || 0;

const totalTokens = researchTokens + writerTokens + editorTokens + seoTokens;
const estimatedCost = (totalTokens / 1000000) * 15; // GPT-4o output rate

if (estimatedCost > process.env.MAX_ARTICLE_COST) {
  throw new Error(`Article cost $${estimatedCost.toFixed(2)} exceeds limit`);
}
```

### Retry and Fallback Logic

Each agent should have retry capability. In the Orchestrator:

```javascript
async function executeAgentWithRetry(agentName, input, maxRetries = 2) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await executeWorkflow(agentName, input);
      if (validateAgentOutput(agentName, result)) {
        return result;
      }
      throw new Error(`Agent output validation failed on attempt ${attempt}`);
    } catch (e) {
      if (attempt === maxRetries) {
        // Update Google Sheet status to "failed_at_{agentName}"
        // Notify Slack
        throw e;
      }
      await sleep(2000 * attempt); // Exponential backoff
    }
  }
}
```

---

## Testing Strategy

### Test Each Agent Independently

Test each agent workflow with a fixed input before wiring the Orchestrator:

1. **Research Agent test:** Input topic = "JavaScript async/await explained"
   - Verify: Returns 4+ key facts, 2+ statistics, suggested outline
   
2. **Writer Agent test:** Use Research Agent's output from test 1
   - Verify: Article is 800+ words, has multiple H2 sections, includes facts
   
3. **Editor Agent test:** Use Writer output
   - Verify: Returns quality score > 6, changesSummary has entries

4. **SEO Agent test:** Use Editor output, keyword = "async await javascript"
   - Verify: Keyword in title, meta description 150-160 chars

5. **Publisher Agent test:** Use SEO output
   - Verify: WordPress draft created successfully, slug correct

### End-to-End Test

Run the full pipeline on a simple topic (e.g., "What is REST API") with a short target length (500 words) to minimize cost during testing.

### Quality Benchmarks

Before going to production, establish minimum quality standards:
- Editor quality score >= 7/10
- Word count within 15% of target
- Keyword density 0.5–2.5%
- All sources accessible (URLs return 200)

---

## Deployment

### WordPress Application Password

1. WordPress Admin → Users → [Your User] → Application Passwords.
2. Create a password named `n8n Content Factory`.
3. Use it in n8n as HTTP Basic Auth: `username:applicationPassword` (base64 encoded).

### Publishing Schedule

For scheduled publication (not immediate publish):
```javascript
// Schedule post for optimal time
const publishTime = getNextPublishSlot(); // Mon/Wed/Fri 9 AM
wpPost.date = publishTime.toISOString();
wpPost.status = 'future'; // WordPress "future" status for scheduled posts
```

### Production Checklist

- [ ] All 5 agent workflows created and tested independently
- [ ] Orchestrator wires all agents in correct order
- [ ] Google Sheets content queue and archive configured
- [ ] WordPress Application Password set up
- [ ] Max article cost limit configured
- [ ] Slack notification on completion and failure
- [ ] Test article published to WordPress draft (not public)
- [ ] Token usage logged per article for cost tracking

---

## Common Issues

### Issue: Writer Produces Off-Topic Content

**Symptom:** Draft doesn't follow the outline from the Research Agent.

**Fix:** Increase the outline adherence instruction. Add a validation in the Orchestrator:
```javascript
const requiredSections = researchOutput.suggestedOutline.map(s => s.section);
const draftContent = writerOutput.content;
const missingSections = requiredSections.filter(s => 
  !draftContent.toLowerCase().includes(s.toLowerCase())
);
if (missingSections.length > 2) {
  // Re-run writer with explicit instruction to include missing sections
}
```

### Issue: WordPress API Returns 401

**Symptom:** Publisher Agent fails with authentication error.

**Fix:**
1. Confirm the WordPress user has `editor` or `administrator` role.
2. Ensure Application Passwords is enabled (check wp-config.php for `DISABLE_WP_APPLICATION_PASSWORDS`).
3. Encode credentials correctly: `base64('username:apppassword')`.
4. Use `https://` not `http://` — some hosts reject basic auth over plain HTTP.

### Issue: Article Published with Raw Markdown

**Symptom:** WordPress post shows `## heading` instead of an actual heading.

**Fix:** Use the WordPress Blocks (Gutenberg) format instead of raw HTML, or ensure your markdown-to-HTML conversion is correct. The safest approach for WordPress is to use the Classic Editor and pass clean HTML.

### Issue: Pipeline Stops Mid-Way on Large Articles

**Symptom:** Orchestrator stops at Writer Agent for long articles (2000+ words).

**Fix:** n8n has a default execution timeout. For long-running pipelines:
- Self-hosted: Set `EXECUTIONS_TIMEOUT` environment variable to 1800 (30 minutes)
- n8n Cloud: Break the pipeline into smaller segments that each fit within execution limits

---

## Extensions

### 1. Human Review Gate

Between Editor and SEO Agent, add a Human Review step:
- Send the edited draft to a Slack channel with Approve/Reject/Request Changes buttons
- Wait for the response (use n8n's Wait node or a second webhook)
- Only proceed to SEO if approved

### 2. Image Generation

Before publishing, have the SEO Agent also suggest 3 image prompts for the article. Call DALL-E to generate a featured image and section images. Upload them to WordPress's media library and insert them at appropriate points in the article.

### 3. Social Media Distribution

After publishing, automatically trigger the Social Media Scheduler workflow (from the Intermediate projects) to schedule promotional posts across Twitter and LinkedIn with snippets from the article.

### 4. Performance Feedback Loop

After 30 days, fetch the article's Google Search Console impressions and clicks via the GSC API. Feed this performance data back into the system to improve future articles — if an article ranks well, analyze what made it successful and inject those patterns into future Writer Agent prompts.

### 5. Content Refresh Workflow

Build a 6th "Refresher Agent" that runs quarterly: checks top-performing articles for outdated statistics and broken links, regenerates stale sections, and republishes the improved version with a "Last Updated" date.
