/**
 * Integration Executor
 * 
 * Routes execution requests to the appropriate integration handler
 * based on the integration type.
 * 
 * Includes usage tracking for LLM integrations (OpenAI, Anthropic, Gemini).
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

import { createLogger } from "@/lib/utils/logger";

const log = createLogger("integration-executor");

/**
 * LLM integration types that require usage tracking
 */
const LLM_INTEGRATIONS: IntegrationType[] = ["openai", "anthropic", "gemini"];

/**
 * Dynamically import billing module (server-only)
 * This prevents the server-side billing code from being bundled into client components
 * 
 * We use a workaround to prevent webpack from statically analyzing the import path
 */
async function getBillingModule(): Promise<typeof import("@/lib/billing") | null> {
  // Only available on server
  if (typeof window !== 'undefined') {
    return null;
  }
  
  try {
    // Use indirect import to prevent webpack from bundling this in client builds
    // The variable prevents static analysis
    const modulePath = '@/lib/billing';
    // @ts-ignore - Dynamic import with variable path
    const billingModule = await (Function('return import("' + modulePath + '")')());
    return billingModule;
  } catch (error) {
    log.warn("Billing module not available", { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    return null;
  }
}

/**
 * Generic action configuration for any integration
 */
export interface IntegrationAction {
  action: string;
  params: Record<string, any>;
}

/**
 * Extended execution options with user context for billing
 */
export interface ExecutionOptions {
  /** User ID for usage tracking (required for LLM integrations) */
  userId?: string;
  /** Organization ID for usage tracking */
  organizationId?: string;
  /** Skip budget check (for testing) */
  skipBudgetCheck?: boolean;
  /** Additional metadata to store with usage */
  metadata?: Record<string, unknown>;
}

/**
 * Integration Executor class
 * 
 * Provides a unified interface for executing actions across all integrations.
 * Includes usage tracking for LLM integrations.
 */
export class IntegrationExecutor {
  /**
   * Execute an action with the given integration
   * 
   * For LLM integrations (OpenAI, Anthropic, Gemini), this method:
   * - Checks user budget before execution (if userId provided)
   * - Tracks token usage after execution (non-blocking)
   */
  async execute(
    type: IntegrationType,
    credentials: CredentialData,
    action: string,
    params: Record<string, any>,
    options: ExecutionOptions = {}
  ): Promise<IntegrationResult> {
    const { userId, organizationId, skipBudgetCheck, metadata } = options;
    const isLLMIntegration = LLM_INTEGRATIONS.includes(type);

    // Check budget for LLM integrations (if user context provided)
    // Only runs on server-side where billing module is available
    if (isLLMIntegration && userId && !skipBudgetCheck) {
      const billing = await getBillingModule();
      if (billing) {
        const budgetCheck = await billing.checkBudget(userId);
        if (!budgetCheck.allowed) {
          log.warn("Budget check failed", { 
            userId, 
            reason: budgetCheck.reason,
            remaining: budgetCheck.remaining 
          });
          return {
            success: false,
            error: budgetCheck.reason === 'subscription_inactive' 
              ? "Your subscription is inactive. Please update your payment method."
              : "Monthly usage limit exceeded. Please upgrade your plan.",
            metadata: {
              budgetExceeded: true,
              reason: budgetCheck.reason,
            },
          };
        }
      }
    }

    const actionConfig = { action, params };
    let result: IntegrationResult | undefined;

    try {
      switch (type) {
        case "openai":
          result = await executeOpenAI(credentials, actionConfig as any);
          break;

        case "anthropic":
          result = await this.executeAnthropic(credentials, actionConfig);
          break;

        case "gemini":
          result = await this.executeGemini(credentials, actionConfig);
          break;

        case "slack":
          result = await executeSlack(credentials, actionConfig as any);
          break;

        case "gmail":
          result = await executeGmail(credentials, actionConfig as any);
          break;

        case "notion":
          result = await executeNotion(credentials, actionConfig as any);
          break;

        case "google_sheets":
          result = await executeSheets(credentials, actionConfig as any);
          break;

        case "custom_http":
          result = await executeCustomHttp(credentials, actionConfig as any);
          break;

        default:
          result = {
            success: false,
            error: `Unknown integration type: ${type}`,
          };
      }

      return result;
    } finally {
      // Track usage for LLM integrations (non-blocking)
      // Guard against undefined result (if handler threw an exception)
      if (isLLMIntegration && userId && result && result.success && result.data) {
        const model = params.model || this.getDefaultModel(type);
        
        // Fire-and-forget: Don't await, don't block the response
        this.trackLLMUsage(
          userId,
          organizationId,
          model,
          type as 'openai' | 'anthropic' | 'gemini',
          result.data,
          metadata
        ).catch((err) => {
          // Silently catch any errors - tracking should never fail the request
          log.error("Failed to track usage (non-blocking)", { 
            error: err instanceof Error ? err.message : 'Unknown error' 
          });
        });
      }
    }
  }

  /**
   * Track LLM usage (internal method)
   * Only runs on server-side where billing module is available
   */
  private async trackLLMUsage(
    userId: string,
    organizationId: string | undefined,
    model: string,
    provider: 'openai' | 'anthropic' | 'gemini',
    rawResponse: unknown,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    const billing = await getBillingModule();
    if (billing) {
      await billing.trackUsage(userId, model, rawResponse, organizationId, metadata);
    }
  }

  /**
   * Get default model for a provider
   */
  private getDefaultModel(type: IntegrationType): string {
    switch (type) {
      case "openai":
        return "gpt-4";
      case "anthropic":
        return "claude-3-sonnet-20240229";
      case "gemini":
        return "gemini-pro";
      default:
        return "unknown";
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
 * 
 * @param type - The integration type
 * @param credentials - API credentials
 * @param action - The action to perform
 * @param params - Action parameters
 * @param options - Optional execution options (userId for billing, etc.)
 */
export async function executeIntegration(
  type: IntegrationType,
  credentials: CredentialData,
  action: string,
  params: Record<string, any>,
  options?: ExecutionOptions
): Promise<IntegrationResult> {
  return integrationExecutor.execute(type, credentials, action, params, options);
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
