/**
 * Integration Registry
 * 
 * This is the SOURCE OF TRUTH for all supported integration actions.
 * Every action the LLM can generate MUST be defined here with its
 * required parameter schema.
 * 
 * If an action is not in this registry, the workflow will be rejected
 * before execution - preventing runtime crashes from hallucinated actions.
 */

import { z } from "zod";
import type { IntegrationAction } from "@/schemas/manifest";

// =============================================================================
// PARAMETER SCHEMA DEFINITIONS
// =============================================================================

/**
 * Common schema for chat/completion messages
 */
const ChatMessageSchema = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string().min(1),
});

/**
 * Reference to a previous step's output
 * Format: ${stepId.path.to.value}
 */
const StepReferenceSchema = z.string()
  .regex(/^\$\{[a-z0-9-]+(\.[a-zA-Z0-9_]+)*\}$/)
  .or(z.string()); // Also allow literal values

// =============================================================================
// OPENAI ACTION SCHEMAS
// =============================================================================

const OpenAIChatParamsSchema = z.object({
  model: z.enum([
    "gpt-4", "gpt-4-turbo", "gpt-4o", "gpt-4o-mini",
    "gpt-3.5-turbo", "gpt-3.5-turbo-16k"
  ]).default("gpt-4o-mini"),
  messages: z.array(ChatMessageSchema).min(1),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(128000).optional(),
  systemPrompt: z.string().optional(),
}).describe("Parameters for OpenAI chat completion");

const OpenAICompleteParamsSchema = z.object({
  model: z.string().default("gpt-3.5-turbo-instruct"),
  prompt: z.string().min(1),
  maxTokens: z.number().int().min(1).max(4096).optional(),
  temperature: z.number().min(0).max(2).optional(),
}).describe("Parameters for OpenAI text completion");

const OpenAIEmbedParamsSchema = z.object({
  model: z.enum(["text-embedding-3-small", "text-embedding-3-large", "text-embedding-ada-002"])
    .default("text-embedding-3-small"),
  input: z.string().or(z.array(z.string())),
}).describe("Parameters for OpenAI embeddings");

const OpenAIImageGenerateParamsSchema = z.object({
  model: z.enum(["dall-e-3", "dall-e-2"]).default("dall-e-3"),
  prompt: z.string().min(1).max(4000),
  size: z.enum(["256x256", "512x512", "1024x1024", "1792x1024", "1024x1792"]).optional(),
  quality: z.enum(["standard", "hd"]).optional(),
  n: z.number().int().min(1).max(10).optional(),
}).describe("Parameters for DALL-E image generation");

// =============================================================================
// ANTHROPIC ACTION SCHEMAS
// =============================================================================

const AnthropicChatParamsSchema = z.object({
  model: z.enum([
    "claude-3-opus-20240229",
    "claude-3-sonnet-20240229", 
    "claude-3-haiku-20240307",
    "claude-3-5-sonnet-20241022"
  ]).default("claude-3-5-sonnet-20241022"),
  messages: z.array(ChatMessageSchema).min(1),
  maxTokens: z.number().int().min(1).max(200000).default(4096),
  temperature: z.number().min(0).max(1).optional(),
  systemPrompt: z.string().optional(),
}).describe("Parameters for Anthropic Claude chat");

const AnthropicCompleteParamsSchema = z.object({
  model: z.string(),
  prompt: z.string().min(1),
  maxTokens: z.number().int().min(1).max(100000).default(4096),
}).describe("Parameters for Anthropic completion");

// =============================================================================
// GEMINI ACTION SCHEMAS
// =============================================================================

const GeminiChatParamsSchema = z.object({
  model: z.enum(["gemini-pro", "gemini-1.5-pro", "gemini-1.5-flash", "gemini-2.0-flash-exp"])
    .default("gemini-2.0-flash-exp"),
  messages: z.array(ChatMessageSchema).min(1),
  maxTokens: z.number().int().min(1).max(32000).optional(),
  temperature: z.number().min(0).max(2).optional(),
}).describe("Parameters for Gemini chat");

const GeminiGenerateParamsSchema = z.object({
  model: z.string().default("gemini-pro"),
  prompt: z.string().min(1),
  maxTokens: z.number().int().optional(),
  temperature: z.number().min(0).max(2).optional(),
}).describe("Parameters for Gemini content generation");

