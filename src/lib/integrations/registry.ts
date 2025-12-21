/**
 * Integration Registry
 * 
 * Defines all supported integrations with their required fields,
 * documentation links, and metadata for the credential manager UI.
 */

import type { IntegrationType, IntegrationDefinition } from "@/lib/types/agent-schema";

/**
 * Complete registry of all supported integrations
 */
export const INTEGRATION_REGISTRY: Record<IntegrationType, IntegrationDefinition> = {
  openai: {
    type: "openai",
    name: "OpenAI",
    description: "GPT-4, GPT-3.5, DALL-E, and other OpenAI models",
    icon: "brain",
    requiredFields: [
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        placeholder: "sk-...",
      },
    ],
    optionalFields: [
      {
        key: "organization",
        label: "Organization ID",
        type: "text",
        placeholder: "org-...",
      },
      {
        key: "baseUrl",
        label: "Base URL (for proxies)",
        type: "url",
        placeholder: "https://api.openai.com/v1",
      },
    ],
    docsUrl: "https://platform.openai.com/api-keys",
  },

  anthropic: {
    type: "anthropic",
    name: "Anthropic",
    description: "Claude models for AI assistance",
    icon: "sparkles",
    requiredFields: [
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        placeholder: "sk-ant-...",
      },
    ],
    optionalFields: [
      {
        key: "baseUrl",
        label: "Base URL",
        type: "url",
        placeholder: "https://api.anthropic.com",
      },
    ],
    docsUrl: "https://console.anthropic.com/settings/keys",
  },

  gemini: {
    type: "gemini",
    name: "Google Gemini 2.5",
    description: "Gemini 2.5 Pro and Flash models with vision support",
    icon: "sparkles",
    requiredFields: [
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        placeholder: "AI...",
      },
    ],
    optionalFields: [
      {
        key: "model",
        label: "Model",
        type: "select",
        options: [
          { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
          { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
        ],
      },
      {
        key: "image_url",
        label: "Image URL",
        type: "text",
        placeholder: "https://...",
      },
    ],
    docsUrl: "https://aistudio.google.com/app/apikey",
  },

  slack: {
    type: "slack",
    name: "Slack",
    description: "Send messages, manage channels, and interact with Slack workspaces",
    icon: "message-square",
    requiredFields: [
      {
        key: "accessToken",
        label: "Bot User OAuth Token",
        type: "password",
        placeholder: "xoxb-...",
      },
    ],
    optionalFields: [
      {
        key: "defaultChannel",
        label: "Default Channel",
        type: "text",
        placeholder: "#general",
      },
      {
        key: "signingSecret",
        label: "Signing Secret",
        type: "password",
        placeholder: "For webhook verification",
      },
    ],
    docsUrl: "https://api.slack.com/tutorials/tracks/getting-a-token",
  },

  gmail: {
    type: "gmail",
    name: "Gmail",
    description: "Send and read emails via Gmail API",
    icon: "mail",
    requiredFields: [
      {
        key: "accessToken",
        label: "OAuth Access Token",
        type: "password",
        placeholder: "ya29...",
      },
    ],
    optionalFields: [
      {
        key: "refreshToken",
        label: "Refresh Token",
        type: "password",
        placeholder: "For automatic token refresh",
      },
      {
        key: "clientId",
        label: "Client ID",
        type: "text",
        placeholder: "xxx.apps.googleusercontent.com",
      },
      {
        key: "clientSecret",
        label: "Client Secret",
        type: "password",
      },
    ],
    docsUrl: "https://developers.google.com/gmail/api/guides",
  },

  notion: {
    type: "notion",
    name: "Notion",
    description: "Create and manage pages, databases, and content in Notion",
    icon: "file-text",
    requiredFields: [
      {
        key: "apiKey",
        label: "Integration Token",
        type: "password",
        placeholder: "secret_...",
      },
    ],
    optionalFields: [
      {
        key: "defaultDatabaseId",
        label: "Default Database ID",
        type: "text",
        placeholder: "32-character database ID",
      },
    ],
    docsUrl: "https://developers.notion.com/docs/getting-started",
  },

  google_sheets: {
    type: "google_sheets",
    name: "Google Sheets",
    description: "Read and write data to Google Sheets spreadsheets",
    icon: "table",
    requiredFields: [
      {
        key: "accessToken",
        label: "OAuth Access Token",
        type: "password",
        placeholder: "ya29...",
      },
    ],
    optionalFields: [
      {
        key: "refreshToken",
        label: "Refresh Token",
        type: "password",
      },
      {
        key: "defaultSpreadsheetId",
        label: "Default Spreadsheet ID",
        type: "text",
        placeholder: "From the spreadsheet URL",
      },
    ],
    docsUrl: "https://developers.google.com/sheets/api/guides/concepts",
  },

  custom_http: {
    type: "custom_http",
    name: "Custom HTTP / Webhook",
    description: "Connect to any REST API or webhook endpoint",
    icon: "globe",
    requiredFields: [
      {
        key: "baseUrl",
        label: "Base URL",
        type: "url",
        placeholder: "https://api.example.com",
      },
    ],
    optionalFields: [
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
      },
      {
        key: "headerName",
        label: "Auth Header Name",
        type: "text",
        placeholder: "Authorization",
      },
      {
        key: "headerPrefix",
        label: "Header Value Prefix",
        type: "select",
        options: [
          { value: "Bearer", label: "Bearer" },
          { value: "Basic", label: "Basic" },
          { value: "Token", label: "Token" },
          { value: "", label: "None" },
        ],
      },
    ],
    docsUrl: undefined,
  },
};

