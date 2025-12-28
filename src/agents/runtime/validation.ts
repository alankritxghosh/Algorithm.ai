/**
 * Agent Runtime Validation Schemas
 * 
 * Zod schemas for validating agent inputs and outputs.
 */

import { z } from "zod";

/**
 * Basic agent input schema
 * Can be extended per agent type
 */
export const AgentInputSchema = z.record(z.unknown());

/**
 * Basic agent output schema
 * Can be extended per agent type
 */
export const AgentOutputSchema = z.object({
  success: z.boolean(),
  output: z.unknown().optional(),
  error: z.string().optional(),
});

/**
 * Agent context schema
 */
export const AgentContextSchema = z.object({
  integrations: z.record(z.unknown()),
  logger: z.object({
    log: z.function(),
    error: z.function(),
    warn: z.function(),
  }),
  metadata: z.object({
    agentId: z.string(),
    executionId: z.string(),
    userId: z.string(),
    timestamp: z.string(),
  }),
});

/**
 * Create a custom input schema for a specific agent
 */
export function createInputSchema(fields: Record<string, z.ZodTypeAny>): z.ZodObject<typeof fields> {
  return z.object(fields);
}

/**
 * Create a custom output schema for a specific agent
 */
export function createOutputSchema(fields: Record<string, z.ZodTypeAny>): z.ZodObject<typeof fields> {
  return z.object(fields);
}

