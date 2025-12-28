/**
 * Slack Integration Contract
 * 
 * Generic contract for integrations like Slack, Gmail, Notion, etc.
 */

import { z } from "zod";
import type { IntegrationContract } from "./types";

export const slackInputSchema = z.object({
  action: z.string(),
  params: z.record(z.unknown()),
});

export const slackOutputSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.string().optional(),
});

export const slackContract: IntegrationContract = {
  integrationType: "slack",
  inputSchema: slackInputSchema,
  outputSchema: slackOutputSchema,
  retryPolicy: {
    maxAttempts: 3,
    initialDelayMs: 1000,
    maxDelayMs: 5000,
    backoffMultiplier: 2,
    retryableErrors: ["rate_limit", "server_error", "timeout"],
  },
  rateLimit: {
    requestsPerWindow: 100,
    windowMs: 60000, // 1 minute
    queueWhenLimited: false,
  },
  transformError: (error: unknown) => {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      
      if (message.includes("rate limit")) {
        return {
          code: "rate_limit",
          message: "Rate limit exceeded",
          retryable: true,
        };
      }
      
      if (message.includes("timeout")) {
        return {
          code: "timeout",
          message: "Request timeout",
          retryable: true,
        };
      }
    }
    
    return {
      code: "unknown_error",
      message: error instanceof Error ? error.message : "Unknown error",
      retryable: false,
    };
  },
};

