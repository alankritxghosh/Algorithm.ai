/**
 * Integration Contracts Registry
 * 
 * Central registry for all integration contracts.
 * Each integration must define input/output schemas and retry policies.
 */

import type { IntegrationContract } from "./types";
import { openaiContract } from "./openai";
import { slackContract } from "./slack";

/**
 * Registry of all integration contracts
 */
export const IntegrationContracts: Record<string, IntegrationContract> = {
  openai: openaiContract,
  anthropic: openaiContract, // Similar structure
  gemini: openaiContract, // Similar structure
  slack: slackContract,
  gmail: slackContract, // Similar structure
  notion: slackContract, // Similar structure
  google_sheets: slackContract, // Similar structure
  custom_http: slackContract, // Similar structure
};

/**
 * Get contract for an integration type
 */
export function getIntegrationContract(
  integrationType: string
): IntegrationContract | null {
  return IntegrationContracts[integrationType.toLowerCase()] || null;
}

/**
 * Validate integration input against contract
 */
export function validateIntegrationInput(
  integrationType: string,
  input: unknown
): { valid: boolean; error?: string } {
  const contract = getIntegrationContract(integrationType);
  
  if (!contract) {
    return { valid: false, error: `No contract found for integration: ${integrationType}` };
  }

  try {
    contract.inputSchema.parse(input);
    return { valid: true };
  } catch (error) {
    if (error instanceof Error) {
      return { valid: false, error: error.message };
    }
    return { valid: false, error: "Input validation failed" };
  }
}

