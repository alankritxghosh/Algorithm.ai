/**
 * Temporal Activities Index
 * 
 * Re-exports all activities for registration with the worker.
 */

export {
  executeIntegrationActivity,
  executeCodeActivity,
  executeTransformActivity,
  fetchCodeBlockActivity,
  activities as integrationActivities,
} from "./integrations";

export {
  fetchBuildCode,
} from "./code-retrieval";

/**
 * Combined activities object for Temporal worker registration
 * Includes all activities from integrations and code-retrieval
 */
export const activities = {
  ...integrationActivities,
  fetchBuildCode,
};
