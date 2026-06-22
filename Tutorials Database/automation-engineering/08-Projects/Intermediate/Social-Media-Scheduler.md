# Social Media Content Scheduler

## Overview

This project builds a complete content operations pipeline: your editorial team manages a content calendar in Notion, n8n watches for scheduled posts, publishes them across Twitter/X and LinkedIn at the right time, tracks engagement metrics 24 hours post-publish, and compiles a weekly performance report in Google Sheets. The system decouples content creation from distribution, letting writers work in a familiar tool while automation handles the technical publishing work.

You will learn how to use Notion as a structured data source, work with multiple social platform APIs in one workflow, implement time-based scheduling with n8n's scheduler, and build a feedback loop by collecting post-publish analytics.

**Estimated build time:** 6–10 hours  
**Difficulty:** Intermediate  
**Tools:** n8n, Notion, Twitter/X API v2, LinkedIn API (or Buffer), Google Sheets

---

## Requirements

### Accounts and Credentials
- Notion workspace with Admin or Member access
- Notion Integration Token with read/write access to the content database
- Twitter/X Developer Account with OAuth 2.0 app (or use Buffer API as intermediary)
- LinkedIn Developer App with `w_member_social` and `r_organization_social` scopes
- Google Sheets with Editor access
- n8n instance

### Twitter/X API Requirements
- Basic tier ($100/month) required for posting via API v2
- Free tier only allows read access
- Alternative: Use Buffer (free tier: 3 channels, 10 posts queued) to avoid direct Twitter API costs

### Content Calendar Notion Schema
Your Notion database must have these properties:

| Property | Type | Purpose |
|---|---|---|
| Title | Title | Post headline / content |
| Status | Select | draft / ready / scheduled / published / failed |
| Scheduled Time | Date | When to publish (with time) |
| Platform | Multi-select | twitter, linkedin, instagram |
| Content | Rich Text | Full post text |
| Image URL | URL | Optional image to attach |
| Tags | Multi-select | Content categories |
| Published URLs | URL | Filled after publishing |
| Engagement Score | Number | Filled after 24h analytics |

---

## Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                       Content Creation                             │
│                                                                    │
│   Writer creates post in Notion with Status: "ready"              │
│   Sets Scheduled Time to desired publish datetime                  │
└──────────────────────────────────┬─────────────────────────────────┘
                                   │ Notion Database
                                   │
┌──────────────────────────────────▼─────────────────────────────────┐
│                      n8n Scheduling Layer                          │
│                                                                    │
│  ┌───────────────────────────────────────────────────────────────┐ │
│  │         Workflow 1: Content Publisher (every 5 min)          │ │
│  │                                                               │ │
│  │  Poll Notion → Find posts due now → Publish → Update Status  │ │
│  └───────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ┌───────────────────────────────────────────────────────────────┐ │
│  │         Workflow 2: Engagement Tracker (every 6 hours)       │ │
│  │                                                               │ │
│  │  Find posts published 24h ago → Fetch metrics → Update Sheet │ │
│  └───────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ┌───────────────────────────────────────────────────────────────┐ │
│  │         Workflow 3: Weekly Report (Monday 9 AM)              │ │
│  │                                                               │ │
│  │  Aggregate Sheet data → Build charts → Post to Slack        │ │
│  └───────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────┬─────────────────────────────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              ▼                    ▼                    ▼
     ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
     │  Twitter/X   │    │  LinkedIn    │    │  Google      │
     │  API v2      │    │  API         │    │  Sheets      │
     └──────────────┘    └──────────────┘    └──────────────┘
```

---

## Workflow Diagram

### Workflow 1 — Content Publisher

```
[Schedule: Every 5 Minutes]
   │
   ▼
[Notion: Query Database]
   │  Filter: Status = "ready"
   │           Scheduled Time <= NOW (current time)
   │           Scheduled Time >= (NOW - 10 minutes) [tolerance window]
   │
   ▼
