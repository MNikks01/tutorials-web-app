# Agent Memory

## Why Memory Matters

Without memory, every conversation starts from zero. The user has to re-explain who they are, what they prefer, and what they talked about last time. This makes agents frustrating to use for anything beyond one-off tasks.

```
Without Memory:
  User: "Make the email shorter"
  Agent: "I'd be happy to help! Could you share the email you'd like shortened?"
  User: "...the one we just discussed"
  Agent: "I don't have access to our previous conversation..."

With Memory:
  User: "Make the email shorter"
  Agent: "Sure. Here's a condensed version of the outreach email to Sarah Chen
          that you drafted 10 minutes ago..."
```

Memory is what transforms a stateless Q&A bot into an assistant that feels like it actually knows you.

---

## Types of Memory

```
┌─────────────────────────────────────────────────────────────┐
│                    MEMORY TAXONOMY                           │
│                                                             │
│  ┌─────────────────────────┐  ┌──────────────────────────┐ │
│  │    SHORT-TERM MEMORY    │  │    LONG-TERM MEMORY      │ │
│  │                         │  │                          │ │
│  │  Lives in the current   │  │  Persists across         │ │
│  │  conversation context   │  │  conversations           │ │
│  │                         │  │                          │ │
│  │  • Conversation buffer  │  │  • User preferences      │ │
│  │  • Recent tool results  │  │  • Past conversations    │ │
│  │  • Current task state   │  │  • Learned facts         │ │
│  │                         │  │  • User profile          │ │
│  └─────────────────────────┘  └──────────────────────────┘ │
│                                                             │
│  ┌─────────────────────────┐  ┌──────────────────────────┐ │
│  │   EPISODIC MEMORY       │  │   SEMANTIC MEMORY        │ │
│  │                         │  │                          │ │
│  │  Specific events:       │  │  General knowledge:      │ │
│  │  "Last Tuesday, user    │  │  "User prefers formal    │ │
│  │  asked about pricing"   │  │  tone in all emails"     │ │
│  │                         │  │                          │ │
│  └─────────────────────────┘  └──────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Short-Term Memory (In-Context)
Lives inside the current LLM context window. All messages in the current conversation are passed to the LLM on every call. This is free and automatic — every chatbot has this by default.

**Limitation**: Context windows have token limits. A conversation can only hold so much history before old messages get truncated.

### Long-Term Memory (External Store)
Persisted to a database or vector store. Survives across sessions. Retrieved and injected into context when needed.

**Types of long-term memory:**
- **Semantic**: Facts and preferences ("User is a software developer, prefers Python examples")
- **Episodic**: Specific events ("On 2024-01-15, user mentioned they use AWS for infrastructure")
- **Procedural**: How to do things ("User's preferred email format: subject in ALL CAPS, bullet points, no greetings")

---

## Short-Term Memory Implementations

### Conversation Buffer
Keep the full conversation history. Simple, lossless, but expensive for long conversations.

```javascript
// Buffer memory — full history
class ConversationBuffer {
  constructor() {
    this.messages = [];
    this.maxTokens = 4000; // Soft limit
  }

  addMessage(role, content) {
    this.messages.push({ role, content, timestamp: Date.now() });
  }

  getContext() {
    return this.messages; // Return everything
  }

  getTokenEstimate() {
    // Rough estimate: 1 token ≈ 4 characters
    const totalChars = this.messages.reduce((sum, m) => sum + m.content.length, 0);
    return Math.ceil(totalChars / 4);
  }
}
```

**Use when**: Conversations are short (<20 messages), every detail matters, you have a large context window model.

### Sliding Window Buffer
Keep only the last N messages. Oldest messages fall off.

```javascript
class SlidingWindowBuffer {
  constructor(windowSize = 10) {
    this.messages = [];
    this.windowSize = windowSize;
  }

  addMessage(role, content) {
    this.messages.push({ role, content });
    // Keep only the last N messages
    if (this.messages.length > this.windowSize) {
      this.messages = this.messages.slice(-this.windowSize);
    }
  }