// =============================================================================
// SLACK ACTION SCHEMAS
// =============================================================================

const SlackSendMessageParamsSchema = z.object({
  channel: z.string()
    .min(1)
    .describe("Channel ID or name (e.g., '#general' or 'C1234567890')"),
  text: z.string()
    .min(1)
    .describe("Message text to send"),
  blocks: z.array(z.record(z.unknown()))
    .optional()
    .describe("Optional Block Kit blocks for rich formatting"),
  threadTs: z.string()
    .optional()
    .describe("Thread timestamp to reply in a thread"),
}).describe("Parameters for sending a Slack message");

const SlackListChannelsParamsSchema = z.object({
  types: z.enum(["public_channel", "private_channel", "mpim", "im"])
    .optional()
    .default("public_channel"),
  limit: z.number().int().min(1).max(1000).optional(),
}).describe("Parameters for listing Slack channels");

const SlackGetUserParamsSchema = z.object({
  userId: z.string().min(1).describe("Slack user ID"),
}).describe("Parameters for getting Slack user info");

const SlackUpdateMessageParamsSchema = z.object({
  channel: z.string().min(1),
  ts: z.string().min(1).describe("Timestamp of message to update"),
  text: z.string().min(1),
}).describe("Parameters for updating a Slack message");

// =============================================================================
// GMAIL ACTION SCHEMAS
// =============================================================================

const GmailSendParamsSchema = z.object({
  to: z.string()
    .email("Invalid email address")
    .or(z.array(z.string().email()))
    .describe("Recipient email address(es)"),
  subject: z.string()
    .min(1)
    .max(998)
    .describe("Email subject line"),
  body: z.string()
    .min(1)
    .describe("Email body content (plain text or HTML)"),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  isHtml: z.boolean().optional().default(false),
}).describe("Parameters for sending an email via Gmail");

const GmailListParamsSchema = z.object({
  maxResults: z.number().int().min(1).max(500).optional().default(10),
  labelIds: z.array(z.string()).optional(),
  q: z.string().optional().describe("Gmail search query"),
}).describe("Parameters for listing Gmail messages");

const GmailSearchParamsSchema = z.object({
  query: z.string()
    .min(1)
    .describe("Gmail search query (e.g., 'from:example@gmail.com subject:invoice')"),
  maxResults: z.number().int().min(1).max(500).optional().default(10),
}).describe("Parameters for searching Gmail");

const GmailGetParamsSchema = z.object({
  messageId: z.string().min(1).describe("Gmail message ID"),
  format: z.enum(["minimal", "full", "raw", "metadata"]).optional().default("full"),
}).describe("Parameters for getting a specific Gmail message");

// =============================================================================
// NOTION ACTION SCHEMAS
// =============================================================================

const NotionCreatePageParamsSchema = z.object({
  parentId: z.string()
    .min(1)
    .describe("Parent page or database ID"),
  parentType: z.enum(["page", "database"]).default("page"),
  title: z.string()
    .min(1)
    .describe("Page title"),
  content: z.string()
    .optional()
    .describe("Page content (markdown-like)"),
  properties: z.record(z.unknown())
    .optional()
    .describe("Database properties if parent is a database"),
}).describe("Parameters for creating a Notion page");

const NotionUpdatePageParamsSchema = z.object({
  pageId: z.string().min(1).describe("Page ID to update"),
  properties: z.record(z.unknown()).describe("Properties to update"),
}).describe("Parameters for updating a Notion page");

const NotionQueryDatabaseParamsSchema = z.object({
  databaseId: z.string().min(1).describe("Database ID to query"),
  filter: z.record(z.unknown()).optional().describe("Filter object"),
  sorts: z.array(z.object({
    property: z.string(),
    direction: z.enum(["ascending", "descending"]),
  })).optional(),
  pageSize: z.number().int().min(1).max(100).optional().default(10),
}).describe("Parameters for querying a Notion database");

const NotionGetPageParamsSchema = z.object({
  pageId: z.string().min(1).describe("Page ID to retrieve"),
}).describe("Parameters for getting a Notion page");

// =============================================================================
// GOOGLE SHEETS ACTION SCHEMAS
// =============================================================================

