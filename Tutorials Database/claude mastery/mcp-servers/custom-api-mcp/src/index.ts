#!/usr/bin/env node
/**
 * custom-api-mcp — wraps a generic REST API as an MCP server.
 *
 * See MCP_MASTERCLASS.md §8 ("Building a Custom API MCP Server") for the
 * full walkthrough. This file follows that pattern: a small declarative
 * list of tools (API_TOOLS), each mapped to an HTTP method + path builder +
 * Zod input schema, dispatched generically in CallTool.
 *
 * Configure via environment variables (see .env.example):
 *   API_BASE_URL  - base URL of the wrapped API
 *   API_TOKEN     - bearer token for Authorization header
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Logging — MCP servers communicate over stdout via stdio transport, so all
// logs MUST go to stderr (see MCP_MASTERCLASS.md §12, "Logging Pattern").
// ---------------------------------------------------------------------------
const log = {
  info: (msg: string, data?: unknown) =>
    console.error(`[INFO] ${new Date().toISOString()} ${msg}`, data ?? ""),
  error: (msg: string, err?: unknown) =>
    console.error(
      `[ERROR] ${new Date().toISOString()} ${msg}`,
      err instanceof Error ? err.stack : err
    ),
};

// ---------------------------------------------------------------------------
// Generic API client
// ---------------------------------------------------------------------------
class APIClient {
  constructor(
    private baseUrl: string,
    private headers: Record<string, string>
  ) {}

  async get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(endpoint, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    }
    return this.request<T>("GET", url.toString());
  }

  async post<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request<T>("POST", new URL(endpoint, this.baseUrl).toString(), body);
  }

  private async request<T>(method: string, url: string, body?: unknown): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...this.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`API error ${response.status}: ${text}`);
    }

    return response.json() as Promise<T>;
  }
}

// ---------------------------------------------------------------------------
// Tool definitions — declarative: name, description, HTTP method, path
// builder, and a Zod schema used for both validation and the JSON Schema
// advertised to the model.
// ---------------------------------------------------------------------------
const getUserSchema = z.object({
  user_id: z.string().min(1).describe("User ID"),
});

const createOrderSchema = z.object({
  customer_id: z.string().min(1),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
  shipping_address: z.string().min(1).optional(),
});

interface ToolDef<TSchema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: "GET" | "POST";
  schema: TSchema;
  buildPath: (args: z.infer<TSchema>) => string;
}

const API_TOOLS: ToolDef<z.ZodTypeAny>[] = [
  {
    name: "get_user",
    description:
      "Get user details by ID. Use this BEFORE create_order to confirm the " +
      "customer exists.",
    method: "GET",
    schema: getUserSchema,
    buildPath: (args) => `/users/${(args as z.infer<typeof getUserSchema>).user_id}`,
  },
  {
    name: "create_order",
    description:
      "Create a new order for an existing customer. Call get_user first to " +
      "verify the customer_id is valid.",
    method: "POST",
    schema: createOrderSchema,
    buildPath: () => "/orders",
  },
];

// Convert a Zod schema to a minimal JSON Schema for the tools/list response.
// (For larger projects, use `zod-to-json-schema`; kept inline here so this
// example has zero extra dependencies beyond the MCP SDK and zod.)
function zodToJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as Record<string, z.ZodTypeAny>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, value] of Object.entries(shape)) {
      properties[key] = zodToJsonSchema(value);
      if (!value.isOptional()) required.push(key);
    }
    return { type: "object", properties, required };
  }
  if (schema instanceof z.ZodString) return { type: "string", description: schema.description };
  if (schema instanceof z.ZodNumber) return { type: "number", description: schema.description };
  if (schema instanceof z.ZodArray) return { type: "array", items: zodToJsonSchema(schema.element) };
  if (schema instanceof z.ZodOptional) return zodToJsonSchema(schema.unwrap());
  return { type: "string" };
}

// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------
const client = new APIClient(process.env.API_BASE_URL || "https://api.example.com", {
  Authorization: `Bearer ${process.env.API_TOKEN ?? ""}`,
});

const server = new Server(
  { name: "custom-api-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: API_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: zodToJsonSchema(tool.schema),
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: rawArgs } = request.params;
  const toolDef = API_TOOLS.find((t) => t.name === name);

  if (!toolDef) {
    return {
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
      isError: true,
    };
  }

  const parsed = toolDef.schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      content: [
        { type: "text", text: `Invalid arguments for ${name}: ${parsed.error.message}` },
      ],
      isError: true,
    };
  }

  try {
    const endpoint = toolDef.buildPath(parsed.data);
    const result =
      toolDef.method === "GET"
        ? await client.get(endpoint)
        : await client.post(endpoint, parsed.data);

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    log.error(`Tool ${name} failed`, error);
    return {
      content: [
        {
          type: "text",
          text: `API error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
log.info("custom-api-mcp server started");