  getContext() {
    return this.messages;
  }
}
```

**Use when**: Memory should fade naturally over time, conversations are open-ended, most recent context matters most.

### Summary Memory
Periodically summarize old messages and replace them with the summary. Dramatically reduces token usage.

```javascript
class SummaryMemory {
  constructor(llm, maxMessages = 10) {
    this.llm = llm;
    this.messages = [];
    this.summary = null;
    this.maxMessages = maxMessages;
  }

  async addMessage(role, content) {
    this.messages.push({ role, content });

    // When we exceed the threshold, summarize the oldest half
    if (this.messages.length > this.maxMessages) {
      await this.compress();
    }
  }

  async compress() {
    const toSummarize = this.messages.slice(0, this.maxMessages / 2);
    const summaryPrompt = `Summarize this conversation excerpt in 3-5 bullet points,
    preserving all important facts, decisions, and context:
    ${toSummarize.map(m => `${m.role}: ${m.content}`).join('\n')}`;

    const newSummary = await this.llm.complete(summaryPrompt);

    // Combine with existing summary
    this.summary = this.summary
      ? `Previous context:\n${this.summary}\n\nRecent context:\n${newSummary}`
      : newSummary;

    // Keep only the recent messages
    this.messages = this.messages.slice(this.maxMessages / 2);
  }

  getContext() {
    const context = [];
    if (this.summary) {
      context.push({
        role: 'system',
        content: `Summary of earlier conversation:\n${this.summary}`
      });
    }
    return context.concat(this.messages);
  }
}
```

**Use when**: Conversations can be very long, older context is less important than recent, token cost is a concern.

---

## Long-Term Memory Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    LONG-TERM MEMORY SYSTEM                    │
│                                                              │
│  On every user message:                                      │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 1. RETRIEVE: Search memory for relevant context     │    │
│  │    "What do I know about this user / this topic?"   │    │
│  └─────────────────────────────────────────────────────┘    │
│                           │                                  │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 2. AUGMENT: Add retrieved memories to prompt        │    │
│  │    "User context: ..."                              │    │
│  └─────────────────────────────────────────────────────┘    │
│                           │                                  │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 3. RESPOND: LLM generates response with context     │    │
│  └─────────────────────────────────────────────────────┘    │
│                           │                                  │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 4. STORE: Extract and save new facts/preferences    │    │
│  │    Run async — doesn't block the response           │    │
│  └─────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
```

### Memory Extraction

After each interaction, extract what's worth remembering:

```javascript
async function extractMemories(conversation, llm) {
  const extractionPrompt = `Review this conversation and extract facts worth remembering about the user.
  
Conversation:
${conversation.map(m => `${m.role}: ${m.content}`).join('\n')}

Extract:
1. User preferences (tools they use, communication style, technical level)
2. Important facts (their role, company, use case)
3. Decisions made (what they chose, what they rejected)
4. Upcoming plans (things they mentioned doing in the future)

Return as JSON array:
[
  {
    "type": "preference|fact|decision|plan",
    "content": "The specific thing to remember",
    "importance": "high|medium|low",
    "expires_at": null  // or ISO date if this is time-sensitive
  }
]

Only extract genuinely useful facts. Do not extract generic pleasantries.`;

  const response = await llm.complete(extractionPrompt);

  try {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  } catch {
    return [];
  }
}
```

### Memory Storage Schema

```javascript
// PostgreSQL schema for long-term memory
const memorySchema = `
CREATE TABLE agent_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  session_id TEXT,
  memory_type TEXT NOT NULL,  -- 'preference', 'fact', 'episodic', 'semantic'
  content TEXT NOT NULL,
  embedding VECTOR(1536),     -- For semantic search
  importance TEXT DEFAULT 'medium',
  created_at TIMESTAMP DEFAULT NOW(),
  accessed_at TIMESTAMP DEFAULT NOW(),
  access_count INTEGER DEFAULT 0,
  expires_at TIMESTAMP,
  metadata JSONB
);

