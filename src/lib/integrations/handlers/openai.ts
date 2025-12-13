/**
 * OpenAI Integration Handler
 * 
 * Handles API calls to OpenAI's various endpoints.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

export interface OpenAIAction {
  action: "chat" | "complete" | "embed" | "image";
  params: {
    model?: string;
    messages?: { role: string; content: string }[];
    prompt?: string;
    input?: string | string[];
    maxTokens?: number;
    temperature?: number;
    size?: string;
  };
}

/**
 * Execute an OpenAI API call
 */
export async function executeOpenAI(
  credentials: CredentialData,
  actionConfig: OpenAIAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  if (!credentials.apiKey) {
    return {
      success: false,
      error: "OpenAI API key is required",
    };
  }

  const baseUrl = credentials.baseUrl || "https://api.openai.com/v1";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${credentials.apiKey}`,
  };

  if (credentials.organization) {
    headers["OpenAI-Organization"] = credentials.organization;
  }

  try {
    let endpoint: string;
    let body: Record<string, any>;

    switch (action) {
      case "chat":
        endpoint = `${baseUrl}/chat/completions`;
        body = {
          model: params.model || "gpt-4",
          messages: params.messages || [{ role: "user", content: params.prompt || "" }],
          max_tokens: params.maxTokens || 1000,
          temperature: params.temperature ?? 0.7,
        };
        break;

      case "complete":
        endpoint = `${baseUrl}/completions`;
        body = {
          model: params.model || "gpt-3.5-turbo-instruct",
          prompt: params.prompt || "",
          max_tokens: params.maxTokens || 1000,
          temperature: params.temperature ?? 0.7,
        };
        break;

      case "embed":
        endpoint = `${baseUrl}/embeddings`;
        body = {
          model: params.model || "text-embedding-ada-002",
          input: params.input || params.prompt || "",
        };
        break;

      case "image":
        endpoint = `${baseUrl}/images/generations`;
        body = {
          model: params.model || "dall-e-3",
          prompt: params.prompt || "",
          size: params.size || "1024x1024",
          n: 1,
        };
        break;

      default:
        return {
          success: false,
          error: `Unknown OpenAI action: ${action}`,
        };
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        success: false,
        error: error.error?.message || `OpenAI API error: ${response.status}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    const data = await response.json();

    return {
      success: true,
      data,
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "OpenAI request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test OpenAI connection with a minimal API call
 */
export async function testOpenAIConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  return executeOpenAI(credentials, {
    action: "chat",
    params: {
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: "Say 'connected' in one word." }],
      maxTokens: 10,
    },
  });
}
