# n8n Advanced — Building Custom Nodes

## Overview

Custom nodes let you package reusable integrations as proper n8n nodes — with a UI, credential management, and all the polish of built-in nodes. If you're building an integration that you'll use repeatedly across workflows, or if you're creating a product built on n8n, custom nodes are the right tool.

```
┌────────────────────────────────────────────────────────────┐
│              Custom Node Architecture                        │
│                                                              │
│  TypeScript source                                          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  MyService.node.ts                                    │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────────┐  │  │
│  │  │ description│  │  execute() │  │  credentials   │  │  │
│  │  │ (metadata, │  │  (the      │  │  (auth config) │  │  │
│  │  │  UI config)│  │  business  │  │                │  │  │
│  │  └────────────┘  │  logic)    │  └────────────────┘  │  │
│  │                  └────────────┘                       │  │
│  └──────────────────────────────────────────────────────┘  │
│                         │                                    │
│                         ▼ npm publish / local install        │
│  n8n loads node at startup                                  │
│  Node appears in the node palette                           │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Project Setup

### Prerequisites

```bash
node --version  # >= 18.x
npm --version   # >= 8.x
```

### Create from Template

n8n provides a CLI to scaffold a custom node package:

```bash
# Install the n8n node starter
npx n8n-node-dev init

# Answer prompts:
# Package name: n8n-nodes-myservice
# Node name: MyService
# Node type: regular (or trigger)
# Description: Interact with MyService API

cd n8n-nodes-myservice
npm install
```

### Project Structure

```
n8n-nodes-myservice/
├── package.json
├── tsconfig.json
├── nodes/
│   └── MyService/
│       ├── MyService.node.ts     ← main node logic
│       ├── MyService.node.json   ← node icon & metadata
│       └── myservice.svg         ← node icon (40x40 SVG)
├── credentials/
│   └── MyServiceApi.credentials.ts  ← auth definition
└── index.ts                     ← exports
```

---

## 2. Defining Credentials

```typescript
// credentials/MyServiceApi.credentials.ts
import {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class MyServiceApi implements ICredentialType {
  name = 'myServiceApi';
  displayName = 'MyService API';
  documentationUrl = 'https://docs.myservice.com/api';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },  // mask in UI
      default: '',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://api.myservice.com',
    },
  ];

  // How to add auth to requests
  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        'X-API-Key': '={{ $credentials.apiKey }}',
      },
    },
  };

  // Test request to verify credential works
  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{ $credentials.baseUrl }}',
      url: '/v1/me',  // endpoint that returns 200 when auth is valid
    },
  };
}
```

---

## 3. Building the Node

```typescript
// nodes/MyService/MyService.node.ts
import {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  NodeOperationError,
} from 'n8n-workflow';