CREATE INDEX ON agent_memories(user_id);
CREATE INDEX ON agent_memories USING ivfflat (embedding vector_cosine_ops);
`;
```

---

## Memory in n8n: Available Nodes

n8n provides several memory nodes that connect to the AI Agent node's "Memory" input:

### 1. Simple Memory (In-Memory)
- Stores conversation in RAM
- Lost when workflow restarts
- Good for testing and short sessions

**Configuration**: Just connect it. No setup required.

**Limitation**: Not persistent. Every new workflow execution starts fresh.

### 2. Window Buffer Memory
- Keeps last N messages
- Lost on restart (in-memory)
- Configurable window size

**Configuration**: Set "Context Window Length" (default: 5 exchanges = 10 messages)

### 3. Postgres Chat Memory
- Persistent across sessions
- Uses session ID to separate conversations
- Survives restarts

**n8n configuration:**
```
Node: Postgres Chat Memory
- Connection: [Your Postgres credential]
- Session ID: {{ $('Webhook').item.json.session_id }}
- Table Name: chat_histories
- Context Window Length: 10
```

**Required Postgres table** (n8n creates this automatically if it doesn't exist):
```sql
CREATE TABLE IF NOT EXISTS chat_histories (
  id SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  message JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 4. Redis Chat Memory
- Fast, in-memory but persistent
- Good for high-volume real-time chat
- TTL support (memories auto-expire)

```
Node: Redis Chat Memory
- Redis Connection: [Your Redis credential]
- Session ID: {{ $json.session_id }}
- Session TTL: 86400  (24 hours in seconds)
```

### 5. Motor Memory (Zep)
- Purpose-built memory for AI agents
- Automatic summarization of old messages
- Semantic search over past conversations
- User profile extraction

---

## Complete Example: Chatbot with User Preferences

This chatbot remembers user preferences across sessions. On first interaction it learns about the user; on subsequent interactions it applies their preferences automatically.

### Architecture

```
[Chat Trigger]
      │
      ▼
[Load User Profile from DB]
      │
      ▼
[Build System Prompt with Profile]
      │
      ▼
[AI Agent Node] ←── [Postgres Memory (recent conversation)]
      │
      ▼
[Extract New Preferences (Code Node)]
      │
      ├──→ [Update User Profile in DB]  (async, non-blocking)
      │
      ▼
[Return Response]
```

### Code Node: Build System Prompt with User Profile

```javascript
const userProfile = $input.first().json.user_profile; // From DB query
const userMessage = $input.first().json.message;

let profileSection = '';

if (userProfile && userProfile.preferences) {
  const prefs = userProfile.preferences;

  profileSection = `
## About This User
- **Technical Level**: ${prefs.technical_level || 'unknown'}
- **Primary Tools**: ${(prefs.tools || []).join(', ') || 'not yet known'}
- **Communication Style**: ${prefs.communication_style || 'professional'}
- **Industry**: ${prefs.industry || 'not specified'}
- **Preferred Response Length**: ${prefs.response_length || 'medium'}

## User Preferences
${(prefs.explicit_preferences || []).map(p => `- ${p}`).join('\n') || 'None recorded yet'}

## Past Context
${(prefs.key_facts || []).map(f => `- ${f}`).join('\n') || 'No significant facts recorded'}
`;
}

const systemPrompt = `You are a helpful automation engineering assistant.
${profileSection ? profileSection : 'You are meeting this user for the first time.'}

Guidelines:
- Match the user's technical level in your explanations
- Reference their specific tools when giving examples
- Apply their preferred communication style
- If you learn something new about the user, note it (we extract these separately)
${!userProfile?.preferences?.technical_level ? '\n- Since this is a new user, naturally assess their technical level from how they ask questions' : ''}
`;

return [{
  json: {
    chatInput: userMessage,
    systemPrompt: systemPrompt,
    userId: $input.first().json.user_id
  }
}];
```

### Code Node: Extract and Update Preferences

```javascript
const response = $input.first().json.output;
const userMessage = $input.first().json.userMessage;
const existingProfile = $input.first().json.existingProfile || {};
const userId = $input.first().json.userId;

// Use a fast LLM call to extract any new information
// This runs async — we return the response immediately and update the profile in the background

const extractionResult = await $http.request({
  method: 'POST',
  url: 'https://api.openai.com/v1/chat/completions',
  headers: {
    'Authorization': `Bearer ${$env.OPENAI_API_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    model: 'gpt-4o-mini',
    messages: [{
      role: 'user',
      content: `From this user message, extract any new information about them.
      
User message: "${userMessage}"
Existing profile: ${JSON.stringify(existingProfile, null, 2)}

Return ONLY new or updated information as JSON (empty object {} if nothing new):
{
  "technical_level": "beginner|intermediate|advanced",  // only if evident
  "tools": ["array of tools mentioned"],                // only new ones
  "industry": "string",                                  // only if mentioned
  "communication_style": "formal|casual|technical",     // only if evident
  "explicit_preferences": ["array of stated preferences"], // "I prefer...", "I like..."
  "key_facts": ["important facts about the user"]
}`
    }],
    max_tokens: 300,
    temperature: 0
  })
});

const extracted = JSON.parse(
  extractionResult.body.choices[0].message.content.match(/\{[\s\S]*\}/)[0]
);

// Merge with existing profile (don't overwrite existing values unless new ones are stronger signals)
const updatedProfile = {
  ...existingProfile,
  ...Object.fromEntries(
    Object.entries(extracted).filter(([k, v]) => {
      if (!v || (Array.isArray(v) && v.length === 0)) return false;
      return true;
    })
  ),
  // Merge arrays rather than replacing
  tools: [...new Set([...(existingProfile.tools || []), ...(extracted.tools || [])])],
  explicit_preferences: [...new Set([...(existingProfile.explicit_preferences || []), ...(extracted.explicit_preferences || [])])],
  key_facts: [...new Set([...(existingProfile.key_facts || []), ...(extracted.key_facts || [])])],
  last_updated: new Date().toISOString()
};

return [{
  json: {
    userId: userId,
    updatedProfile: updatedProfile,
    hasChanges: JSON.stringify(updatedProfile) !== JSON.stringify(existingProfile)
  }
}];
```

---

## Memory Best Practices

### What to Remember

**Remember:**
- Explicit preferences ("I prefer TypeScript over JavaScript")
- Technical stack and tools they use
- Their role and use case context
- Decisions they've made and why
- Things they explicitly asked NOT to do again

**Don't remember:**
- Every message verbatim (too much noise)
- Sensitive personal data (follow privacy regulations)
- Information the user shared in passing unless it's genuinely useful
- Contradictions without resolving them first

### Memory Hygiene

```javascript
// Periodic memory cleanup — run as a scheduled workflow
async function cleanMemory(userId) {
  const memories = await db.query(
    'SELECT * FROM agent_memories WHERE user_id = $1 ORDER BY accessed_at ASC',
    [userId]
  );

  // Remove expired memories
  const now = new Date();
  const expired = memories.filter(m => m.expires_at && new Date(m.expires_at) < now);

  // Remove low-importance memories that haven't been accessed in 90 days
  const stale = memories.filter(m =>
    m.importance === 'low' &&
    (now - new Date(m.accessed_at)) > 90 * 24 * 60 * 60 * 1000
  );

  // Keep high-importance and recently accessed memories
  const toDelete = [...expired, ...stale];

  if (toDelete.length > 0) {
    await db.query(
      'DELETE FROM agent_memories WHERE id = ANY($1)',
      [toDelete.map(m => m.id)]
    );
  }
}
```

---

## Further Reading

- [n8n Memory Nodes Documentation](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.memorybufferwindow/)
- [Zep Memory Platform](https://www.getzep.com/) — purpose-built agent memory
- [MemGPT Paper](https://arxiv.org/abs/2310.08560) — research on long-term LLM memory
- [LangChain Memory](https://python.langchain.com/docs/modules/memory/) — reference implementations