const SheetsReadRangeParamsSchema = z.object({
  spreadsheetId: z.string().min(1).describe("Spreadsheet ID from URL"),
  range: z.string()
    .min(1)
    .describe("A1 notation range (e.g., 'Sheet1!A1:D10')"),
  valueRenderOption: z.enum(["FORMATTED_VALUE", "UNFORMATTED_VALUE", "FORMULA"]).optional(),
}).describe("Parameters for reading from Google Sheets");

const SheetsWriteRangeParamsSchema = z.object({
  spreadsheetId: z.string().min(1),
  range: z.string().min(1).describe("A1 notation range to write to"),
  values: z.array(z.array(z.unknown())).describe("2D array of values to write"),
  valueInputOption: z.enum(["RAW", "USER_ENTERED"]).optional().default("USER_ENTERED"),
}).describe("Parameters for writing to Google Sheets");

const SheetsAppendRowsParamsSchema = z.object({
  spreadsheetId: z.string().min(1),
  range: z.string().min(1).describe("Range to append after (e.g., 'Sheet1!A:D')"),
  values: z.array(z.array(z.unknown())).describe("Rows to append"),
  valueInputOption: z.enum(["RAW", "USER_ENTERED"]).optional().default("USER_ENTERED"),
}).describe("Parameters for appending rows to Google Sheets");

const SheetsCreateSheetParamsSchema = z.object({
  spreadsheetId: z.string().min(1),
  title: z.string().min(1).describe("Name for the new sheet tab"),
}).describe("Parameters for creating a new sheet tab");

// =============================================================================
// HTTP ACTION SCHEMAS
// =============================================================================

const HttpRequestParamsSchema = z.object({
  url: z.string()
    .url("Invalid URL")
    .describe("Full URL to request"),
  headers: z.record(z.string())
    .optional()
    .describe("Request headers"),
  body: z.unknown()
    .optional()
    .describe("Request body (for POST/PUT/PATCH)"),
  timeout: z.number().int().min(1000).max(300000).optional().default(30000),
}).describe("Parameters for HTTP requests");

const HttpGetParamsSchema = HttpRequestParamsSchema.omit({ body: true });
const HttpPostParamsSchema = HttpRequestParamsSchema;
const HttpPutParamsSchema = HttpRequestParamsSchema;
const HttpDeleteParamsSchema = HttpRequestParamsSchema.omit({ body: true });
const HttpPatchParamsSchema = HttpRequestParamsSchema;

// =============================================================================
// INTEGRATION REGISTRY TYPE
// =============================================================================

export interface IntegrationRegistryEntry {
  /**
   * Action key - must match IntegrationAction enum
   */
  action: IntegrationAction;
  
  /**
   * Integration type this action belongs to
   */
  integrationType: string;
  
  /**
   * Human-readable action name
   */
  name: string;
  
  /**
   * Action description
   */
  description: string;
  
  /**
   * Zod schema for validating parameters
   */
  paramsSchema: z.ZodType;
  
  /**
   * Default timeout for this action
   */
  defaultTimeout: string;
  
  /**
   * Default criticality level
   */
  defaultCriticality: "critical" | "high" | "normal" | "low";
  
  /**
   * Example parameters for LLM reference
   */
  exampleParams: Record<string, unknown>;
}

// =============================================================================
// THE REGISTRY - SOURCE OF TRUTH
// =============================================================================

