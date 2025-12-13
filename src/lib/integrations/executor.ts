/**
 * Integration Executor
 * 
 * Routes execution requests to the appropriate integration handler
 * based on the integration type.
 */

import type {
  IntegrationType,
  CredentialData,
  IntegrationResult,
} from "@/lib/types/agent-schema";

import {
  executeOpenAI,
  testOpenAIConnection,
  executeSlack,
  testSlackConnection,
  executeGmail,
  testGmailConnection,
  executeNotion,
  testNotionConnection,
  executeSheets,
  testSheetsConnection,
  executeCustomHttp,
  testCustomHttpConnection,
} from "./handlers";

/**
 * Generic action configuration for any integration
 */
export interface IntegrationAction {
  action: string;
  params: Record<string, any>;
}

/**
 * Integration Executor class
 * 
 * Provides a unified interface for executing actions across all integrations.
 */
export class IntegrationExecutor {
  /**
   * Execute an action with the given integration
   */
  async execute(
    type: IntegrationType,
    credentials: CredentialData,
    action: string,
    params: Record<string, any>
  ): Promise<IntegrationResult> {
    const actionConfig = { action, params };

    switch (type) {
      case "openai":
        return executeOpenAI(credentials, actionConfig as any);

      case "anthropic":
        // Anthropic uses similar API structure to OpenAI
        return this.executeAnthropic(credentials, actionConfig);

      case "gemini":
        return this.executeGemini(credentials, actionConfig);

      case "slack":
        return executeSlack(credentials, actionConfig as any);

      case "gmail":
        return executeGmail(credentials, actionConfig as any);

      case "notion":
        return executeNotion(credentials, actionConfig as any);

      case "google_sheets":
        return executeSheets(credentials, actionConfig as any);

      case "custom_http":
        return executeCustomHttp(credentials, actionConfig as any);

      default:
        return {
          success: false,
          error: `Unknown integration type: ${type}`,
        };
    }
  }

  /**
   * Test connection for an integration
   */
  async testConnection(
    type: IntegrationType,
    credentials: CredentialData
  ): Promise<IntegrationResult> {
    switch (type) {
      case "openai":
        return testOpenAIConnection(credentials);

      case "anthropic":
        return this.testAnthropicConnection(credentials);

      case "gemini":
        return this.testGeminiConnection(credentials);

      case "slack":
        return testSlackConnection(credentials);

      case "gmail":
        return testGmailConnection(credentials);

      case "notion":
        return testNotionConnection(credentials);

      case "google_sheets":
        return testSheetsConnection(credentials);

      case "custom_http":
        return testCustomHttpConnection(credentials);

      default:
        return {
          success: false,
          error: `Unknown integration type: ${type}`,
        };
    }
  }

  /**
   * Execute Anthropic API call
   */
  private async executeAnthropic(
    credentials: CredentialData,
    actionConfig: IntegrationAction
  ): Promise<IntegrationResult> {
    const startTime = Date.now();
    const { action, params } = actionConfig;

    if (!credentials.apiKey) {
      return {
        success: false,
        error: "Anthropic API key is required",
      };
    }

    const baseUrl = credentials.baseUrl || "https://api.anthropic.com";

    try {
      if (action !== "chat" && action !== "message") {
        return {
          success: false,
          error: `Unknown Anthropic action: ${action}`,
        };
      }

      const response = await fetch(`${baseUrl}/v1/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": credentials.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: params.model || "claude-3-sonnet-20240229",
          max_tokens: params.maxTokens || 1024,
          messages: params.messages || [
            { role: "user", content: params.prompt || "" },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        return {
          success: false,
          error: error.error?.message || `Anthropic API error: ${response.status}`,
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
        error: error instanceof Error ? error.message : "Anthropic request failed",
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }
  }

  /**
   * Test Anthropic connection
   */
  private async testAnthropicConnection(
    credentials: CredentialData
  ): Promise<IntegrationResult> {
    return this.executeAnthropic(credentials, {
      action: "message",
      params: {
        model: "claude-3-haiku-20240307",
        messages: [{ role: "user", content: "Say 'connected' in one word." }],
        maxTokens: 10,
      },
    });
  }

  /**
   * Execute Gemini API call
   */
  private async executeGemini(
    credentials: CredentialData,
    actionConfig: IntegrationAction
  ): Promise<IntegrationResult> {
    const startTime = Date.now();
    const { action, params } = actionConfig;

    if (!credentials.apiKey) {
      return {
        success: false,
        error: "Gemini API key is required",
      };
    }

    try {
      if (action !== "chat" && action !== "generate") {
        return {
          success: false,
          error: `Unknown Gemini action: ${action}`,
        };
      }

      const model = params.model || "gemini-pro";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${credentials.apiKey}`;

      // Convert messages to Gemini format
      const contents = params.messages
        ? params.messages.map((m: any) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          }))
        : [{ role: "user", parts: [{ text: params.prompt || "" }] }];

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents,
          generationConfig: {
            maxOutputTokens: params.maxTokens || 1024,
            temperature: params.temperature ?? 0.7,
          },
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        return {
          success: false,
          error: error.error?.message || `Gemini API error: ${response.status}`,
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
        error: error instanceof Error ? error.message : "Gemini request failed",
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }
  }

  /**
   * Test Gemini connection
   */
  private async testGeminiConnection(
    credentials: CredentialData
  ): Promise<IntegrationResult> {
    return this.executeGemini(credentials, {
      action: "generate",
      params: {
        model: "gemini-pro",
        prompt: "Say 'connected' in one word.",
        maxTokens: 10,
      },
    });
  }
}

/**
 * Singleton instance of the executor
 */
export const integrationExecutor = new IntegrationExecutor();

/**
 * Execute an integration action (convenience function)
 */
export async function executeIntegration(
  type: IntegrationType,
  credentials: CredentialData,
  action: string,
  params: Record<string, any>
): Promise<IntegrationResult> {
  return integrationExecutor.execute(type, credentials, action, params);
}

/**
 * Test an integration connection (convenience function)
 */
export async function testIntegrationConnection(
  type: IntegrationType,
  credentials: CredentialData
): Promise<IntegrationResult> {
  return integrationExecutor.testConnection(type, credentials);
}
