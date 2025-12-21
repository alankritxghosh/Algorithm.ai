/**
 * Credential Resolver Service
 * 
 * Automatically resolves credentials for workflow execution.
 * Fetches user credentials from the database and matches them to
 * the integrations required by the workflow.
 */

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { 
  getCredentialsByType, 
  getDecryptedCredential 
} from "@/lib/services/credential-service";
import { createLogger } from "@/lib/utils/logger";
import type { 
  WorkflowDefinition 
} from "@/types/workflow";
import type { 
  CredentialData, 
  IntegrationType 
} from "@/lib/types/agent-schema";

const log = createLogger("credential-resolver");

/**
 * Credential binding from the database
 */
interface CredentialBinding {
  id: string;
  agentId: string;
  nodeId: string;
  credentialId: string;
  integrationName: string;
}

/**
 * Get all credential bindings for an agent
 */
async function getAgentCredentialBindings(
  agentId: string
): Promise<CredentialBinding[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("credential_bindings")
    .select("*")
    .eq("agent_id", agentId);
  
  if (error) {
    log.error("Failed to fetch credential bindings", { 
      error: error.message,
      agentId,
    });
    return [];
  }
  
  return (data || []).map((row: { id: string; agent_id: string; node_id: string; credential_id: string; integration_name: string }) => ({
    id: row.id,
    agentId: row.agent_id,
    nodeId: row.node_id,
    credentialId: row.credential_id,
    integrationName: row.integration_name,
  }));
}

/**
 * Extract required integration types from a workflow definition
 */
function extractRequiredIntegrations(
  workflowDefinition: WorkflowDefinition
): Set<IntegrationType> {
  const integrations = new Set<IntegrationType>();
  
  for (const step of workflowDefinition.steps) {
    if (step.actionType === "call_integration" && step.integrationConfig) {
      integrations.add(step.integrationConfig.integrationType);
    }
  }
  
  return integrations;
}

/**
 * Resolve credentials for a workflow execution
 * 
 * This function:
 * 1. Extracts required integration types from workflow steps
 * 2. Checks for explicit bindings in credential_bindings table
 * 3. Falls back to user's default credential per integration type
 * 4. Returns a map of { integrationType: decryptedCredential }
 * 
 * @param userId - The user's ID
 * @param agentId - The agent's ID (for explicit bindings)
 * @param workflowDefinition - The workflow to resolve credentials for
 * @returns Map of integration type to decrypted credential data
 */
export async function resolveWorkflowCredentials(
  userId: string,
  agentId: string,
  workflowDefinition: WorkflowDefinition
): Promise<Record<string, CredentialData>> {
  log.info("Resolving credentials for workflow", {
    userId,
    agentId,
    workflowId: workflowDefinition.id,
  });

  const resolvedCredentials: Record<string, CredentialData> = {};
  
  // 1. Get required integrations from workflow
  const requiredIntegrations = extractRequiredIntegrations(workflowDefinition);
  
  if (requiredIntegrations.size === 0) {
    log.info("No integrations required for workflow");
    return resolvedCredentials;
  }
  
  log.debug("Required integrations", { 
    integrations: Array.from(requiredIntegrations),
  });
  
  // 2. Check for explicit bindings first
  const bindings = await getAgentCredentialBindings(agentId);
  const pendingIntegrations = new Set(requiredIntegrations);
  
  for (const binding of bindings) {
    const integrationType = binding.integrationName.toLowerCase() as IntegrationType;
    
    if (pendingIntegrations.has(integrationType)) {
      try {
        const decrypted = await getDecryptedCredential(userId, binding.credentialId);
        
        if (decrypted) {
          resolvedCredentials[integrationType] = decrypted;
          pendingIntegrations.delete(integrationType);
          
          log.debug("Resolved credential from binding", {
            integrationType,
            credentialId: binding.credentialId,
          });
        }
      } catch (error) {
        log.warn("Failed to resolve bound credential", {
          credentialId: binding.credentialId,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }
  
  // 3. Auto-resolve remaining from user's credentials
  for (const integrationType of pendingIntegrations) {
    try {
      const credentials = await getCredentialsByType(userId, integrationType);
      
      if (credentials.length > 0) {
        // Sort by last used (most recent first), then by creation date
        const sorted = credentials.sort((a, b) => {
          // Prefer recently used credentials
          const aLastUsed = a.lastUsed ? new Date(a.lastUsed).getTime() : 0;
          const bLastUsed = b.lastUsed ? new Date(b.lastUsed).getTime() : 0;
          
          if (aLastUsed !== bLastUsed) {
            return bLastUsed - aLastUsed;
          }
          
          // Fall back to creation date
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        
        const best = sorted[0];
        const decrypted = await getDecryptedCredential(userId, best.id);
        
        if (decrypted) {
          resolvedCredentials[integrationType] = decrypted;
          
          log.debug("Auto-resolved credential", {
            integrationType,
            credentialId: best.id,
          });
        }
      } else {
        log.warn("No credential found for integration", {
          userId,
          integrationType,
        });
      }
    } catch (error) {
      log.error("Failed to auto-resolve credential", {
        integrationType,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
  
  // Log summary
  const resolved = Object.keys(resolvedCredentials);
  const missing = Array.from(requiredIntegrations).filter(
    (i) => !resolvedCredentials[i]
  );
  
  log.info("Credential resolution complete", {
    resolved,
    missing,
    total: requiredIntegrations.size,
  });
  
  return resolvedCredentials;
}

/**
 * Check if all required credentials are available for a workflow
 * 
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @param workflowDefinition - The workflow to check
 * @returns Object with validation result and missing integrations
 */
export async function validateWorkflowCredentials(
  userId: string,
  agentId: string,
  workflowDefinition: WorkflowDefinition
): Promise<{
  valid: boolean;
  missing: IntegrationType[];
  available: IntegrationType[];
}> {
  const requiredIntegrations = extractRequiredIntegrations(workflowDefinition);
  const resolved = await resolveWorkflowCredentials(userId, agentId, workflowDefinition);
  
  const available = Object.keys(resolved) as IntegrationType[];
  const missing = Array.from(requiredIntegrations).filter(
    (i) => !resolved[i]
  ) as IntegrationType[];
  
  return {
    valid: missing.length === 0,
    missing,
    available,
  };
}