/**
 * Get integration definition by type
 */
export function getIntegrationDefinition(
  type: IntegrationType
): IntegrationDefinition | null {
  return INTEGRATION_REGISTRY[type] || null;
}

/**
 * Get all integration definitions as an array
 */
export function getAllIntegrations(): IntegrationDefinition[] {
  return Object.values(INTEGRATION_REGISTRY);
}

/**
 * Get integration types grouped by category
 */
export function getIntegrationsByCategory(): Record<string, IntegrationDefinition[]> {
  return {
    "AI Services": [
      INTEGRATION_REGISTRY.openai,
      INTEGRATION_REGISTRY.anthropic,
      INTEGRATION_REGISTRY.gemini,
    ],
    "Productivity": [
      INTEGRATION_REGISTRY.slack,
      INTEGRATION_REGISTRY.gmail,
      INTEGRATION_REGISTRY.notion,
      INTEGRATION_REGISTRY.google_sheets,
    ],
    "Custom": [
      INTEGRATION_REGISTRY.custom_http,
    ],
  };
}

/**
 * Try to match an integration name to a known type
 */
export function matchIntegrationType(name: string): IntegrationType | null {
  const normalized = name.toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_");

  // Direct match
  if (normalized in INTEGRATION_REGISTRY) {
    return normalized as IntegrationType;
  }

  // Alias matching
  const aliases: Record<string, IntegrationType> = {
    gpt: "openai",
    gpt4: "openai",
    gpt_4: "openai",
    chatgpt: "openai",
    open_ai: "openai",
    claude: "anthropic",
    google_ai: "gemini",
    bard: "gemini",
    google_mail: "gmail",
    email: "gmail",
    sheets: "google_sheets",
    spreadsheet: "google_sheets",
    http: "custom_http",
    webhook: "custom_http",
    rest: "custom_http",
    api: "custom_http",
  };

  return aliases[normalized] || null;
}

/**
 * Get required fields for an integration
 */
export function getRequiredFields(type: IntegrationType): string[] {
  const definition = INTEGRATION_REGISTRY[type];
  return definition?.requiredFields.map((f) => f.key) || [];
}

/**
 * Validate credential data for an integration type
 */
export function validateCredentialData(
  type: IntegrationType,
  data: Record<string, any>
): { valid: boolean; missing: string[] } {
  const definition = INTEGRATION_REGISTRY[type];
  if (!definition) {
    return { valid: false, missing: ["Unknown integration type"] };
  }

  const missing: string[] = [];
  for (const field of definition.requiredFields) {
    if (!data[field.key] || data[field.key].trim() === "") {
      missing.push(field.label);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  };
}