export const INTEGRATION_REGISTRY: Record<IntegrationAction, IntegrationRegistryEntry> = {
  // =========================================================================
  // OPENAI
  // =========================================================================
  OPENAI_CHAT: {
    action: "OPENAI_CHAT",
    integrationType: "openai",
    name: "OpenAI Chat Completion",
    description: "Generate chat responses using GPT models",
    paramsSchema: OpenAIChatParamsSchema,
    defaultTimeout: "2m",
    defaultCriticality: "high",
    exampleParams: {
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello, how are you?" }],
      temperature: 0.7,
    },
  },
  
  OPENAI_COMPLETE: {
    action: "OPENAI_COMPLETE",
    integrationType: "openai",
    name: "OpenAI Text Completion",
    description: "Generate text completions using legacy completion API",
    paramsSchema: OpenAICompleteParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "normal",
    exampleParams: {
      model: "gpt-3.5-turbo-instruct",
      prompt: "Complete this sentence:",
      maxTokens: 100,
    },
  },
  
  OPENAI_EMBED: {
    action: "OPENAI_EMBED",
    integrationType: "openai",
    name: "OpenAI Embeddings",
    description: "Generate vector embeddings for text",
    paramsSchema: OpenAIEmbedParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      model: "text-embedding-3-small",
      input: "Text to embed",
    },
  },
  
  OPENAI_IMAGE_GENERATE: {
    action: "OPENAI_IMAGE_GENERATE",
    integrationType: "openai",
    name: "DALL-E Image Generation",
    description: "Generate images using DALL-E",
    paramsSchema: OpenAIImageGenerateParamsSchema,
    defaultTimeout: "3m",
    defaultCriticality: "normal",
    exampleParams: {
      model: "dall-e-3",
      prompt: "A serene mountain landscape at sunset",
      size: "1024x1024",
    },
  },
  
  // =========================================================================
  // ANTHROPIC
  // =========================================================================
  ANTHROPIC_CHAT: {
    action: "ANTHROPIC_CHAT",
    integrationType: "anthropic",
    name: "Anthropic Claude Chat",
    description: "Generate chat responses using Claude models",
    paramsSchema: AnthropicChatParamsSchema,
    defaultTimeout: "2m",
    defaultCriticality: "high",
    exampleParams: {
      model: "claude-3-5-sonnet-20241022",
      messages: [{ role: "user", content: "Explain quantum computing" }],
      maxTokens: 1024,
    },
  },
  
  ANTHROPIC_COMPLETE: {
    action: "ANTHROPIC_COMPLETE",
    integrationType: "anthropic",
    name: "Anthropic Completion",
    description: "Generate text completions using Claude",
    paramsSchema: AnthropicCompleteParamsSchema,
    defaultTimeout: "2m",
    defaultCriticality: "normal",
    exampleParams: {
      model: "claude-3-haiku-20240307",
      prompt: "Complete this:",
      maxTokens: 500,
    },
  },
  
  // =========================================================================
  // GEMINI
  // =========================================================================
  GEMINI_CHAT: {
    action: "GEMINI_CHAT",
    integrationType: "gemini",
    name: "Gemini Chat",
    description: "Generate chat responses using Gemini models",
    paramsSchema: GeminiChatParamsSchema,
    defaultTimeout: "2m",
    defaultCriticality: "high",
    exampleParams: {
      model: "gemini-2.0-flash-exp",
      messages: [{ role: "user", content: "Hello!" }],
    },
  },
  
  GEMINI_GENERATE: {
    action: "GEMINI_GENERATE",
    integrationType: "gemini",
    name: "Gemini Generate",
    description: "Generate content using Gemini",
    paramsSchema: GeminiGenerateParamsSchema,
    defaultTimeout: "2m",
    defaultCriticality: "normal",
    exampleParams: {
      model: "gemini-pro",
      prompt: "Write a poem about nature",
    },
  },
  
  // =========================================================================
  // SLACK
  // =========================================================================
  SLACK_SEND_MESSAGE: {
    action: "SLACK_SEND_MESSAGE",
    integrationType: "slack",
    name: "Send Slack Message",
    description: "Send a message to a Slack channel",
    paramsSchema: SlackSendMessageParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "high",
    exampleParams: {
      channel: "#general",
      text: "Hello from the workflow!",
    },
  },
  
  SLACK_LIST_CHANNELS: {
    action: "SLACK_LIST_CHANNELS",
    integrationType: "slack",
    name: "List Slack Channels",
    description: "Get a list of Slack channels",
    paramsSchema: SlackListChannelsParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "low",
    exampleParams: {
      types: "public_channel",
      limit: 100,
    },
  },
  
  SLACK_GET_USER: {
    action: "SLACK_GET_USER",
    integrationType: "slack",
    name: "Get Slack User",
    description: "Get information about a Slack user",
    paramsSchema: SlackGetUserParamsSchema,
    defaultTimeout: "15s",
    defaultCriticality: "low",
    exampleParams: {
      userId: "U1234567890",
    },
  },
  
  SLACK_UPDATE_MESSAGE: {
    action: "SLACK_UPDATE_MESSAGE",
    integrationType: "slack",
    name: "Update Slack Message",
    description: "Update an existing Slack message",
    paramsSchema: SlackUpdateMessageParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      channel: "#general",
      ts: "1234567890.123456",
      text: "Updated message content",
    },
  },
  
  // =========================================================================
  // GMAIL
  // =========================================================================
  GMAIL_SEND: {
    action: "GMAIL_SEND",
    integrationType: "gmail",
    name: "Send Email",
    description: "Send an email via Gmail",
    paramsSchema: GmailSendParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "critical",
    exampleParams: {
      to: "recipient@example.com",
      subject: "Hello from the workflow",
      body: "This is the email body.",
    },
  },
  
  GMAIL_LIST: {
    action: "GMAIL_LIST",
    integrationType: "gmail",
    name: "List Emails",
    description: "List emails from Gmail inbox",
    paramsSchema: GmailListParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "low",
    exampleParams: {
      maxResults: 10,
      labelIds: ["INBOX"],
    },
  },
  
  GMAIL_SEARCH: {
    action: "GMAIL_SEARCH",
    integrationType: "gmail",
    name: "Search Emails",
    description: "Search Gmail using query syntax",
    paramsSchema: GmailSearchParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      query: "from:important@company.com is:unread",
      maxResults: 20,
    },
  },
  
  GMAIL_GET: {
    action: "GMAIL_GET",
    integrationType: "gmail",
    name: "Get Email",
    description: "Get a specific email by ID",
    paramsSchema: GmailGetParamsSchema,
    defaultTimeout: "15s",
    defaultCriticality: "normal",
    exampleParams: {
      messageId: "msg-12345",
      format: "full",
    },
  },
  
  // =========================================================================
  // NOTION
  // =========================================================================
  NOTION_CREATE_PAGE: {
    action: "NOTION_CREATE_PAGE",
    integrationType: "notion",
    name: "Create Notion Page",
    description: "Create a new page in Notion",
    paramsSchema: NotionCreatePageParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "high",
    exampleParams: {
      parentId: "page-id-here",
      parentType: "page",
      title: "New Page Title",
      content: "Page content here",
    },
  },
  
  NOTION_UPDATE_PAGE: {
    action: "NOTION_UPDATE_PAGE",
    integrationType: "notion",
    name: "Update Notion Page",
    description: "Update properties of a Notion page",
    paramsSchema: NotionUpdatePageParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      pageId: "page-id-here",
      properties: { Status: { select: { name: "Done" } } },
    },
  },
  
  NOTION_QUERY_DATABASE: {
    action: "NOTION_QUERY_DATABASE",
    integrationType: "notion",
    name: "Query Notion Database",
    description: "Query items from a Notion database",
    paramsSchema: NotionQueryDatabaseParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      databaseId: "db-id-here",
      pageSize: 10,
    },
  },
  
  NOTION_GET_PAGE: {
    action: "NOTION_GET_PAGE",
    integrationType: "notion",
    name: "Get Notion Page",
    description: "Retrieve a Notion page by ID",
    paramsSchema: NotionGetPageParamsSchema,
    defaultTimeout: "15s",
    defaultCriticality: "low",
    exampleParams: {
      pageId: "page-id-here",
    },
  },
  
  // =========================================================================
  // GOOGLE SHEETS
  // =========================================================================
  SHEETS_READ_RANGE: {
    action: "SHEETS_READ_RANGE",
    integrationType: "google_sheets",
    name: "Read Sheet Range",
    description: "Read data from a Google Sheets range",
    paramsSchema: SheetsReadRangeParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      spreadsheetId: "spreadsheet-id",
      range: "Sheet1!A1:D10",
    },
  },
  
  SHEETS_WRITE_RANGE: {
    action: "SHEETS_WRITE_RANGE",
    integrationType: "google_sheets",
    name: "Write Sheet Range",
    description: "Write data to a Google Sheets range",
    paramsSchema: SheetsWriteRangeParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "high",
    exampleParams: {
      spreadsheetId: "spreadsheet-id",
      range: "Sheet1!A1:B2",
      values: [["A1", "B1"], ["A2", "B2"]],
    },
  },
  
  SHEETS_APPEND_ROWS: {
    action: "SHEETS_APPEND_ROWS",
    integrationType: "google_sheets",
    name: "Append Rows",
    description: "Append rows to a Google Sheet",
    paramsSchema: SheetsAppendRowsParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "high",
    exampleParams: {
      spreadsheetId: "spreadsheet-id",
      range: "Sheet1!A:D",
      values: [["New", "Row", "Data", "Here"]],
    },
  },
  
  SHEETS_CREATE_SHEET: {
    action: "SHEETS_CREATE_SHEET",
    integrationType: "google_sheets",
    name: "Create Sheet Tab",
    description: "Create a new sheet tab in a spreadsheet",
    paramsSchema: SheetsCreateSheetParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "normal",
    exampleParams: {
      spreadsheetId: "spreadsheet-id",
      title: "New Sheet Tab",
    },
  },
  
  // =========================================================================
  // CUSTOM HTTP
  // =========================================================================
  HTTP_GET: {
    action: "HTTP_GET",
    integrationType: "custom_http",
    name: "HTTP GET Request",
    description: "Make an HTTP GET request",
    paramsSchema: HttpGetParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "normal",
    exampleParams: {
      url: "https://api.example.com/data",
      headers: { "Accept": "application/json" },
    },
  },
  
  HTTP_POST: {
    action: "HTTP_POST",
    integrationType: "custom_http",
    name: "HTTP POST Request",
    description: "Make an HTTP POST request",
    paramsSchema: HttpPostParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "normal",
    exampleParams: {
      url: "https://api.example.com/data",
      headers: { "Content-Type": "application/json" },
      body: { key: "value" },
    },
  },
  
  HTTP_PUT: {
    action: "HTTP_PUT",
    integrationType: "custom_http",
    name: "HTTP PUT Request",
    description: "Make an HTTP PUT request",
    paramsSchema: HttpPutParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "normal",
    exampleParams: {
      url: "https://api.example.com/data/123",
      body: { updated: "data" },
    },
  },
  
  HTTP_DELETE: {
    action: "HTTP_DELETE",
    integrationType: "custom_http",
    name: "HTTP DELETE Request",
    description: "Make an HTTP DELETE request",
    paramsSchema: HttpDeleteParamsSchema,
    defaultTimeout: "30s",
    defaultCriticality: "high",
    exampleParams: {
      url: "https://api.example.com/data/123",
    },
  },
  
  HTTP_PATCH: {
    action: "HTTP_PATCH",
    integrationType: "custom_http",
    name: "HTTP PATCH Request",
    description: "Make an HTTP PATCH request",
    paramsSchema: HttpPatchParamsSchema,
    defaultTimeout: "1m",
    defaultCriticality: "normal",
    exampleParams: {
      url: "https://api.example.com/data/123",
      body: { partial: "update" },
    },
  },
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get a registry entry by action key
 */