[IF: Any posts found?]
   │
   └── YES ↓
[Loop: For each post]
   │
   ▼
[Function: Prepare Post Content]
   │  - Extract text for each platform
   │  - Truncate for Twitter if needed (280 chars)
   │  - Format hashtags
   │
   ▼
[Switch: Platform(s)]
   ├── twitter  → [HTTP: POST to Twitter API v2]
   ├── linkedin → [HTTP: POST to LinkedIn API]
   └── both     → [Parallel branches via Merge node]
        │
        ▼
[Function: Collect Published URLs]
   │  Gather tweet URL, LinkedIn post URL
   │
   ▼
[Notion: Update Page]
   │  Status → "published"
   │  Published URLs → collected URLs
   │  Published At → current timestamp
   │
   ▼
[Google Sheets: Log Published Post]
```

### Workflow 2 — Engagement Tracker

```
[Schedule: Every 6 Hours]
   │
   ▼
[Google Sheets: Get Posts Published 20-28 Hours Ago]
   │  (24h tracking window with tolerance)
   │
   ▼
[Loop: For each post]
   │
   ▼
[Switch: Platform]
   ├── twitter  → [HTTP: GET Twitter Tweet Metrics]
   └── linkedin → [HTTP: GET LinkedIn Post Statistics]
        │
        ▼
[Function: Calculate Engagement Score]
   │  Score = likes + (comments * 3) + (shares * 5) + (clicks * 2)
   │
   ▼
[Google Sheets: Update Row with Metrics]
   │
   ▼
[Notion: Update Engagement Score Property]
```

### Workflow 3 — Weekly Report

```
[Schedule: Monday 9:00 AM]
   │
   ▼
[Google Sheets: Read Last 7 Days of Posts]
   │
   ▼
[Function: Aggregate Metrics]
   │  - Total posts by platform
   │  - Average engagement per post
   │  - Best performing post
   │  - Total reach/impressions
   │  - Top hashtags
   │
   ▼
[Google Sheets: Append Weekly Summary Row]
   │
   ▼
