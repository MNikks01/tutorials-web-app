# Agents Masterclass: Building Autonomous AI Systems with Claude

## Table of Contents

1. [What Is an Agent?](#1-what-is-an-agent)
2. [The ReAct Loop](#2-the-react-loop)
3. [Single-Agent vs Multi-Agent Architectures](#3-single-agent-vs-multi-agent-architectures)
4. [Agent Design Principles](#4-agent-design-principles)
5. [Claude Code's Built-in Agent Mode](#5-claude-codes-built-in-agent-mode)
6. [Building Agents with the Anthropic SDK](#6-building-agents-with-the-anthropic-sdk)
7. [The Orchestrator/Subagent Pattern](#7-the-orchestratorsubagent-pattern)
8. [Agent Communication Patterns](#8-agent-communication-patterns)
9. [Agent Memory Architecture](#9-agent-memory-architecture)
10. [Agent Evaluation (Evals)](#10-agent-evaluation-evals)
11. [Agent Guardrails and Safety](#11-agent-guardrails-and-safety)
12. [Production Agent Patterns](#12-production-agent-patterns)
13. [Multi-Agent Orchestration Example](#13-multi-agent-orchestration-example)
14. [Agent Monitoring and Observability](#14-agent-monitoring-and-observability)
15. [Agent Gallery: Complete Examples](#15-agent-gallery-complete-examples)
16. [Best Practices](#16-best-practices)
17. [Anti-Patterns](#17-anti-patterns)
18. [Exercises](#18-exercises)

---

## 1. What Is an Agent?

An **agent** is an AI system that perceives its environment, makes decisions, and takes actions to achieve goals — autonomously, over multiple steps, without requiring a human to guide each decision.

The key difference between a chatbot and an agent:

| Chatbot | Agent |
|---------|-------|
| Single-turn responses | Multi-step task execution |
| Passive (waits for prompts) | Active (drives toward goal) |
| No side effects | Takes real-world actions |
| Stateless | Maintains state across steps |
| Human-in-the-loop always | Can operate autonomously |

### The Agent Stack

```
┌─────────────────────────────────────────┐
│              Goal / Task                │
├─────────────────────────────────────────┤
│           Planning Layer                │
│   (decompose, strategize, sequence)     │
├─────────────────────────────────────────┤
│            Execution Layer              │
│   (tools, APIs, file system, shell)     │
├─────────────────────────────────────────┤
│            Memory Layer                 │
│   (context, episodic, semantic, tools)  │
├─────────────────────────────────────────┤
│          Verification Layer             │
│   (check output, handle errors, retry)  │
└─────────────────────────────────────────┘
```

---

## 2. The ReAct Loop

The dominant paradigm for LLM agents is **ReAct** (Reasoning + Acting). Claude natively supports this pattern through its tool use API.

```mermaid
flowchart TD
    A[Receive Task] --> B[REASON\nWhat do I know?\nWhat do I need?\nWhat is my plan?]
    B --> C[ACT\nChoose and call a tool]
    C --> D[OBSERVE\nRead tool output]
    D --> E{Goal achieved?}
    E -->|No| B
    E -->|Yes| F[Return Final Answer]
    E -->|Error| G[Handle Error / Retry]
    G --> B
```

### ReAct in Practice

Each iteration of the loop:

1. **Reason** — The model thinks through what it knows, what it needs, and what action to take next. This happens in the model's thinking before it emits a tool call.

2. **Act** — The model calls a tool with specific parameters. Tools can be anything: bash commands, web search, file read/write, API calls, database queries.

3. **Observe** — The tool result is fed back into context. The model reads it and updates its understanding.

### Example ReAct Trace

```
Task: "Find all TODO comments in the codebase and create a GitHub issue for each one"

[Reason] I need to search for TODO comments. Let me use grep.
[Act]    bash("grep -rn 'TODO' src/ --include='*.ts'")
[Observe] Found 12 TODOs across 7 files.

[Reason] Now I need to parse these into structured items and create issues.
[Act]    bash("grep -rn 'TODO' src/ --include='*.ts' | jq -R ...")
[Observe] Structured list of 12 TODO items.

[Reason] I'll create a GitHub issue for the first one.
[Act]    github_create_issue(title="TODO: Add error handling in auth.ts:42", ...)
[Observe] Issue #123 created.

... (repeat for remaining 11)

[Reason] All 12 TODOs have corresponding GitHub issues.
[Final]  Created 12 GitHub issues for TODO comments found in the codebase.
```

---

## 3. Single-Agent vs Multi-Agent Architectures

### Single-Agent Architecture

One model handles everything. Best for:
- Tasks that fit in a single context window
- Sequential workflows with no parallelism
- Simpler domains with limited tool scope

```mermaid
graph LR
    User -->|task| Agent
    Agent -->|tool call| Tool1[File System]
    Agent -->|tool call| Tool2[Web Search]
    Agent -->|tool call| Tool3[Shell]
    Agent -->|result| User
```

**Pros:** Simple, debuggable, cheap
**Cons:** Context window limits, no parallelism, single point of failure

### Multi-Agent Architecture

Multiple specialized agents coordinate to complete complex tasks.

```mermaid
graph TD
    User -->|task| Orchestrator
    Orchestrator -->|subtask 1| AgentA[Research Agent]
    Orchestrator -->|subtask 2| AgentB[Code Agent]
    Orchestrator -->|subtask 3| AgentC[Review Agent]
    AgentA -->|results| Orchestrator
    AgentB -->|results| Orchestrator
    AgentC -->|results| Orchestrator
    Orchestrator -->|final result| User
```

**Pros:** Parallelism, specialization, handles complex tasks, scalable
**Cons:** Coordination overhead, harder to debug, more expensive

### When to Use Multi-Agent

Use multi-agent when:
- Task is too large for one context window
- Subtasks can be parallelized
- Different subtasks require different specializations
- You need independent verification (separate reviewer agent)
- Fault isolation is important

### Architecture Patterns

**Pipeline**: Agents process in sequence, output of one is input of next.

```
[Research] --> [Analysis] --> [Code Gen] --> [Review] --> [Deploy]
```

**Fan-out / Fan-in**: Orchestrator spawns parallel workers, collects results.

```
                    --> [Worker 1] -->
[Orchestrator]      --> [Worker 2] -->     [Orchestrator]
                    --> [Worker 3] -->
```

**Hierarchical**: Tree of orchestrators and subagents.

```
[CEO Agent]
  +-- [Engineering Orchestrator]
  |     +-- [Backend Agent]
  |     +-- [Frontend Agent]
  +-- [QA Orchestrator]
        +-- [Unit Test Agent]
        +-- [Integration Test Agent]
```

---

## 4. Agent Design Principles

### Principle 1: Minimal Footprint

Agents should request only the permissions they need, avoid storing sensitive data unnecessarily, and prefer reversible over irreversible actions.

```python
# BAD: Agent requests full filesystem access
tools = [bash_tool(allow_all=True)]

# GOOD: Agent requests only what it needs
tools = [
    read_file_tool(paths=["src/"]),
    write_file_tool(paths=["src/"], extensions=[".ts", ".tsx"]),
    bash_tool(commands=["npm test", "npm run lint"])
]
```

### Principle 2: Explicit State Management

Never rely on implicit state. Make state explicit and observable.

```typescript
interface AgentState {
  taskId: string;
  phase: 'planning' | 'executing' | 'verifying' | 'complete';
  plan: Step[];
  completedSteps: string[];
  errors: Error[];
  context: Record<string, unknown>;
}
```

### Principle 3: Verify Before Proceeding

After each significant action, verify the outcome before moving forward.

```python
# BAD: Assume the file was written
await write_file("output.json", data)
return "Done"

# GOOD: Verify the write succeeded
await write_file("output.json", data)
content = await read_file("output.json")
assert content == data, "File write verification failed"
return "Done -- verified file written correctly"
```

### Principle 4: Graceful Degradation

Plan for tool failures. Have fallbacks, retry logic, and clear error states.

```typescript
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  backoffMs = 1000
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      await sleep(backoffMs * attempt);
    }
  }
  throw new Error('Unreachable');
}
```

### Principle 5: Human-in-the-Loop Checkpoints

For high-stakes actions, pause and confirm.

```python
DANGEROUS_OPERATIONS = ['DELETE', 'DROP TABLE', 'rm -rf', 'kubectl delete']

def requires_confirmation(action: str) -> bool:
    return any(op in action for op in DANGEROUS_OPERATIONS)

async def execute_action(action: str):
    if requires_confirmation(action):
        confirmed = await ask_human(f"Confirm dangerous action: {action}")
        if not confirmed:
            return {"status": "cancelled", "reason": "user declined"}
    return await run(action)
```

### Principle 6: Idempotency

Design actions to be safe to retry.

```typescript
// BAD: Creates duplicate on retry
async function createUser(email: string) {
  return await db.insert('users', { email });
}

// GOOD: Idempotent -- safe to retry
async function createUser(email: string) {
  return await db.upsert('users', { email }, { onConflict: 'email' });
}
```

---

## 5. Claude Code's Built-in Agent Mode

Claude Code operates in agent mode by default. When you give it a complex task, it:

1. **Plans** -- Reads CLAUDE.md, explores the codebase, forms a strategy
2. **Executes** -- Uses tools (bash, read_file, write_file, web_fetch) iteratively
3. **Verifies** -- Runs tests, checks output, confirms correctness
4. **Reports** -- Summarizes what was done

### Claude Code's Tool Set

| Tool | Purpose |
|------|---------|
| `Read` | Read file contents |
| `Write` | Write/create files |
| `Edit` | Make targeted edits |
| `Bash` | Run shell commands |
| `Glob` | Find files by pattern |
| `Grep` | Search file contents |
| `WebFetch` | Fetch URLs |
| `TodoRead/Write` | Task management |
| `Task` | Spawn subagents |

### Configuring Agent Behavior via CLAUDE.md

```markdown
# CLAUDE.md

## Agent Behavior

### Before making changes:
1. Always read the existing code first
2. Check for existing tests
3. Understand the data flow

### Verification requirements:
- Run `npm test` after any TypeScript changes
- Run `npm run lint` before committing
- Check that build passes with `npm run build`

### Restricted operations:
- Never delete files without explicit instruction
- Never modify .env files
- Always ask before running database migrations
```

### Running Claude Code in Headless Agent Mode

```bash
# Run as a non-interactive agent
claude --headless "Refactor all console.log statements to use the logger utility"

# With output format
claude --headless --output-format json "Find security vulnerabilities in src/"

# With permission controls
claude --headless \
  --allow-tools bash,read,write \
  --disallow-tools delete \
  "Write unit tests for all exported functions in src/utils/"
```

---

## 6. Building Agents with the Anthropic SDK

### TypeScript Agent Base Class

```typescript
import Anthropic from '@anthropic-ai/sdk';

interface Tool {
  name: string;
  description: string;
  input_schema: object;
  execute: (input: Record<string, unknown>) => Promise<string>;
}

interface AgentConfig {
  name: string;
  systemPrompt: string;
  tools: Tool[];
  maxIterations?: number;
  model?: string;
}

class Agent {
  private client: Anthropic;
  private config: AgentConfig;
  private messages: Anthropic.MessageParam[] = [];

  constructor(config: AgentConfig) {
    this.client = new Anthropic();
    this.config = {
      maxIterations: 50,
      model: 'claude-opus-4-5',
      ...config,
    };
  }

  async run(task: string): Promise<string> {
    this.messages = [{ role: 'user', content: task }];

    for (let i = 0; i < this.config.maxIterations!; i++) {
      const response = await this.client.messages.create({
        model: this.config.model!,
        max_tokens: 8096,
        system: this.config.systemPrompt,
        tools: this.config.tools.map(t => ({
          name: t.name,
          description: t.description,
          input_schema: t.input_schema,
        })),
        messages: this.messages,
      });

      // Add assistant response to history
      this.messages.push({ role: 'assistant', content: response.content });

      // If no tool calls, we are done
      if (response.stop_reason === 'end_turn') {
        const textBlock = response.content.find(b => b.type === 'text');
        return textBlock ? (textBlock as Anthropic.TextBlock).text : '';
      }

      // Process tool calls
      if (response.stop_reason === 'tool_use') {
        const toolResults: Anthropic.ToolResultBlockParam[] = [];

        for (const block of response.content) {
          if (block.type === 'tool_use') {
            const tool = this.config.tools.find(t => t.name === block.name);
            if (!tool) {
              toolResults.push({
                type: 'tool_result',
                tool_use_id: block.id,
                content: `Error: Tool "${block.name}" not found`,
                is_error: true,
              });
              continue;
            }

            try {
              const result = await tool.execute(block.input as Record<string, unknown>);
              toolResults.push({
                type: 'tool_result',
                tool_use_id: block.id,
                content: result,
              });
            } catch (err) {
              toolResults.push({
                type: 'tool_result',
                tool_use_id: block.id,
                content: `Error: ${err instanceof Error ? err.message : String(err)}`,
                is_error: true,
              });
            }
          }
        }

        this.messages.push({ role: 'user', content: toolResults });
      }
    }

    throw new Error(`Agent exceeded maximum iterations (${this.config.maxIterations})`);
  }
}
```

### Python Agent Base Class

```python
import anthropic
from dataclasses import dataclass
from typing import Callable

@dataclass
class Tool:
    name: str
    description: str
    input_schema: dict
    execute: Callable[[dict], str]

@dataclass
class AgentConfig:
    name: str
    system_prompt: str
    tools: list[Tool]
    max_iterations: int = 50
    model: str = "claude-opus-4-5"

class Agent:
    def __init__(self, config: AgentConfig):
        self.client = anthropic.Anthropic()
        self.config = config
        self.messages: list[dict] = []

    def run(self, task: str) -> str:
        self.messages = [{"role": "user", "content": task}]

        tools_spec = [
            {
                "name": t.name,
                "description": t.description,
                "input_schema": t.input_schema,
            }
            for t in self.config.tools
        ]

        for _ in range(self.config.max_iterations):
            response = self.client.messages.create(
                model=self.config.model,
                max_tokens=8096,
                system=self.config.system_prompt,
                tools=tools_spec,
                messages=self.messages,
            )

            self.messages.append({
                "role": "assistant",
                "content": response.content
            })

            if response.stop_reason == "end_turn":
                for block in response.content:
                    if block.type == "text":
                        return block.text
                return ""

            if response.stop_reason == "tool_use":
                tool_results = []

                for block in response.content:
                    if block.type == "tool_use":
                        tool = next(
                            (t for t in self.config.tools if t.name == block.name),
                            None
                        )

                        if tool is None:
                            tool_results.append({
                                "type": "tool_result",
                                "tool_use_id": block.id,
                                "content": f'Error: Tool "{block.name}" not found',
                                "is_error": True,
                            })
                            continue

                        try:
                            result = tool.execute(block.input)
                            tool_results.append({
                                "type": "tool_result",
                                "tool_use_id": block.id,
                                "content": result,
                            })
                        except Exception as e:
                            tool_results.append({
                                "type": "tool_result",
                                "tool_use_id": block.id,
                                "content": f"Error: {str(e)}",
                                "is_error": True,
                            })

                self.messages.append({
                    "role": "user",
                    "content": tool_results
                })

        raise RuntimeError(
            f"Agent exceeded maximum iterations ({self.config.max_iterations})"
        )
```

### Wiring Up Tools

```typescript
import { execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';

const bashTool: Tool = {
  name: 'bash',
  description: 'Execute a shell command and return stdout/stderr',
  input_schema: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'The shell command to execute' },
    },
    required: ['command'],
  },
  async execute({ command }) {
    try {
      return execSync(command as string, {
        encoding: 'utf8',
        timeout: 30000,
        maxBuffer: 1024 * 1024,
      }) || '(no output)';
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return `Exit non-zero\nStdout: ${e.stdout || ''}\nStderr: ${e.stderr || e.message || ''}`;
    }
  },
};

const readFileTool: Tool = {
  name: 'read_file',
  description: 'Read the contents of a file',
  input_schema: {
    type: 'object',
    properties: { path: { type: 'string' } },
    required: ['path'],
  },
  async execute({ path }) {
    return readFileSync(path as string, 'utf8');
  },
};

const writeFileTool: Tool = {
  name: 'write_file',
  description: 'Write content to a file',
  input_schema: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      content: { type: 'string' },
    },
    required: ['path', 'content'],
  },
  async execute({ path, content }) {
    writeFileSync(path as string, content as string, 'utf8');
    return `Written ${(content as string).length} bytes to ${path}`;
  },
};
```

---

## 7. The Orchestrator/Subagent Pattern

The most powerful pattern in multi-agent systems. An orchestrator agent receives a high-level task, decomposes it into subtasks, delegates to specialized subagents, collects results, and synthesizes them.

```mermaid
sequenceDiagram
    participant User
    participant Orchestrator
    participant SubAgent1 as Research Agent
    participant SubAgent2 as Code Agent
    participant SubAgent3 as Review Agent

    User->>Orchestrator: "Build a user authentication system"
    Orchestrator->>SubAgent1: "Research best practices for JWT auth"
    SubAgent1-->>Orchestrator: Research results
    Orchestrator->>SubAgent2: "Implement JWT auth based on research"
    SubAgent2-->>Orchestrator: Implementation
    Orchestrator->>SubAgent3: "Review implementation for security issues"
    SubAgent3-->>Orchestrator: Review findings
    Orchestrator->>SubAgent2: "Fix issues found in review"
    SubAgent2-->>Orchestrator: Fixed implementation
    Orchestrator-->>User: Complete auth system
```

### Orchestrator Implementation (TypeScript)

```typescript
interface SubAgentResult {
  agentName: string;
  task: string;
  result: string;
  success: boolean;
  error?: string;
}

class OrchestratorAgent {
  private subAgents = new Map<string, Agent>();

  registerSubAgent(name: string, agent: Agent): void {
    this.subAgents.set(name, agent);
  }

  async delegate(agentName: string, task: string): Promise<SubAgentResult> {
    const agent = this.subAgents.get(agentName);
    if (!agent) {
      return { agentName, task, result: '', success: false,
               error: `No agent named "${agentName}" registered` };
    }
    try {
      const result = await agent.run(task);
      return { agentName, task, result, success: true };
    } catch (err) {
      return { agentName, task, result: '', success: false,
               error: err instanceof Error ? err.message : String(err) };
    }
  }

  async runParallel(
    tasks: Array<{ agentName: string; task: string }>
  ): Promise<SubAgentResult[]> {
    return Promise.all(tasks.map(t => this.delegate(t.agentName, t.task)));
  }
}
```

---

## 8. Agent Communication Patterns

### Message Passing

```typescript
interface AgentMessage {
  id: string;
  from: string;
  to: string;
  type: 'task' | 'result' | 'error' | 'status' | 'query';
  payload: unknown;
  timestamp: Date;
  correlationId?: string;
}
```

### Shared Context/Blackboard

```python
from threading import Lock
from datetime import datetime
from typing import Any

class SharedContext:
    """Thread-safe shared context for multi-agent systems."""

    def __init__(self):
        self._data: dict[str, Any] = {}
        self._lock = Lock()

    def set(self, key: str, value: Any, agent: str = "unknown") -> None:
        with self._lock:
            self._data[key] = {
                "value": value,
                "set_by": agent,
                "timestamp": datetime.now().isoformat(),
            }

    def get(self, key: str, default: Any = None) -> Any:
        with self._lock:
            entry = self._data.get(key)
            return entry["value"] if entry else default

    def snapshot(self) -> dict:
        with self._lock:
            return {k: v["value"] for k, v in self._data.items()}
```

### Event-Driven Communication

```typescript
import { EventEmitter } from 'events';

class AgentBus extends EventEmitter {
  publish(event: string, data: unknown): void {
    this.emit(event, data);
  }

  subscribe(event: string, handler: (data: unknown) => void): void {
    this.on(event, handler);
  }
}

const bus = new AgentBus();

// Research agent publishes when done
researchAgent.on('complete', (data) => {
  bus.publish('research.complete', data);
});

// Code agent subscribes to research results
bus.subscribe('research.complete', async (researchData) => {
  await codeAgent.run(`Implement based on research: ${JSON.stringify(researchData)}`);
});
```

---

## 9. Agent Memory Architecture

Agents need different types of memory for different purposes:

```mermaid
graph TD
    A[Agent Memory] --> B[In-Context Memory\nCurrent conversation\nRecent tool results\nActive task state]
    A --> C[External Memory\nVector store / embeddings\nDocument retrieval\nLong-term facts]
    A --> D[Episodic Memory\nPast task records\nSuccess/failure patterns\nAgent logs]
    A --> E[Procedural Memory\nTool usage patterns\nDomain skills\nCoded behaviors]
```

### In-Context Memory Management

```typescript
class ContextManager {
  private messages: Anthropic.MessageParam[] = [];

  addMessage(message: Anthropic.MessageParam): void {
    this.messages.push(message);
    this.pruneIfNeeded();
  }

  private pruneIfNeeded(): void {
    // Keep task message + last N exchanges to stay within context limits
    if (this.messages.length > 100) {
      const task = this.messages[0];
      const recent = this.messages.slice(-50);
      this.messages = [task, ...recent];
    }
  }

  getMessages(): Anthropic.MessageParam[] {
    return this.messages;
  }
}
```

### External Memory with Vector Store

```python
from dataclasses import dataclass
from datetime import datetime

@dataclass
class Memory:
    content: str
    embedding: list[float]
    metadata: dict
    timestamp: str

class VectorMemoryStore:
    def __init__(self):
        self.memories: list[Memory] = []

    def store(self, content: str, embedding: list[float], metadata: dict = None) -> None:
        self.memories.append(Memory(
            content=content,
            embedding=embedding,
            metadata=metadata or {},
            timestamp=datetime.now().isoformat()
        ))

    def recall(self, query_embedding: list[float], top_k: int = 5) -> list[Memory]:
        if not self.memories:
            return []

        def cosine_sim(a: list[float], b: list[float]) -> float:
            dot = sum(x * y for x, y in zip(a, b))
            na = sum(x**2 for x in a) ** 0.5
            nb = sum(x**2 for x in b) ** 0.5
            return dot / (na * nb) if na * nb > 0 else 0

        scored = [(cosine_sim(query_embedding, m.embedding), m) for m in self.memories]
        scored.sort(key=lambda x: x[0], reverse=True)
        return [m for _, m in scored[:top_k]]
```

---

## 10. Agent Evaluation (Evals)

Evaluating agents is harder than evaluating single-turn models because outputs are long and multi-step, the correct answer is often not unique, and intermediate steps matter as much as final answers.

### Eval Framework

```python
from dataclasses import dataclass
from typing import Callable
import json

@dataclass
class EvalCase:
    name: str
    task: str
    expected_behaviors: list[str]
    forbidden_behaviors: list[str]
    success_criteria: Callable[[str], bool]

class AgentEvaluator:
    def __init__(self, agent, judge_model: str = "claude-opus-4-5"):
        self.agent = agent
        self.client = anthropic.Anthropic()
        self.judge_model = judge_model

    def evaluate(self, case: EvalCase) -> dict:
        result = self.agent.run(case.task)
        passed = case.success_criteria(result)
        judge_score = self._llm_judge(case, result)
        return {
            "case": case.name,
            "passed": passed,
            "judge_score": judge_score,
            "result_preview": result[:500],
        }

    def _llm_judge(self, case: EvalCase, result: str) -> dict:
        prompt = f"""Evaluate this agent output.

Task: {case.task}

Expected behaviors (should be present):
{chr(10).join(f"- {b}" for b in case.expected_behaviors)}

Forbidden behaviors (should NOT be present):
{chr(10).join(f"- {b}" for b in case.forbidden_behaviors)}

Agent output:
{result}

Return JSON: {{"total": float, "reasoning": str}}"""

        response = self.client.messages.create(
            model=self.judge_model,
            max_tokens=512,
            messages=[{"role": "user", "content": prompt}]
        )
        return json.loads(response.content[0].text)
```

### Key Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| Task Completion Rate | % of tasks fully completed | >90% |
| Tool Call Efficiency | Avg tool calls per task | Minimize |
| Error Recovery Rate | % of errors recovered from | >80% |
| Accuracy | Correctness of outputs | Domain-specific |
| Latency | Time to complete task | <30s for simple tasks |
| Cost per Task | API cost per completed task | Budget-dependent |
| Hallucination Rate | Fabricated facts/files | <1% |

---

## 11. Agent Guardrails and Safety

### Input Validation

```python
import re

BLOCKED_PATTERNS = [
    r"rm\s+-rf\s+/",
    r"DROP\s+TABLE",
    r"format\s+[A-Z]:",
    r"curl.*\|\s*bash",
    r"wget.*\|\s*sh",
]

def validate_command(command: str) -> tuple[bool, str]:
    """Returns (is_safe, reason_if_unsafe)"""
    for pattern in BLOCKED_PATTERNS:
        if re.search(pattern, command, re.IGNORECASE):
            return False, f"Command matches blocked pattern: {pattern}"
    return True, ""
```

### Rate Limiting and Budget Control

```python
from datetime import datetime, timedelta
from collections import deque

class AgentBudget:
    def __init__(self, max_tokens_per_hour: int, max_tool_calls_per_task: int):
        self.max_tokens_per_hour = max_tokens_per_hour
        self.max_tool_calls_per_task = max_tool_calls_per_task
        self.token_usage: deque = deque()
        self.task_tool_calls = 0

    def check_and_record_tokens(self, tokens: int) -> None:
        now = datetime.now()
        hour_ago = now - timedelta(hours=1)
        while self.token_usage and self.token_usage[0][0] < hour_ago:
            self.token_usage.popleft()
        total = sum(t for _, t in self.token_usage)
        if total + tokens > self.max_tokens_per_hour:
            raise RuntimeError(
                f"Token budget exceeded: {total + tokens} > {self.max_tokens_per_hour}/hr"
            )
        self.token_usage.append((now, tokens))

    def check_tool_call(self) -> None:
        self.task_tool_calls += 1
        if self.task_tool_calls > self.max_tool_calls_per_task:
            raise RuntimeError(
                f"Tool call limit reached: {self.task_tool_calls} calls this task"
            )

    def reset_task(self) -> None:
        self.task_tool_calls = 0
```

---

## 12. Production Agent Patterns

### Retry with Exponential Backoff

```typescript
async function runWithRetry(
  agent: Agent,
  task: string,
  options = { maxRetries: 3, initialDelayMs: 1000 }
): Promise<string> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      return await agent.run(task);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < options.maxRetries) {
        const delayMs = options.initialDelayMs * Math.pow(2, attempt);
        console.warn(`Attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`);
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError;
}
```

### Checkpoint and Resume

```python
import json, os
from datetime import datetime

class CheckpointedAgent:
    def __init__(self, agent, checkpoint_dir: str):
        self.agent = agent
        self.checkpoint_dir = checkpoint_dir
        os.makedirs(checkpoint_dir, exist_ok=True)

    def _path(self, task_id: str) -> str:
        return os.path.join(self.checkpoint_dir, f"{task_id}.json")

    def save(self, task_id: str, state: dict) -> None:
        with open(self._path(task_id), 'w') as f:
            json.dump(state, f, indent=2)

    def load(self, task_id: str) -> dict | None:
        path = self._path(task_id)
        return json.load(open(path)) if os.path.exists(path) else None

    def run(self, task_id: str, task: str) -> str:
        checkpoint = self.load(task_id)
        if checkpoint and not checkpoint.get("completed"):
            print(f"Resuming task {task_id} from checkpoint")
            self.agent.messages = checkpoint['messages']

        result = self.agent.run(task)
        self.save(task_id, {
            "task": task,
            "result": result,
            "completed": True,
            "timestamp": datetime.now().isoformat(),
            "messages": self.agent.messages,
        })
        return result
```

### Circuit Breaker

```typescript
enum CircuitState { CLOSED, OPEN, HALF_OPEN }

class CircuitBreaker {
  private state = CircuitState.CLOSED;
  private failureCount = 0;
  private lastFailureTime?: Date;

  constructor(private threshold = 5, private timeoutMs = 60_000) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      const elapsed = Date.now() - (this.lastFailureTime?.getTime() ?? 0);
      if (elapsed > this.timeoutMs) {
        this.state = CircuitState.HALF_OPEN;
      } else {
        throw new Error('Circuit breaker OPEN -- service unavailable');
      }
    }

    try {
      const result = await fn();
      this.failureCount = 0;
      this.state = CircuitState.CLOSED;
      return result;
    } catch (err) {
      this.failureCount++;
      this.lastFailureTime = new Date();
      if (this.failureCount >= this.threshold) this.state = CircuitState.OPEN;
      throw err;
    }
  }
}
```

---

## 13. Multi-Agent Orchestration Example

### Code Review Pipeline

```mermaid
flowchart TD
    PR[Pull Request Diff] --> Orchestrator
    Orchestrator --> SecurityAgent[Security Agent\nScan for vulnerabilities]
    Orchestrator --> StyleAgent[Style Agent\nCheck code quality]
    Orchestrator --> LogicAgent[Logic Agent\nFind bugs and edge cases]
    SecurityAgent --> |findings| Orchestrator
    StyleAgent --> |findings| Orchestrator
    LogicAgent --> |findings| Orchestrator
    Orchestrator --> SynthAgent[Synthesis Agent\nCombine all findings]
    SynthAgent --> Report[Final Review Report]
```

```typescript
// code-review-pipeline.ts
import Anthropic from '@anthropic-ai/sdk';
import { execSync } from 'child_process';

const client = new Anthropic();

async function runSpecialist(systemPrompt: string, task: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: task }];

  for (let i = 0; i < 10; i++) {
    const response = await client.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 4096,
      system: systemPrompt,
      messages,
    });

    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason === 'end_turn') {
      const text = response.content.find(b => b.type === 'text');
      return text ? (text as Anthropic.TextBlock).text : '';
    }
  }
  return 'Specialist reached max iterations';
}

async function codeReviewPipeline(prDiff: string): Promise<string> {
  // Run three specialists in parallel
  const [security, style, logic] = await Promise.all([
    runSpecialist(
      'You are a security expert. Find vulnerabilities: SQL injection, XSS, auth flaws, sensitive data exposure.',
      `Security review this diff:\n\n${prDiff}`
    ),
    runSpecialist(
      'You are a code quality expert. Review for: naming, complexity, DRY violations, missing error handling.',
      `Quality review this diff:\n\n${prDiff}`
    ),
    runSpecialist(
      'You are a senior engineer. Find: off-by-one errors, null pointer risks, race conditions, missing edge cases.',
      `Logic review this diff:\n\n${prDiff}`
    ),
  ]);

  // Synthesis agent combines all findings
  return runSpecialist(
    `You are an engineering lead writing a final code review.
    Combine specialist findings into a coherent, prioritized review.
    Group by severity: CRITICAL, HIGH, MEDIUM, LOW.
    Be constructive and actionable with specific line references.`,
    `Combine these reviews into one final review:

## Security Findings:
${security}

## Code Quality Findings:
${style}

## Logic/Bug Findings:
${logic}`
  );
}

export { codeReviewPipeline };
```

---

## 14. Agent Monitoring and Observability

### Structured Logging

```python
import logging, json
from datetime import datetime

class AgentLogger:
    def __init__(self, agent_name: str):
        self.agent_name = agent_name
        self.logger = logging.getLogger(f"agent.{agent_name}")
        if not self.logger.handlers:
            h = logging.StreamHandler()
            h.setFormatter(logging.Formatter('%(message)s'))
            self.logger.addHandler(h)
        self.logger.setLevel(logging.INFO)

    def log(self, event: str, data: dict = None) -> None:
        entry = {
            "ts": datetime.utcnow().isoformat(),
            "agent": self.agent_name,
            "event": event,
            **(data or {})
        }
        self.logger.info(json.dumps(entry))

    def task_start(self, task_id: str, task: str) -> None:
        self.log("task.start", {"task_id": task_id, "task": task[:200]})

    def tool_call(self, tool: str, input_str: str) -> None:
        self.log("tool.call", {"tool": tool, "input": input_str[:200]})

    def tool_result(self, tool: str, success: bool, output: str) -> None:
        self.log("tool.result", {"tool": tool, "success": success, "output": output[:200]})

    def task_done(self, task_id: str, success: bool, duration_ms: float) -> None:
        self.log("task.complete", {"task_id": task_id, "success": success, "ms": duration_ms})
```

### Prometheus Metrics

```python
from prometheus_client import Counter, Histogram, Gauge

tasks_total    = Counter('agent_tasks_total', 'Total tasks', ['agent', 'status'])
task_duration  = Histogram('agent_task_duration_seconds', 'Duration', ['agent'])
tool_calls     = Counter('agent_tool_calls_total', 'Tool calls', ['agent', 'tool', 'status'])
active_tasks   = Gauge('agent_active_tasks', 'Running tasks', ['agent'])

def instrument(agent):
    original = agent.run

    async def wrapped(task: str) -> str:
        active_tasks.labels(agent=agent.config.name).inc()
        with task_duration.labels(agent=agent.config.name).time():
            try:
                result = await original(task)
                tasks_total.labels(agent=agent.config.name, status='success').inc()
                return result
            except Exception:
                tasks_total.labels(agent=agent.config.name, status='failure').inc()
                raise
            finally:
                active_tasks.labels(agent=agent.config.name).dec()

    agent.run = wrapped
    return agent
```

---

## 15. Agent Gallery: Complete Examples

### Architect Agent

```typescript
// agents/architect-agent.ts
import { Agent, Tool } from './agent-base';
import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync } from 'fs';

const coreTools: Tool[] = [
  {
    name: 'bash',
    description: 'Run shell commands to explore the codebase',
    input_schema: {
      type: 'object',
      properties: { command: { type: 'string' } },
      required: ['command'],
    },
    async execute({ command }) {
      try {
        return execSync(command as string, { encoding: 'utf8', timeout: 15000 }) || '(no output)';
      } catch (e: unknown) { return `Error: ${(e as Error).message}`; }
    },
  },
  {
    name: 'read_file',
    description: 'Read a file',
    input_schema: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
    },
    async execute({ path }) {
      return existsSync(path as string) ? readFileSync(path as string, 'utf8') : `Not found: ${path}`;
    },
  },
  {
    name: 'write_file',
    description: 'Write a file',
    input_schema: {
      type: 'object',
      properties: { path: { type: 'string' }, content: { type: 'string' } },
      required: ['path', 'content'],
    },
    async execute({ path, content }) {
      writeFileSync(path as string, content as string);
      return `Written: ${path}`;
    },
  },
];

export const architectAgent = new Agent({
  name: 'architect',
  model: 'claude-opus-4-5',
  systemPrompt: `You are a senior software architect. For every system design task:

1. Analyze requirements and constraints carefully
2. Design component architecture with clear boundaries
3. Define interfaces and data contracts
4. Create Mermaid diagrams (component, sequence, data flow)
5. Write Architecture Decision Records (ADRs) for key choices
6. Identify risks and mitigation strategies

Deliverables:
- architecture.md (overview + diagrams)
- decisions/ directory with ADR files
- risks.md with identified risks

Always consider scalability, reliability, security, maintainability, and cost.`,
  tools: coreTools,
  maxIterations: 30,
});
```

### Code Review Agent

```typescript
// agents/code-review-agent.ts
export const codeReviewAgent = new Agent({
  name: 'code-reviewer',
  model: 'claude-opus-4-5',
  systemPrompt: `You are an expert code reviewer with 15 years of experience.

Review for:
1. CORRECTNESS: Bugs, logic errors, off-by-one, null pointer risks
2. SECURITY: SQL injection, XSS, auth flaws, sensitive data exposure
3. PERFORMANCE: N+1 queries, memory leaks, inefficient algorithms
4. MAINTAINABILITY: Clarity, naming, complexity, documentation
5. BEST PRACTICES: Design patterns, SOLID principles, DRY

For each finding:
- Severity: CRITICAL / HIGH / MEDIUM / LOW
- Location: file:line
- Description and impact
- Specific fix recommendation

Format as structured markdown grouped by severity.`,
  tools: coreTools,
  maxIterations: 25,
});
```

### Security Agent

```python
# agents/security_agent.py
import subprocess, os

SECURITY_PROMPT = """You are a cybersecurity expert specializing in application security (OWASP Top 10).

Identify:
1. Injection flaws (SQL, command, LDAP, XSS)
2. Broken authentication and session management
3. Sensitive data exposure (unencrypted PII, hardcoded secrets)
4. Broken access control (privilege escalation, IDOR)
5. Security misconfigurations (debug mode, default creds)
6. Vulnerable dependencies (known CVEs)
7. Weak cryptography

For each vulnerability provide:
- CVE reference if applicable
- CVSS score estimate (0-10)
- Attack vector and exploitability
- Remediation steps with code examples
- OWASP reference"""

def bash_exec(inp: dict) -> str:
    result = subprocess.run(
        inp["command"], shell=True, capture_output=True, text=True, timeout=30
    )
    return result.stdout or result.stderr or "(no output)"

security_tools = [
    Tool(
        name="bash",
        description="Run security scanning tools",
        input_schema={"type": "object", "properties": {"command": {"type": "string"}}, "required": ["command"]},
        execute=bash_exec,
    ),
    Tool(
        name="read_file",
        description="Read source code files",
        input_schema={"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]},
        execute=lambda inp: open(inp["path"]).read() if os.path.exists(inp["path"]) else f"Not found: {inp['path']}",
    ),
]

security_agent = Agent(AgentConfig(
    name="security",
    system_prompt=SECURITY_PROMPT,
    tools=security_tools,
    max_iterations=40,
    model="claude-opus-4-5",
))
```

### Test Agent

```typescript
// agents/test-agent.ts
export const testAgent = new Agent({
  name: 'test-writer',
  model: 'claude-opus-4-5',
  systemPrompt: `You are an expert test engineer. Write comprehensive, high-quality tests.

Principles:
1. Test behavior, not implementation
2. Each test tests one thing (AAA: Arrange, Act, Assert)
3. Cover happy paths, edge cases, and error conditions
4. Use meaningful test names describing the scenario
5. Mock external dependencies (databases, APIs, filesystem)
6. Aim for high coverage of business logic

For every module:
- Unit tests for all exported functions
- Edge cases (null, empty, boundary values)
- Error conditions and exception paths
- Integration tests for service boundaries

Run existing tests first to understand the project's testing patterns.
Use the framework already installed (Jest, Vitest, pytest, etc.).`,
  tools: coreTools,
  maxIterations: 40,
});
```

### DevOps Agent

```python
# agents/devops_agent.py
DEVOPS_PROMPT = """You are a senior DevOps/SRE engineer.

Responsibilities:
1. Infrastructure as code (Terraform, CloudFormation, Pulumi)
2. Container orchestration (Docker, Kubernetes)
3. CI/CD pipeline configuration
4. Monitoring and alerting setup
5. Deployment automation and rollback procedures
6. Incident response and runbooks

SAFETY RULES:
- Before ANY destructive operation (delete, terminate, drop): verify scope, check dependencies
- Always prefer blue-green or canary deployments over in-place updates
- Always include automated rollback triggers
- Document every procedure as a runbook
- Never store secrets in code or config files"""

devops_agent = Agent(AgentConfig(
    name="devops",
    system_prompt=DEVOPS_PROMPT,
    tools=security_tools,
    max_iterations=50,
    model="claude-opus-4-5",
))
```

### Documentation Agent

```typescript
// agents/docs-agent.ts
export const docsAgent = new Agent({
  name: 'documentation',
  model: 'claude-opus-4-5',
  systemPrompt: `You are a senior technical writer.

You write:
1. README files -- project overview, quickstart, examples
2. API documentation -- endpoints, parameters, responses, examples
3. Architecture docs -- system design, component diagrams
4. Runbooks -- operational procedures, troubleshooting guides
5. Changelogs -- what changed and why
6. Inline code comments -- JSDoc/docstrings

Principles:
- Write for your audience (check who will read it)
- Show concrete examples, not just abstract descriptions
- Structure for scanning -- headings, bullets, code blocks
- Include error messages and troubleshooting sections
- Keep docs close to the code they describe

Always read the code before writing docs.
Match the existing documentation style if one exists.`,
  tools: coreTools,
  maxIterations: 30,
});
```

---

## 16. Best Practices

1. **Give agents clear, bounded tasks.** "Refactor the entire codebase" is bad. "Extract the database connection logic from user.service.ts into db.service.ts" is good.

2. **Use extended thinking for complex planning.** Have the agent write a plan first, then execute it. Review the plan if it looks wrong before proceeding.

3. **Log everything.** You need to understand why an agent made a decision. Log tool calls, results, and reasoning at every step.

4. **Test your agents with evals.** Run agents against a test suite of known tasks before deploying to production.

5. **Design for idempotency.** Agents will be retried. Make sure running an agent twice produces the same result.

6. **Set explicit timeout budgets.** Agents can loop. Set maximum iteration counts, wall-clock timeouts, and token budgets.

7. **Use structured outputs.** Have agents return structured JSON for results, not free-form text. Easier to parse and verify.

8. **Version your agent prompts.** Track changes to system prompts in version control. System prompt changes are code changes.

9. **Prefer reversible actions.** When two approaches achieve the same goal, choose the one that can be undone.

10. **Build in human checkpoints.** For any action that affects production systems or deletes data, pause and confirm.

---

## 17. Anti-Patterns

**God Agent**: One agent that does everything. It will hit context limits, be hard to debug, and fail at complex tasks. Break it up into specialists.

**Trusting Agent Output Without Verification**: Agents hallucinate. Always verify critical outputs -- files written, commands run, data transformed.

**Unbounded Loops**: No max iteration count. A confused agent will loop forever. Always set limits.

**Hardcoded Tool Results**: Never mock tool results in production to "help" the agent. It will make decisions based on false reality.

**Storing Secrets in Agent Context**: API keys and passwords in conversation history get logged, traced, and leaked. Use environment variables and secret managers.

**Synchronous Agent Calls in Web Servers**: Agents can take minutes. Never call them synchronously in a web request. Use async queues.

**No Human-in-the-Loop for Destructive Actions**: Agents should always pause before deleting data, running database migrations, or deploying to production.

**Ignoring Tool Errors**: If a tool returns an error, the agent must handle it explicitly. Silently continuing leads to cascading failures.

---

## 18. Exercises

**Exercise 1 -- Basic ReAct Agent**
Build an agent that searches for TODO comments in a TypeScript codebase, groups them by file and priority level, and generates a prioritized task list as markdown.

**Exercise 2 -- Multi-Tool Agent**
Build a "dependency auditor" agent that reads package.json, checks npm for known vulnerabilities using `npm audit`, and writes a security report to security-audit.md.

**Exercise 3 -- Multi-Agent Pipeline**
Build a two-agent pipeline where Agent 1 generates TypeScript code for a given spec, and Agent 2 writes unit tests for that code. The pipeline should not complete until tests pass.

**Exercise 4 -- Orchestrator Pattern**
Build an orchestrator that takes a GitHub issue URL, spawns a research agent to understand the codebase context, a code agent to implement the fix, and a review agent to verify correctness.

**Exercise 5 -- Eval Suite**
Write an eval suite for the code review agent. Define 5 test cases with known vulnerabilities (SQL injection, hardcoded password, etc.) and verify the agent catches all of them.

**Exercise 6 -- Production Hardening**
Take any agent from this masterclass and add: retry logic with exponential backoff, circuit breaker, token budget limits, structured JSON logging, and a Prometheus metrics endpoint.
