/**
 * Integrations Module
 * 
 * Main entry point for the integrations system.
 */

// Registry exports
export {
  INTEGRATION_REGISTRY,
  getIntegrationDefinition,
  getAllIntegrations,
  getIntegrationsByCategory,
  matchIntegrationType,
  getRequiredFields,
  validateCredentialData,
} from "./registry";

// Executor exports
export {
  IntegrationExecutor,
  integrationExecutor,
  executeIntegration,
  testIntegrationConnection,
} from "./executor";

export type { IntegrationAction } from "./executor";

// Handler exports
export * from "./handlers";
