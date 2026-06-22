# Case Studies

**Real-world AI agent deployments -- what was built, how it works, what happened, and what we can learn.**

These case studies are based on publicly available information from company blogs, press releases, conference talks, and industry reporting as of mid-2025. Specific metrics are cited where companies have disclosed them.

---

## Table of Contents

1. [Customer Support: Klarna](#1-customer-support-klarna)
2. [Customer Support: Sierra](#2-customer-support-sierra)
3. [Code Generation: GitHub Copilot](#3-code-generation-github-copilot)
4. [Code Generation: Cursor](#4-code-generation-cursor)
5. [Autonomous Software Engineering: Devin](#5-autonomous-software-engineering-devin)
6. [Sales Automation: 11x.ai](#6-sales-automation-11xai)
7. [Sales Automation: Artisan AI](#7-sales-automation-artisan-ai)
8. [Healthcare: Ambient Clinical Documentation](#8-healthcare-ambient-clinical-documentation)
9. [Legal: Contract Analysis and Review](#9-legal-contract-analysis-and-review)
10. [Finance: Fraud Detection and Analysis](#10-finance-fraud-detection-and-analysis)
11. [Enterprise Search: Glean](#11-enterprise-search-glean)
12. [Autonomous Browsing: Operator and Computer Use](#12-autonomous-browsing-operator-and-computer-use)

---

## 1. Customer Support: Klarna

### Problem

Klarna, the Swedish fintech company, handled millions of customer support interactions annually across 23 markets and 35+ languages. Support costs were significant, and scaling human agents linearly with customer growth was unsustainable.

### Solution

Klarna deployed an AI assistant powered by OpenAI across their entire customer support operation. The assistant handles the full support workflow: answering questions, resolving disputes, processing refunds, and managing account inquiries.

### Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Customer  │────>│  AI Assistant │────>│  Klarna APIs    │
│  (Chat/App) │     │  (OpenAI)     │     │  - Refunds      │
│             │<────│              │<────│  - Orders       │
└─────────────┘     │  + RAG with  │     │  - Accounts     │
                    │  knowledge   │     │  - Disputes     │
                    │  base        │     └─────────────────┘
                    │              │
                    │  + Guardrails│     ┌─────────────────┐
                    │  + Escalation│────>│  Human Agents   │
                    │              │     │  (complex cases) │
                    └──────────────┘     └─────────────────┘
```

### Key Results (as publicly reported)

- The AI assistant handled the equivalent work of 700 full-time human agents in its first month
- Average resolution time dropped from 11 minutes to 2 minutes
- Customer satisfaction scores were on par with human agents
- Available 24/7 in 35+ languages
- Klarna projected $40 million in annual profit improvement from the deployment

### Lessons Learned

1. **Start with high-volume, well-defined tasks.** Klarna did not attempt open-ended conversation. They focused on specific support workflows (refunds, order status, account changes) where the expected actions are well-defined.

2. **Invest in integration, not just AI.** The AI assistant's value came from its ability to actually process refunds and modify orders -- not just answer questions. Tool integration was as important as the language model.

3. **Maintain human escalation.** Complex cases, angry customers, and edge cases still route to humans. The AI handles the 80% of cases that follow patterns.

4. **Multi-language is a superpower.** Supporting 35 languages with human agents is enormously expensive. LLMs handle multilingual support with minimal marginal cost.

5. **Measure everything.** Klarna tracked resolution time, satisfaction, escalation rate, and cost per interaction to validate the deployment.

### Relevance to This Course

- Module 4 (Tool Use): The assistant calls Klarna's internal APIs
- Module 6 (RAG): Knowledge base for policies and procedures
- Module 7 (Multi-Agent): Routing between AI and human agents
- Module 12 (Safety): Guardrails for financial operations
- Module 16 (Cost): Quantifying ROI of AI agent deployment

---

## 2. Customer Support: Sierra

### Problem

Enterprises needed conversational AI agents for customer support that could integrate deeply with their existing systems, maintain brand voice, and handle complex multi-step workflows -- not just FAQ chatbots.

### Solution

Sierra, founded by former Salesforce co-CEO Bret Taylor and ex-Google AI lead Clay Bavor, built a platform for deploying brand-specific AI agents. Their agents go beyond answering questions -- they can process exchanges, manage subscriptions, update accounts, and handle complex customer service workflows.

### Architecture

```
┌─────────────┐     ┌──────────────────────────────┐
│   Customer  │────>│     Sierra Agent Platform     │
│             │     │                                │
│             │     │  ┌────────────┐  ┌──────────┐ │
│             │     │  │ Brand Voice│  │ Quality  │ │
│             │<────│  │ Layer      │  │ Assurance│ │
│             │     │  └────────────┘  └──────────┘ │
└─────────────┘     │                                │
                    │  ┌────────────────────────┐    │
                    │  │ Action Engine           │    │
                    │  │ - CRM integration       │    │
                    │  │ - Order management       │    │
                    │  │ - Subscription mgmt      │    │
                    │  │ - Returns processing     │    │
                    │  └────────────────────────┘    │
                    │                                │
                    │  ┌────────────────────────┐    │
                    │  │ Supervisor + Escalation │    │
                    │  └────────────────────────┘    │
                    └──────────────────────────────┘
```

### Key Results

- Deployed by brands including WeightWatchers, Sonos, SiriusXM, and OluKai
- Handles complex workflows like processing product exchanges with size/color changes
- Maintains consistent brand voice across all interactions
- Reports resolution rates exceeding traditional chatbots by significant margins

### Lessons Learned

1. **Brand voice matters enormously.** A luxury brand's support agent should sound different from a budget retailer's. Sierra treats brand voice as a first-class engineering problem, not an afterthought.

2. **Actions, not answers.** The value is in executing workflows (processing an exchange, updating a subscription), not just providing information. This requires deep integration with client systems.

3. **Quality assurance is a product feature.** Sierra built a QA layer that monitors agent interactions for accuracy, tone, and policy compliance in real-time.

4. **Platform approach enables scale.** Building a platform rather than custom solutions per client lets Sierra reuse patterns while customizing per brand.

5. **Enterprise sales requires trust.** The supervised/guardrailed approach matters for enterprise adoption. Companies need confidence the AI won't damage their brand.

---

## 3. Code Generation: GitHub Copilot

### Problem

Software development is time-consuming, with developers spending significant time writing boilerplate, looking up APIs, and implementing patterns they have used before. Productivity tools were limited to autocomplete and snippet libraries.

### Solution

GitHub Copilot, powered by OpenAI's Codex models (later GPT-4), provides AI-powered code suggestions directly in the IDE. It evolved from simple code completion to an agent-like system that can understand context, generate entire functions, explain code, fix bugs, and (with Copilot Workspace) plan and implement features.

### Architecture (Copilot Evolution)

```
Generation 1: Code Completion (2021)
┌──────────┐     ┌───────────┐     ┌──────────┐
│  Editor  │────>│  Codex    │────>│  Single  │
│  Context │     │  Model    │     │  Suggest  │
└──────────┘     └───────────┘     └──────────┘

Generation 2: Copilot Chat (2023)
┌──────────┐     ┌───────────┐     ┌──────────┐
│  Editor  │────>│  GPT-4    │────>│ Convers- │
│  + Repo  │     │  + Tools  │     │  ational │
│  Context │     │  + RAG    │     │  Output  │
└──────────┘     └───────────┘     └──────────┘

Generation 3: Copilot Agent Mode (2024-2025)
┌──────────┐     ┌──────────────────────┐     ┌──────────┐
│  Task    │────>│  Agent Loop          │────>│  Multi-  │
│  Desc.   │     │  - Plan              │     │  file    │
│          │     │  - Edit files        │     │  Changes │
│          │     │  - Run terminal      │     │  + PR    │
│          │     │  - Read errors       │     │          │
│          │     │  - Self-correct      │     │          │
└──────────┘     └──────────────────────┘     └──────────┘
```

### Key Results

- Over 1.8 million paid subscribers by early 2025
- GitHub reported 55% faster task completion for developers using Copilot
- Over 3 billion lines of code suggested (the acceptance rate is the meaningful metric, and it varies by language/task)
- $2 billion+ ARR making it one of the fastest-growing developer tools

### Lessons Learned

1. **Latency is critical for code tools.** Suggestions must appear in < 500ms to feel natural. This drove aggressive optimization: prompt compression, model distillation, speculative decoding, and caching.

2. **Context is everything.** Code completion quality depends heavily on the right context: current file, related files, imports, project conventions. RAG over the codebase was a major quality improvement.

3. **Progressive disclosure of capability.** Starting with inline suggestions (low risk, easy to evaluate), then chat (medium risk), then agent mode (high risk, high reward). Each step built user trust.

4. **Measuring productivity is hard.** "Lines of code" is a terrible metric. GitHub invested heavily in measuring task completion time, code quality, and developer satisfaction.

5. **The business model works at scale.** At $10-19/month, Copilot was initially unprofitable per user due to high inference costs. As models became cheaper and caching more effective, unit economics improved dramatically.

### Relevance to This Course

- Module 3 (First Agent): Agent loop for code generation
- Module 4 (Tool Use): Terminal execution, file system access
- Module 15 (Performance): Latency optimization is critical
- Module 16 (Cost): Managing inference costs at scale
- Module 17 (Products): Progressive feature rollout, UX design

---

## 4. Code Generation: Cursor

### Problem

While GitHub Copilot enhanced the traditional IDE experience, developers wanted more agentic code editing -- an AI that could understand entire codebases, make multi-file changes, and reason about architecture decisions.

### Solution

Cursor, built on VS Code, reimagined the code editor as an AI-native environment. It uses multiple models (Claude, GPT-4o, custom models), deep codebase indexing, and an agent mode that can plan and execute complex coding tasks across multiple files.

### Architecture

```
┌─────────────────────────────────────────────────┐
│                 Cursor IDE                       │
│                                                   │
│  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  Codebase    │  │      Agent Mode          │  │
│  │  Indexer     │  │                          │  │
│  │              │  │  ┌─────────────────────┐ │  │
│  │  - Embeddings│  │  │  Task Planning      │ │  │
│  │  - AST parse │  │  │  ↓                  │ │  │
│  │  - Symbol    │  │  │  File Editing       │ │  │
│  │    graph     │  │  │  ↓                  │ │  │
│  │              │  │  │  Terminal Exec      │ │  │
│  └──────┬───────┘  │  │  ↓                  │ │  │
│         │          │  │  Error Analysis     │ │  │
│         │          │  │  ↓                  │ │  │
│         └─────────>│  │  Self-Correction    │ │  │
│                    │  └─────────────────────┘ │  │
│  ┌──────────────┐  │                          │  │
│  │  Tab Autocmp │  │  Multi-model routing:   │  │
│  │  (custom     │  │  - Fast model for tab   │  │
│  │   model)     │  │  - Claude for agent     │  │
│  └──────────────┘  │  - GPT-4o for chat     │  │
│                    └──────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

### Key Results

- Grew from launch to reportedly $100M+ ARR in under 2 years
- Became the primary IDE for many AI-focused engineering teams
- Tab completion model fine-tuned for low-latency, high-acceptance-rate suggestions
- Agent mode can implement features spanning 10+ files

### Lessons Learned

1. **Codebase understanding is the moat.** The key differentiator is not which LLM you use but how well you index and retrieve relevant code context. Cursor invested heavily in codebase indexing (AST parsing, embedding, symbol graphs).

2. **Model routing is essential.** Different tasks need different models: tab completion needs a fast, small model; agent mode needs a powerful model; chat can use a balance. One model does not fit all.

3. **The diff as a UI pattern.** Showing proposed changes as a diff (accept/reject per change) gives users control and builds trust. Users can review AI suggestions with the same workflow they use for code review.

4. **Custom models for specific tasks.** Cursor trained a custom model for tab completion optimized for speed and acceptance rate. General-purpose models are not optimal for every sub-task.

5. **Community and word-of-mouth.** In the developer tools space, quality drives adoption. Cursor grew primarily through developers showing other developers, not through marketing.

---

## 5. Autonomous Software Engineering: Devin

### Problem

While code completion and chat-based assistants help with individual coding tasks, organizations wanted AI that could handle entire engineering tasks autonomously -- from understanding a ticket to delivering a working pull request.

### Solution

Cognition Labs built Devin, marketed as the "first AI software engineer." Devin operates in a sandboxed development environment with its own terminal, browser, and code editor. It can plan implementations, write code, debug issues, and interact with production systems.

### Architecture

```
┌──────────────────────────────────────────────────┐
│              Devin Environment                    │
│                                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│  │  Code    │  │ Terminal │  │   Browser    │   │
│  │  Editor  │  │          │  │              │   │
│  └──────────┘  └──────────┘  └──────────────┘   │
│                                                    │
│  ┌────────────────────────────────────────────┐   │
│  │            Agent Controller                 │   │
│  │                                             │   │
│  │  1. Read and understand task                │   │
│  │  2. Plan implementation                     │   │
│  │  3. Write code across files                 │   │
│  │  4. Run and debug                           │   │
│  │  5. Search web for docs/solutions           │   │
│  │  6. Self-correct from errors                │   │
│  │  7. Create PR with description              │   │
│  └────────────────────────────────────────────┘   │
│                                                    │
│  ┌────────────────────────────────────────────┐   │
│  │          Long-Term Memory                   │   │
│  │  - Project context                          │   │
│  │  - Past decisions                           │   │
│  │  - Learned patterns                         │   │
│  └────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────┘
```

### Key Results

- Successfully completed real-world engineering tasks on Upwork (reported by Cognition)
- Passed practical engineering interviews at major tech companies
- Handled tasks including bug fixes, feature implementation, and model fine-tuning
- Industry debate about the actual success rate on complex, real-world tasks

### Lessons Learned

1. **The gap between demos and production is large.** Devin's impressive demos faced scrutiny when independent evaluations showed lower success rates on complex real-world tasks. This is a recurring pattern in AI agent demos.

2. **Sandboxed environments are essential.** Giving an AI agent access to a code editor, terminal, and browser requires careful sandboxing. Security and resource controls are foundational, not optional.

3. **Planning matters more than coding.** The hardest part is not writing code -- it is understanding requirements, making architecture decisions, and knowing when to ask for clarification. This mirrors human engineering.

4. **Iteration depth varies wildly.** Simple tasks might take 5 agent loop iterations. Complex debugging might take 50+. Cost and time are hard to predict, making pricing and SLAs challenging.

5. **Human oversight remains necessary.** Even when Devin produces working code, human review of the approach, architecture decisions, and edge case handling is important. The role shifts from writing code to reviewing and guiding AI-written code.

### Relevance to This Course

- Module 3 (First Agent): Understanding the agent loop for complex tasks
- Module 8 (Planning): Task decomposition for engineering work
- Module 12 (Safety): Sandboxing for code execution
- Module 14 (Observability): Debugging long agent runs
- Module 17 (Products): The gap between demo and production

---

## 6. Sales Automation: 11x.ai

### Problem

Sales development is labor-intensive. SDRs spend hours researching prospects, writing personalized outreach, following up on non-responses, and qualifying leads. The process is repetitive but requires enough personalization that simple templates don't work.

### Solution

11x.ai built "Alice," an AI sales development representative that handles the outbound sales process: researching prospects, writing personalized emails, scheduling meetings, and managing follow-ups. The agent operates autonomously with CRM integration.

### Architecture

```
┌──────────────────────────────────────────────┐
│            Alice (AI SDR)                     │
│                                                │
│  ┌──────────────┐    ┌─────────────────────┐  │
│  │   Research    │    │   Personalization   │  │
│  │   Agent       │    │   Engine            │  │
│  │              │    │                     │  │
│  │  - LinkedIn  │───>│  - Company context  │  │
│  │  - Company   │    │  - Role relevance   │  │
│  │    data      │    │  - Recent events    │  │
│  │  - News      │    │  - Pain points      │  │
│  └──────────────┘    └────────┬────────────┘  │
│                               │                │
│                      ┌────────▼────────────┐  │
│                      │   Outreach Agent    │  │
│                      │                     │  │
│                      │  - Write emails     │  │
│                      │  - Schedule follow  │  │
│                      │  - Handle replies   │  │
│                      │  - Book meetings    │  │
│                      └────────┬────────────┘  │
│                               │                │
│                      ┌────────▼────────────┐  │
│                      │   CRM Integration   │  │
│                      │  (Salesforce, etc.)  │  │
│                      └─────────────────────┘  │
└──────────────────────────────────────────────┘
```

### Lessons Learned

1. **Personalization at scale is the value proposition.** The agent's ability to research each prospect and craft a personalized message is what differentiates it from blast email tools. The quality of research directly impacts response rates.

2. **CRM integration is table stakes.** Agents must read and write to CRM systems. Without integration, they create data silos and extra work for human teams.

3. **Follow-up timing and persistence matter.** The agent manages multi-touch sequences, adjusting timing and messaging based on engagement signals. This is a well-defined workflow that agents handle well.

4. **Compliance is non-negotiable.** Email outreach is subject to CAN-SPAM, GDPR, and other regulations. The agent must manage opt-outs, frequency limits, and data handling correctly.

---

## 7. Sales Automation: Artisan AI

### Problem

Similar to 11x.ai, Artisan tackles the sales outreach problem but positions their AI workers ("Artisans") as complete replacements for specific roles, with a broader vision of AI workers for business functions.

### Solution

Artisan's "Ava" is an AI BDR (Business Development Representative) that manages outbound campaigns. It includes a database of prospect data, automated research, multi-channel outreach (email, LinkedIn, phone), and a self-optimizing approach that adjusts messaging based on response data.

### Lessons Learned

1. **Data is a competitive moat.** Having a built-in prospect database (rather than just connecting to third-party data) provides a more seamless experience and better data quality.

2. **Multi-channel orchestration.** Email-only outreach is declining in effectiveness. Agents that coordinate across email, LinkedIn, and phone see better results, but this adds significant integration complexity.

3. **Self-optimization drives long-term value.** Agents that learn which messaging works (A/B testing at scale) improve over time, unlike static templates. This compounds into a significant advantage.

4. **The "AI employee" framing is risky.** Marketing AI as a replacement for humans creates backlash and sets unrealistic expectations. Positioning as "augmentation" is more accurate and better received.

---

## 8. Healthcare: Ambient Clinical Documentation

### Problem

Physicians spend an estimated 2 hours on documentation for every 1 hour of patient care. This leads to burnout, reduced patient face-time, and documentation quality issues. The "pajama time" problem (doctors doing charts at home) contributes to healthcare workforce attrition.

### Solution

Companies like Nuance (Microsoft), Abridge, and Nabla built AI agents that listen to patient-doctor conversations and automatically generate clinical documentation -- visit notes, referral letters, prescriptions, and EHR entries.

### Architecture

```
┌──────────┐     ┌──────────────┐     ┌──────────────────────┐
│  Ambient │────>│   Speech     │────>│   Clinical NLP       │
│  Mic     │     │   to Text    │     │   Agent              │
│  (Room)  │     │   (Whisper/  │     │                      │
└──────────┘     │   custom)    │     │  - Extract diagnoses  │
                 └──────────────┘     │  - Identify meds     │
                                      │  - Note allergies    │
                                      │  - Structure note    │
                                      │  - Code ICD-10      │
                                      └──────────┬───────────┘
                                                  │
                                      ┌───────────▼───────────┐
                                      │   Physician Review    │
                                      │   (Human-in-the-Loop) │
                                      │                       │
                                      │   Approve / Edit      │
                                      └───────────┬───────────┘
                                                  │
                                      ┌───────────▼───────────┐
                                      │   EHR Integration     │
                                      │   (Epic, Cerner)      │
                                      └───────────────────────┘
```

### Key Results

- Nuance DAX reports saving physicians 50% of documentation time
- Abridge reports 3 hours per day saved per provider
- Patient satisfaction increases (doctors look at patients, not screens)
- Note quality often improves (structured extraction vs. hurried typing)

### Lessons Learned

1. **Human-in-the-loop is mandatory in healthcare.** No AI system generates clinical documentation without physician review. The liability and safety implications make autonomous operation unacceptable in this domain.

2. **Domain-specific models outperform general ones.** Medical terminology, abbreviations, and context require specialized training or extensive prompting. General-purpose LLMs miss clinical nuances.

3. **Integration with existing systems is the hardest part.** EHR systems (Epic, Cerner) have complex APIs and strict certification requirements. Technical integration takes longer than building the AI.

4. **Privacy is paramount.** Healthcare conversations contain extremely sensitive data. HIPAA compliance, data encryption, and audit logging are not optional -- they are prerequisites.

5. **The ROI is clear and measurable.** When you can show physicians saving 2+ hours per day, the business case writes itself. This is an ideal use case: high-value task, clear metric, well-defined workflow.

### Relevance to This Course

- Module 5 (Memory): Maintaining patient context across visit
- Module 9 (Protocols): Structured data exchange with EHR systems
- Module 12 (Safety): Medical domain guardrails
- Module 16 (Cost): ROI calculation for specialized deployments

---

## 9. Legal: Contract Analysis and Review

### Problem

Contract review is expensive, time-consuming, and error-prone. Junior lawyers spend hundreds of hours reviewing contracts for risks, non-standard clauses, and compliance issues. The work is critical but repetitive.

### Solution

Companies like Harvey AI, Ironclad, and Luminance built AI agents that analyze contracts, flag risks, extract key terms, and suggest revisions. Harvey AI, backed by significant investment, focuses on AI for professional services firms.

### Architecture

```
┌──────────────┐     ┌──────────────────────────────┐
│  Contract    │────>│     Contract Analysis Agent   │
│  (PDF/DOCX)  │     │                                │
└──────────────┘     │  ┌──────────────────────────┐  │
                     │  │  Document Parser          │  │
                     │  │  (OCR, structure extract) │  │
                     │  └────────────┬─────────────┘  │
                     │               │                 │
                     │  ┌────────────▼─────────────┐  │
                     │  │  Clause Classifier        │  │
                     │  │  (identify clause types)  │  │
                     │  └────────────┬─────────────┘  │
                     │               │                 │
                     │  ┌────────────▼─────────────┐  │
                     │  │  Risk Analyzer            │  │
                     │  │  + Company playbook       │  │
                     │  │  + Jurisdiction rules     │  │
                     │  └────────────┬─────────────┘  │
                     │               │                 │
                     │  ┌────────────▼─────────────┐  │
                     │  │  Revision Suggester       │  │
                     │  │  (alternative language)   │  │
                     │  └──────────────────────────┘  │
                     └──────────────────────────────┘
```

### Lessons Learned

1. **RAG over company playbooks is essential.** Every firm has its own risk tolerance, preferred language, and negotiation positions. The AI must be grounded in the firm's specific playbook, not just general legal knowledge.

2. **Confidence calibration matters enormously.** Flagging a low-risk clause as high-risk wastes lawyer time. Missing a high-risk clause is a liability. The AI must calibrate its confidence and be transparent about uncertainty.

3. **Workflow integration beats standalone tools.** Legal teams don't want to copy-paste into a separate AI tool. Integration with document management systems (iManage, NetDocuments) and workflow tools is critical for adoption.

4. **The AI augments, it does not replace.** AI handles first-pass review, humans handle judgment calls. This framing is important for adoption in a profession that is cautious about AI.

5. **Jurisdiction-specific knowledge is critical.** Contract law varies significantly by jurisdiction. An AI that provides US-centric analysis for a UK contract is worse than no AI at all.

---

## 10. Finance: Fraud Detection and Analysis

### Problem

Financial institutions process millions of transactions daily. Traditional rule-based fraud detection generates high false positive rates (often 90%+), and investigating alerts is labor-intensive. Sophisticated fraud patterns evolve faster than rules can be updated.

### Solution

Banks and fintech companies deploy AI agents that analyze transaction patterns, investigate alerts, and provide detailed fraud assessments. The agents combine ML-based anomaly detection with LLM-powered investigation and explanation.

### Architecture

```
┌──────────────┐     ┌────────────────────────────────────┐
│ Transaction  │────>│     Fraud Detection Pipeline        │
│   Stream     │     │                                      │
└──────────────┘     │  ┌──────────────┐  ┌─────────────┐ │
                     │  │  ML Anomaly  │  │  Rule       │ │
                     │  │  Detection   │  │  Engine     │ │
                     │  └──────┬───────┘  └──────┬──────┘ │
                     │         │                  │        │
                     │  ┌──────▼──────────────────▼──────┐ │
                     │  │      Alert Generation          │ │
                     │  └──────────────┬─────────────────┘ │
                     │                 │                    │
                     │  ┌──────────────▼─────────────────┐ │
                     │  │    AI Investigation Agent       │ │
                     │  │                                 │ │
                     │  │  - Pull transaction history     │ │
                     │  │  - Analyze spending patterns    │ │
                     │  │  - Check device/location data   │ │
                     │  │  - Cross-reference with known   │ │
                     │  │    fraud patterns               │ │
                     │  │  - Generate investigation report│ │
                     │  │  - Recommend action             │ │
                     │  └──────────────┬─────────────────┘ │
                     │                 │                    │
                     │  ┌──────────────▼─────────────────┐ │
                     │  │    Human Analyst Review         │ │
                     │  │    (for high-value/uncertain)   │ │
                     │  └────────────────────────────────┘ │
                     └────────────────────────────────────┘
```

### Lessons Learned

1. **LLMs complement ML models -- they don't replace them.** Traditional ML models are better at pattern detection on structured data. LLMs add value in investigation (synthesizing evidence), explanation (why this is suspicious), and decision support (what action to take).

2. **Explainability is regulatory.** Regulators require explanations for why transactions are flagged or blocked. LLM-generated investigation reports help meet this requirement.

3. **False positive reduction is the key metric.** Reducing false positives from 90% to 50% doubles investigator productivity. AI investigation agents that auto-clear obvious false positives have immediate ROI.

4. **Speed matters.** Fraud is time-sensitive. If it takes 24 hours to investigate an alert, the money is gone. AI agents that investigate in minutes enable real-time blocking.

5. **Adversarial robustness is critical.** Fraudsters will probe the system to understand its thresholds and patterns. The system must be robust against adversarial inputs and adapt to evolving fraud patterns.

---

## 11. Enterprise Search: Glean

### Problem

Enterprise knowledge is scattered across dozens of tools -- Google Drive, Slack, Jira, Confluence, email, CRM, code repositories. Finding the right information requires knowing where to look and often asking colleagues.

### Solution

Glean built an enterprise AI assistant that indexes content across 100+ enterprise applications and provides a unified search and conversational interface. The assistant can answer questions, summarize documents, and take actions across connected systems.

### Architecture

```
┌──────────────────────────────────────────────┐
│              Glean Platform                   │
│                                                │
│  ┌────────────────────────────────────────┐   │
│  │          Connector Layer               │   │
│  │  Slack  Drive  Jira  Confluence  ...  │   │
│  └──────────────────┬────────────────────┘   │
│                     │                         │
│  ┌──────────────────▼────────────────────┐   │
│  │          Knowledge Graph               │   │
│  │  - Documents + metadata               │   │
│  │  - People + expertise                 │   │
│  │  - Projects + relationships           │   │
│  │  - Permissions (inherited from source)│   │
│  └──────────────────┬────────────────────┘   │
│                     │                         │
│  ┌──────────────────▼────────────────────┐   │
│  │           AI Assistant                 │   │
│  │  - RAG over enterprise knowledge      │   │
│  │  - Permission-aware retrieval         │   │
│  │  - Action execution (create doc, etc.)│   │
│  └───────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

### Lessons Learned

1. **Permission-aware search is non-negotiable.** Enterprise search that ignores permissions is a security nightmare. Every search result must respect the source system's access controls.

2. **Freshness is a key differentiator.** Enterprise knowledge changes constantly. A search system that indexes weekly misses recent decisions, messages, and documents. Near-real-time indexing is expected.

3. **People knowledge is as important as document knowledge.** "Who knows about X?" is as common as "What is X?" The system must understand expertise and organizational context.

4. **Enterprise deployments are complex.** Each company has a unique set of tools, permissions models, and data governance requirements. The connector and permission layers are the hardest engineering challenges.

5. **The assistant layer is where AI adds exponential value.** Search finds documents. An AI assistant synthesizes answers from multiple documents, explains context, and takes actions -- a fundamentally different (and more valuable) capability.

---

## 12. Autonomous Browsing: Operator and Computer Use

### Problem

Many workflows require interacting with web applications that don't have APIs -- filling forms, navigating multi-step processes, extracting information from web pages. These tasks are tedious for humans but not easily automated with traditional tools.

### Solution

OpenAI's Operator and Anthropic's Computer Use feature enable AI agents to control a web browser (or entire computer) visually -- navigating pages, clicking buttons, filling forms, and reading content by interpreting screenshots.

### Architecture

```
┌──────────────┐     ┌───────────────────────────────┐
│   User Task  │────>│    Browser Agent                │
│  "Book a     │     │                                 │
│   flight"    │     │  ┌───────────────────────────┐  │
└──────────────┘     │  │  Vision Model             │  │
                     │  │  (interprets screenshots)  │  │
                     │  └────────────┬──────────────┘  │
                     │               │                  │
                     │  ┌────────────▼──────────────┐  │
                     │  │  Action Planner            │  │
                     │  │  (click, type, scroll)     │  │
                     │  └────────────┬──────────────┘  │
                     │               │                  │
                     │  ┌────────────▼──────────────┐  │
                     │  │  Browser Controller        │  │
                     │  │  (Puppeteer/Playwright)    │  │
                     │  └────────────┬──────────────┘  │
                     │               │                  │
                     │  ┌────────────▼──────────────┐  │
                     │  │  Verification             │  │
                     │  │  (did the action work?)    │  │
                     │  └───────────────────────────┘  │
                     └───────────────────────────────┘
```

### Lessons Learned

1. **Visual grounding is powerful but slow.** Taking screenshots, sending them to a vision model, and deciding actions takes seconds per step. Tasks that take a human 30 seconds might take an agent 5 minutes.

2. **Websites break agents constantly.** Popups, CAPTCHAs, dynamic loading, A/B tests, and layout changes break visual agents. Robustness is the primary engineering challenge.

3. **Security is the elephant in the room.** An agent with browser access can navigate to any site, fill any form, and potentially complete purchases or share sensitive information. Guardrails must be very strong.

4. **API > Browser when available.** Browser automation should be a last resort. If an API exists, it is faster, more reliable, and cheaper. Browser agents are for the "last mile" of integration.

5. **The user trust problem.** Users are uncomfortable watching an AI control their browser, especially for sensitive tasks. Transparency (showing what the agent is doing) and confirmation steps (before irreversible actions) are essential.

### Relevance to This Course

- Module 4 (Tool Use): Browser as a tool
- Module 8 (Planning): Multi-step web navigation planning
- Module 12 (Safety): Securing browser access, preventing unauthorized actions
- Module 15 (Performance): Optimizing screenshot-based workflows

---

## Cross-Cutting Themes

Looking across all case studies, several themes emerge consistently:

### 1. Human-in-the-Loop is Standard, Not Optional
Every successful deployment keeps humans in the loop for high-risk decisions, quality assurance, or edge cases. Pure autonomy is the exception, not the rule.

### 2. Integration is Harder Than AI
In most deployments, connecting to existing systems (CRM, EHR, databases, APIs) took more engineering effort than building the AI components.

### 3. The Demo-to-Production Gap is Real
What works in a demo often fails in production. Real users send unexpected inputs, edge cases are common, and reliability requirements are much higher than demos suggest.

### 4. Cost Management is a First-Class Concern
Every deployment required explicit cost optimization -- model routing, caching, prompt optimization, or some combination. LLM API costs at scale are significant.

### 5. Evaluation Drives Quality
Teams that invested in evaluation infrastructure (automated metrics, human review, A/B testing) shipped better products. Teams that relied on vibes shipped unreliable ones.

### 6. Domain Expertise Matters More Than AI Expertise
The best AI agents are built by teams that deeply understand the problem domain. AI is the tool; domain knowledge determines whether it's applied correctly.

### 7. Start Narrow, Expand Gradually
Every successful deployment started with a narrow, well-defined use case and expanded over time. Attempting to build a general-purpose agent from the start consistently leads to unreliable systems.

---

*These case studies are snapshots. The AI agent space evolves rapidly. Revisit primary sources for the latest developments.*
