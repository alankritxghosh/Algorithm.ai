/**
 * OpenAI Integration Contract
 */

import { z } from "zod";
import type { IntegrationContract } from "./types";

export const openaiInputSchema = z.object({
  action: z.string(),
  params: z.object({
    model: z.string().optional(),
    messages: z.array(z.any()).optional(),
    prompt: z.string().optional(),
    max_tokens: z.number().optional(),
    temperature: z.number().optional(),
  }),
});

export const openaiOutputSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.string().optional(),
});

export const openaiContract: IntegrationContract = {
  integrationType: "openai",
  inputSchema: openaiInputSchema,
  outputSchema: openaiOutputSchema,
  retryPolicy: {
    maxAttempts: 3,
    initialDelayMs: 1000,
    maxDelayMs: 10000,
    backoffMultiplier: 2,
    retryableErrors: ["rate_limit", "server_error", "timeout"],
  },
  rateLimit: {
    requestsPerWindow: 60,
    windowMs: 60000, // 1 minute
    queueWhenLimited: true,
  },
  transformError: (error: unknown) => {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      
      if (message.includes("rate limit")) {
        return {
          code: "rate_limit",
          message: "OpenAI rate limit exceeded",
          retryable: true,
        };
      }
      
      if (message.includes("timeout")) {
        return {
          code: "timeout",
          message: "OpenAI request timeout",
          retryable: true,
        };
      }
      
      if (message.includes("server error") || message.includes("500")) {
        return {
          code: "server_error",
          message: "OpenAI server error",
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