export class MyService implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'MyService',
    name: 'myService',
    icon: 'file:myservice.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
    description: 'Interact with the MyService API',
    defaults: {
      name: 'MyService',
    },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'myServiceApi',
        required: true,
      },
    ],
    // UI definition
    properties: [
      // Resource selector
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Contact', value: 'contact' },
          { name: 'Deal', value: 'deal' },
        ],
        default: 'contact',
      },

      // Operation selector
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: {
          show: { resource: ['contact'] },
        },
        options: [
          {
            name: 'Create',
            value: 'create',
            action: 'Create a contact',
            description: 'Create a new contact',
          },
          {
            name: 'Get',
            value: 'get',
            action: 'Get a contact',
            description: 'Retrieve a contact by ID',
          },
          {
            name: 'Get Many',
            value: 'getAll',
            action: 'Get many contacts',
            description: 'Retrieve a list of contacts',
          },
          {
            name: 'Update',
            value: 'update',
            action: 'Update a contact',
          },
          {
            name: 'Delete',
            value: 'delete',
            action: 'Delete a contact',
          },
        ],
        default: 'get',
      },

      // Fields for "get" operation
      {
        displayName: 'Contact ID',
        name: 'contactId',
        type: 'string',
        required: true,
        displayOptions: {
          show: {
            resource: ['contact'],
            operation: ['get', 'update', 'delete'],
          },
        },
        default: '',
        description: 'The ID of the contact',
      },

      // Fields for "create" operation
      {
        displayName: 'Email',
        name: 'email',
        type: 'string',
        placeholder: 'name@email.com',
        required: true,
        displayOptions: {
          show: {
            resource: ['contact'],
            operation: ['create'],
          },
        },
        default: '',
      },

      // Additional fields with collection
      {
        displayName: 'Additional Fields',
        name: 'additionalFields',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: {
          show: {
            resource: ['contact'],
            operation: ['create', 'update'],
          },
        },
        options: [
          {
            displayName: 'First Name',
            name: 'firstName',
            type: 'string',
            default: '',
          },
          {
            displayName: 'Last Name',
            name: 'lastName',
            type: 'string',
            default: '',
          },
          {
            displayName: 'Phone',
            name: 'phone',
            type: 'string',
            default: '',
          },
        ],
      },
    ],
  };

  // The execute method is called once per node run
  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    const resource = this.getNodeParameter('resource', 0) as string;
    const operation = this.getNodeParameter('operation', 0) as string;
    const credentials = await this.getCredentials('myServiceApi');

    const baseUrl = credentials.baseUrl as string;
    const apiKey = credentials.apiKey as string;

    for (let i = 0; i < items.length; i++) {
      try {
        let responseData: any;

        if (resource === 'contact') {
          if (operation === 'get') {
            const contactId = this.getNodeParameter('contactId', i) as string;

            responseData = await this.helpers.request({
              method: 'GET',
              url: `${baseUrl}/v1/contacts/${contactId}`,
              headers: { 'X-API-Key': apiKey },
              json: true,
            });

          } else if (operation === 'create') {
            const email = this.getNodeParameter('email', i) as string;
            const additionalFields = this.getNodeParameter('additionalFields', i) as {
              firstName?: string;
              lastName?: string;
              phone?: string;
            };

            const body = {
              email,
              ...additionalFields,
            };

            responseData = await this.helpers.request({
              method: 'POST',
              url: `${baseUrl}/v1/contacts`,
              headers: { 'X-API-Key': apiKey },
              body,
              json: true,
            });

          } else if (operation === 'getAll') {
            // Pagination
            const limit = this.getNodeParameter('limit', i, 50) as number;

            responseData = await this.helpers.request({
              method: 'GET',
              url: `${baseUrl}/v1/contacts`,
              headers: { 'X-API-Key': apiKey },
              qs: { limit },
              json: true,
            });

            // If response is array, spread it into multiple items
            if (Array.isArray(responseData)) {
              returnData.push(...responseData.map(item => ({ json: item })));
              continue;
            }

          } else if (operation === 'delete') {
            const contactId = this.getNodeParameter('contactId', i) as string;

            await this.helpers.request({
              method: 'DELETE',
              url: `${baseUrl}/v1/contacts/${contactId}`,
              headers: { 'X-API-Key': apiKey },
              json: true,
            });

            responseData = { deleted: true, id: contactId };
          }
        }

        returnData.push({ json: responseData });

      } catch (error) {
        // Handle errors per item (rather than throwing)
        if (this.continueOnFail()) {
          returnData.push({ json: { error: error.message }, pairedItem: { item: i } });
          continue;
        }
        throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
```

---

## 4. Adding a Trigger Node

Trigger nodes start workflows. They either poll or receive webhooks.

```typescript
// nodes/MyService/MyServiceTrigger.node.ts
import { IPollFunctions, INodeType, INodeTypeDescription, INodeExecutionData } from 'n8n-workflow';

export class MyServiceTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'MyService Trigger',
    name: 'myServiceTrigger',
    icon: 'file:myservice.svg',
    group: ['trigger'],
    version: 1,
    description: 'Starts workflow on new MyService events',
    defaults: { name: 'MyService Trigger' },
    inputs: [],
    outputs: ['main'],
    credentials: [{ name: 'myServiceApi', required: true }],
    polling: true,  // poll-based trigger
    properties: [
      {
        displayName: 'Event',
        name: 'event',
        type: 'options',
        options: [
          { name: 'New Contact', value: 'contact.created' },
          { name: 'Contact Updated', value: 'contact.updated' },
        ],
        default: 'contact.created',
      },
    ],
  };

  async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
    const webhookData = this.getWorkflowStaticData('node');
    const lastCheckTime = webhookData.lastCheckTime as string || new Date(0).toISOString();

    const credentials = await this.getCredentials('myServiceApi');
    const event = this.getNodeParameter('event') as string;

    const response = await this.helpers.request({
      method: 'GET',
      url: `${credentials.baseUrl}/v1/events`,
      headers: { 'X-API-Key': credentials.apiKey },
      qs: { type: event, since: lastCheckTime },
      json: true,
    });

    webhookData.lastCheckTime = new Date().toISOString();

    if (!response.events?.length) return null;  // nothing new

    return [response.events.map((event: any) => ({ json: event }))];
  }
}
```

---

## 5. Build and Install

```bash
# Compile TypeScript
npm run build

# For development — link to local n8n
npm link
# In n8n project:
npm link n8n-nodes-myservice

# For production self-hosted n8n
# Add to package.json in n8n user data directory:
# Or use environment variable:
N8N_CUSTOM_EXTENSIONS=/path/to/n8n-nodes-myservice

# For Docker
# Mount the node directory or install during build:
RUN npm install -g n8n-nodes-myservice
```

---

## 6. Publishing to npm

```bash
# Login to npm
npm login

# Publish (must have n8n in keywords and package.json)
npm publish

# Users install with:
npm install -g n8n-nodes-myservice
# Or add to n8n community nodes UI
```

**Required in package.json:**
```json
{
  "name": "n8n-nodes-myservice",
  "version": "1.0.0",
  "keywords": ["n8n-community-node-package"],
  "n8n": {
    "credentials": ["dist/credentials/MyServiceApi.credentials.js"],
    "nodes": ["dist/nodes/MyService/MyService.node.js"]
  }
}
```

---

## Common Mistakes

**Mistake 1: Not handling `continueOnFail()`**
Built-in nodes respect the "Continue on Error" setting. Your custom node should too — check `this.continueOnFail()` before throwing.

**Mistake 2: Hardcoding the base URL**
Always pull from credentials or node parameters so users can switch between sandbox/production.

**Mistake 3: Returning wrong output shape**
The execute method must return `INodeExecutionData[][]` (array of arrays). The outer array is for multiple outputs; the inner array is the items.

**Mistake 4: Not building before testing**
TypeScript must be compiled to JavaScript before n8n loads it. Run `npm run build` after every change.

---

## Best Practices

1. **Follow n8n's resource/operation pattern** — users expect it.
2. **Use `this.helpers.request()`** instead of axios/fetch — it respects n8n's proxy settings.
3. **Add `documentationUrl`** to credentials — links to your API docs.
4. **Write integration tests** against the real API (with test credentials) before publishing.
5. **Version your node** — increment the `version` in the description when you make breaking changes.

---

## Further Reading

- [n8n Docs: Creating nodes](https://docs.n8n.io/integrations/creating-nodes/overview/)
- [n8n node starter repo](https://github.com/n8n-io/n8n-nodes-starter)
- [n8n community nodes](https://www.npmjs.com/search?q=n8n-nodes)
