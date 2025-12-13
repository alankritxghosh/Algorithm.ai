/**
 * Config Module Index
 * 
 * Exports configuration and registry utilities.
 */

export {
  INTEGRATION_REGISTRY,
  getRegistryEntry,
  isValidAction,
  getActionsForIntegration,
  getSupportedActionsList,
  generateActionDocumentation,
  type IntegrationRegistryEntry,
} from "./registry";