[Slack: Post Weekly Report to #marketing]
```

---

## Step-by-Step Implementation

### Step 1: Set Up Notion Integration

1. Go to [notion.so/my-integrations](https://www.notion.so/my-integrations) → New Integration.
2. Name: `Content Scheduler`, Workspace: your workspace.
3. Capabilities: Read content, Update content, Insert content.
4. Copy the Internal Integration Token.
5. In your Notion content calendar database: click `...` → Connections → Connect to `Content Scheduler`.
6. Copy the database ID from the database URL:
   `https://notion.so/YOUR-DATABASE-ID?v=...`

### Step 2: Set Up Twitter/X API

1. Create a project at [developer.twitter.com](https://developer.twitter.com).
2. Create an App under the project.
3. Set up OAuth 2.0 with these scopes: `tweet.write`, `tweet.read`, `users.read`.
4. Generate Access Token and Refresh Token.
5. Store in n8n as HTTP Header Auth credentials:
   - Name: `Twitter API v2`
   - Header: `Authorization`  
   - Value: `Bearer YOUR_BEARER_TOKEN`

**Alternative — Buffer API (simpler):**
If you want to avoid the Twitter API cost, use Buffer:
1. Create a Buffer account, connect your Twitter and LinkedIn.
2. Get your Buffer API key from [buffer.com/developers](https://buffer.com/developers).
3. Use `POST https://api.bufferapp.com/1/updates/create.json` to schedule posts.

### Step 3: Set Up LinkedIn API

LinkedIn's API is restrictive. Two options:

**Option A — Official LinkedIn API:**
1. Create a LinkedIn App at [developer.linkedin.com](https://developer.linkedin.com).
2. Request `Share on LinkedIn` and `Sign In with LinkedIn` products.
3. Get OAuth 2.0 credentials with scope `w_member_social`.
4. Posts are made to the `/v2/ugcPosts` endpoint.

**Option B — LinkedIn via Buffer:**
Connect your LinkedIn to Buffer (same as Twitter), use one API for both platforms.

### Step 4: Build Workflow 1 — Content Publisher

#### Node 1 — Schedule Trigger

- **Interval:** Every 5 minutes

#### Node 2 — Notion: Query Database

- **Node type:** Notion
- **Operation:** Get Many (Database Items)
- **Database ID:** Your content calendar database ID
- **Filters:**
  ```json
  {
    "and": [
      {
        "property": "Status",
        "select": { "equals": "ready" }
      },
      {
        "property": "Scheduled Time",
        "date": { "on_or_before": "{{ new Date().toISOString() }}" }
      }
    ]
  }
  ```
- **Limit:** 10 (process up to 10 posts per run)

#### Node 3 — Function: Prepare Content

```javascript
const page = $input.item.json;
const props = page.properties;

// Extract rich text content
function extractText(richTextArray) {
  if (!richTextArray || !Array.isArray(richTextArray)) return '';
  return richTextArray.map(rt => rt.plain_text || rt.text?.content || '').join('');
}

const fullContent = extractText(props.Content?.rich_text);
const title = extractText(props.Title?.title);
const platforms = props.Platform?.multi_select?.map(p => p.name.toLowerCase()) || [];
const imageUrl = props['Image URL']?.url || null;
const tags = props.Tags?.multi_select?.map(t => t.name) || [];

// Format hashtags
const hashtags = tags.map(t => '#' + t.replace(/\s+/g, '')).join(' ');

// Twitter content — max 280 chars
// Reserve 24 chars for URL if we're attaching one, 30 for hashtags
const twitterMaxContent = 280 - (imageUrl ? 0 : 0) - hashtags.length - 2;
let twitterContent = fullContent;
if (twitterContent.length + hashtags.length + 2 > 280) {
  twitterContent = fullContent.substring(0, 250 - hashtags.length) + '...\n\n' + hashtags;
} else {
  twitterContent = fullContent + '\n\n' + hashtags;
}

// LinkedIn content — up to 3000 chars
const linkedinContent = fullContent + '\n\n' + hashtags;

return {
  json: {
    pageId: page.id,
    title,
    fullContent,
    twitterContent,
    linkedinContent,
    imageUrl,
    platforms,
    hashtags,
    scheduledTime: props['Scheduled Time']?.date?.start,
  }
};
```

#### Node 4 — HTTP Request: Post to Twitter

- **URL:** `https://api.twitter.com/2/tweets`
- **Method:** POST
- **Auth:** OAuth 2.0 (Twitter credential)
- **Body (JSON):**
```json
{
  "text": "{{ $json.twitterContent }}"
}
```

For tweets with images, first upload the image using the media upload endpoint, then reference the media_id:
```
POST https://upload.twitter.com/1.1/media/upload.json
```

#### Node 5 — HTTP Request: Post to LinkedIn

```javascript
// Build the request body in a Function node
const item = $input.item.json;

// Get your LinkedIn person URN from profile
const personUrn = process.env.LINKEDIN_PERSON_URN; // e.g. "urn:li:person:abc123"

const body = {
  author: personUrn,
  lifecycleState: "PUBLISHED",
  specificContent: {
    "com.linkedin.ugc.ShareContent": {
      shareCommentary: {
        text: item.linkedinContent
      },
      shareMediaCategory: item.imageUrl ? "IMAGE" : "NONE",
      ...(item.imageUrl ? {
        media: [{
          status: "READY",
          description: { text: item.title },
          originalUrl: item.imageUrl,
        }]
      } : {})
    }
  },
  visibility: {
    "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"
  }
};

return { json: { ...item, linkedinRequestBody: body } };
```

- **URL:** `https://api.linkedin.com/v2/ugcPosts`
- **Method:** POST
- **Auth:** Header Auth (Bearer LinkedIn token)

#### Node 6 — Function: Collect Published URLs

```javascript
const originalPost = $('Prepare Content').first().json;
const twitterResult = $('Post to Twitter').first().json;
const linkedinResult = $('Post to LinkedIn').first().json;

const tweetId = twitterResult.data?.id;
const twitterHandle = process.env.TWITTER_HANDLE;
const twitterUrl = tweetId ? `https://twitter.com/${twitterHandle}/status/${tweetId}` : null;

const linkedinPostId = linkedinResult.id;
const linkedinUrl = linkedinPostId ? `https://www.linkedin.com/feed/update/${linkedinPostId}` : null;

return {
  json: {
    ...originalPost,
    tweetId,
    twitterUrl,
    linkedinPostId,
    linkedinUrl,
    publishedAt: new Date().toISOString(),
  }
};
```

#### Node 7 — Notion: Update Page

- **Operation:** Update Page
- **Page ID:** `{{ $json.pageId }}`
- **Properties:**
  - Status: `published`
  - Published URLs: `{{ $json.twitterUrl || '' }} {{ $json.linkedinUrl || '' }}`

#### Node 8 — Google Sheets: Log

Append a row with: timestamp, title, platform, tweetId, linkedinPostId, twitterUrl, linkedinUrl, scheduledTime, publishedAt.

---

## Node Configuration Details

### Polling Window for Scheduled Posts

The workflow runs every 5 minutes and looks for posts with `Scheduled Time <= now`. To avoid re-processing already-published posts, the Notion filter also requires `Status = ready`. Once published, the page is updated to `Status = published`, so it won't be picked up again.

If n8n is down for a period, posts will be published when n8n comes back up (with a delay). If this is unacceptable, add a `Scheduled Time >= (now - 30 minutes)` filter to skip posts more than 30 minutes overdue.

### Twitter API Rate Limits

| Endpoint | Limit |
|---|---|
| POST /2/tweets | 300 per 15-minute window per user |
| GET /2/tweets/:id | 300 per 15-minute window |

For an editorial team publishing a few posts per day, you'll never approach these limits.

### LinkedIn API Rate Limits

- 100 requests per day on the Marketing Developer Platform
- 500 requests per day on the Partner Program
- Space out LinkedIn calls with a 1-second Wait node

---

## Testing Strategy

### Testing the Publisher

1. Create a Notion page with:
   - Status: `ready`
   - Scheduled Time: 2 minutes from now
   - Content: `Test post from n8n automation`
   - Platform: `twitter`
2. Wait for the next 5-minute poll.
3. Check Twitter — tweet should appear.
4. Check Notion — Status should be `published`.
5. Check Google Sheet — row should be appended.

### Testing Engagement Tracking

1. Find a post published ~24 hours ago in your Sheet.
2. Manually trigger Workflow 2.
3. Verify the Sheet row is updated with likes, retweets, impressions.

### Edge Case Tests

| Scenario | Expected Behavior |
|---|---|
| Post content > 280 chars for Twitter | Truncated with `...` + hashtags |
| No image URL | Post published as text only |
| Twitter API error | Status set to `failed`, Slack alert |
| Both platforms selected | Both publish, both URLs stored |
| Scheduled time in the past (> 30 min) | Skip if staleness filter enabled |

---

## Deployment

### Environment Variables

```bash
NOTION_TOKEN=secret_xxxx
NOTION_DATABASE_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
TWITTER_BEARER_TOKEN=AAAAAAAAAAAAAAAAAAAAAxxxx
TWITTER_HANDLE=yourtwitterhandle
LINKEDIN_TOKEN=AQxxxxxx
LINKEDIN_PERSON_URN=urn:li:person:xxxxxxx
BUFFER_ACCESS_TOKEN=xxxxx  # If using Buffer instead
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/xxx
GOOGLE_SHEET_ID=1BxiMVs0XRAxxxxxx
```

### Production Checklist

- [ ] Notion integration connected to content database
- [ ] Twitter app approved for write access
- [ ] LinkedIn API scopes include `w_member_social`
- [ ] All three workflows are Active
- [ ] Test post published successfully to all platforms
- [ ] Engagement tracking running and updating Sheet
- [ ] Error notifications configured (Slack alert on failure)
- [ ] Content team briefed on Notion database schema
- [ ] Scheduled Time property in Notion uses correct timezone

---

## Common Issues

### Issue: Posts Publish Twice

**Symptom:** Duplicate tweets or LinkedIn posts.

**Fix:** The race condition happens if n8n has two simultaneous executions (can happen on Cloud with high frequency scheduling). Add a static data lock:
```javascript
const lock = await $workflow.getStaticData('node', 'publishing');
if (lock) return []; // Another execution is in progress
await $workflow.setStaticData('node', 'publishing', true);
// ... publish ...
await $workflow.setStaticData('node', 'publishing', false);
```

Also ensure Notion status is updated to `published` before the next poll runs (use Execute Workflow synchronously).

### Issue: Notion Filter Returns No Results Even When Posts Are Ready

**Symptom:** Posts have Status=ready and past Scheduled Time but aren't picked up.

**Fix:** Notion date filters are timezone-sensitive. Ensure the date in the Notion page is stored with timezone information, not as a date-only value. Use ISO 8601 with timezone: `2024-10-15T14:00:00-05:00`.

### Issue: Twitter 403 Forbidden

**Symptom:** Tweet requests return 403.

**Fix:**
1. Your app doesn't have write permissions — go to Twitter Developer Portal → App → User authentication settings → enable Read and Write.
2. The OAuth token was generated before enabling write permissions — regenerate the access token.
3. You're on the free tier — upgrade to Basic ($100/month) for posting.

### Issue: LinkedIn Post Rejected (422)

**Symptom:** LinkedIn API returns 422 with `INVALID_REQUEST`.

**Fix:**
1. The `author` URN format may be wrong. Fetch your correct URN:
   `GET https://api.linkedin.com/v2/me?fields=id`
   Then URN = `urn:li:person:{id}`
2. Content may contain special characters that need escaping.
3. Image URL must be publicly accessible — LinkedIn cannot fetch images behind authentication.

---

## Extensions

### 1. AI Content Generation

Add a content generation step: writer creates a brief in Notion (just the topic and key points), n8n calls OpenAI to generate full post text, creates platform-specific variants, writes them back to Notion for human review before publishing.

### 2. Automatic Thread Creation

For long-form content, automatically split into Twitter threads:
```javascript
function splitIntoThread(content, maxChars = 270) {
  const sentences = content.split(/(?<=[.!?])\s+/);
  const tweets = [];
  let current = '';
  for (const sentence of sentences) {
    if ((current + sentence).length <= maxChars) {
      current += (current ? ' ' : '') + sentence;
    } else {
      if (current) tweets.push(current);
      current = sentence;
    }
  }
  if (current) tweets.push(current);
  return tweets.map((t, i) => `${i + 1}/${tweets.length} ${t}`);
}
```

### 3. Competitor Monitoring

Add a parallel workflow that monitors competitor Twitter accounts for trending topics using the Twitter search API, surfaces insights in Slack to help the content team capitalize on trending conversations.

### 4. Image Generation

Integrate with DALL-E or Stable Diffusion to auto-generate social media images from the post title when no image URL is provided. Store the generated image URL in Notion before publishing.

### 5. Multi-Workspace Support

Parameterize the workflow to support multiple Notion workspaces / social accounts (e.g., for an agency managing multiple clients). Use a client ID field in the Notion database to route each post to the correct social accounts and Google Sheet tab.