export function getRegistryEntry(action: string): IntegrationRegistryEntry | null {
  return INTEGRATION_REGISTRY[action as IntegrationAction] ?? null;
}

/**
 * Check if an action exists in the registry
 */
export function isValidAction(action: string): action is IntegrationAction {
  return action in INTEGRATION_REGISTRY;
}

/**
 * Get all actions for a specific integration type
 */
export function getActionsForIntegration(integrationType: string): IntegrationRegistryEntry[] {
  return Object.values(INTEGRATION_REGISTRY).filter(
    entry => entry.integrationType === integrationType
  );
}

/**
 * Get list of all supported actions (for LLM prompt)
 */
export function getSupportedActionsList(): string {
  return Object.values(INTEGRATION_REGISTRY)
    .map(entry => `- ${entry.action}: ${entry.description}`)
    .join("\n");
}

/**
 * Generate action documentation for LLM
 */
export function generateActionDocumentation(): string {
  const grouped: Record<string, IntegrationRegistryEntry[]> = {};
  
  for (const entry of Object.values(INTEGRATION_REGISTRY)) {
    if (!grouped[entry.integrationType]) {
      grouped[entry.integrationType] = [];
    }
    grouped[entry.integrationType].push(entry);
  }
  
  let doc = "# Supported Integration Actions\n\n";
  
  for (const [integration, entries] of Object.entries(grouped)) {
    doc += `## ${integration.toUpperCase()}\n\n`;
    
    for (const entry of entries) {
      doc += `### ${entry.action}\n`;
      doc += `${entry.description}\n`;
      doc += `- Default Timeout: ${entry.defaultTimeout}\n`;
      doc += `- Criticality: ${entry.defaultCriticality}\n`;
      doc += `- Example:\n\`\`\`json\n${JSON.stringify(entry.exampleParams, null, 2)}\n\`\`\`\n\n`;
    }
  }
  
  return doc;
}
