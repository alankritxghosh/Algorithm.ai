/**
 * Temporal Activities for Integration Execution
 * 
 * This module defines Temporal activities that execute integration actions.
 * Uses the Factory Pattern to route to specific handlers based on integration type.
 */

import { ApplicationFailure } from "@temporalio/activity";
import type { 
  WorkflowStep, 
  IntegrationActivityInput, 
  IntegrationActivityResult,
  StepOutputMap,
} from "@/types/workflow";
import type { 
  IntegrationType, 
  CredentialData, 
  IntegrationResult,
} from "@/lib/types/agent-schema";
import {
  executeOpenAI,
  executeSlack,
  executeGmail,
  executeNotion,
  executeSheets,
  executeCustomHttp,
} from "@/lib/integrations/handlers";
import { isIntegrationStep } from "@/types/workflow";
import { getStepMessage } from "@/lib/utils/workflow-messages";
import { getBuild } from "@/lib/services/build-service";
import { getSupabaseServer } from "@/lib/supabase-server";
import { createLogger } from "@/lib/utils/logger";
import { executeSandboxedCode } from "@/lib/sandbox/executor";
import { fetchBuildCode } from "./code-retrieval";

const activityLog = createLogger("temporal-activity");

// =============================================================================
// INTEGRATION HANDLER FACTORY
// =============================================================================

/**
 * Handler function type for integration execution
 */
type IntegrationHandler = (
  credentials: CredentialData,
  actionConfig: { action: string; params: Record<string, unknown> }
) => Promise<IntegrationResult>;

/**
 * Factory that maps integration types to their handlers
 */
const IntegrationHandlerFactory: Record<IntegrationType, IntegrationHandler> = {
  openai: async (credentials, config) => {
    return executeOpenAI(credentials, config as Parameters<typeof executeOpenAI>[1]);
  },
  
  anthropic: async (credentials, config) => {
    // Anthropic uses similar structure to OpenAI
    return executeAnthropicInternal(credentials, config);
  },
  
  gemini: async (credentials, config) => {
    return executeGeminiInternal(credentials, config);
  },
  
  slack: async (credentials, config) => {
    return executeSlack(credentials, config as Parameters<typeof executeSlack>[1]);
  },
  
  gmail: async (credentials, config) => {
    return executeGmail(credentials, config as Parameters<typeof executeGmail>[1]);
  },
  
  notion: async (credentials, config) => {
    return executeNotion(credentials, config as Parameters<typeof executeNotion>[1]);
  },
  
  google_sheets: async (credentials, config) => {
    return executeSheets(credentials, config as Parameters<typeof executeSheets>[1]);
  },
  
  custom_http: async (credentials, config) => {
    return executeCustomHttp(credentials, config as Parameters<typeof executeCustomHttp>[1]);
  },
};

// =============================================================================
// INTERNAL HANDLERS FOR INTEGRATIONS WITHOUT DEDICATED FILES
// =============================================================================

/**
 * Execute Anthropic API call
 */
async function executeAnthropicInternal(
  credentials: CredentialData,
  config: { action: string; params: Record<string, unknown> }
): Promise<IntegrationResult> {
  const startTime = Date.now();
  
  if (!credentials.apiKey) {
    return {
      success: false,
      error: "Anthropic API key is required",
    };
  }
  
  const baseUrl = credentials.baseUrl || "https://api.anthropic.com";
  
  try {
    const response = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": credentials.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: (config.params.model as string) || "claude-3-sonnet-20240229",
        max_tokens: (config.params.maxTokens as number) || 1024,
        messages: config.params.messages || [
          { role: "user", content: config.params.prompt || "" },
        ],
      }),
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        success: false,
        error: (error as { error?: { message?: string } }).error?.message || 
               `Anthropic API error: ${response.status}`,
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
 * Execute Gemini API call
 */
async function executeGeminiInternal(
  credentials: CredentialData,
  config: { action: string; params: Record<string, unknown> }
): Promise<IntegrationResult> {
  const startTime = Date.now();
  
  if (!credentials.apiKey) {
    return {
      success: false,
      error: "Gemini API key is required",
    };
  }
  
  try {
    const model = (config.params.model as string) || "gemini-pro";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${credentials.apiKey}`;
    
    // Convert messages to Gemini format
    const messages = config.params.messages as Array<{ role: string; content: string }> | undefined;
    const contents = messages
      ? messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        }))
      : [{ role: "user", parts: [{ text: (config.params.prompt as string) || "" }] }];
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents,
        generationConfig: {
          maxOutputTokens: (config.params.maxTokens as number) || 1024,
          temperature: (config.params.temperature as number) ?? 0.7,
        },
      }),
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        success: false,
        error: (error as { error?: { message?: string } }).error?.message || 
               `Gemini API error: ${response.status}`,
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

// =============================================================================
// MAIN ACTIVITY FUNCTIONS
// =============================================================================

/**
 * Execute an integration step
 * 
 * This is the main activity function that routes to specific handlers
 * based on the integration type. It follows the Factory Pattern.
 * 
 * @param input - The activity input containing step, credentials, and context
 * @returns The result of the integration execution
 * @throws ApplicationFailure if the step is not an integration step or execution fails
 */
export async function executeIntegrationActivity(
  input: IntegrationActivityInput
): Promise<IntegrationActivityResult> {
  const { step, credentials, input: stepInput, previousOutputs, executionMode } = input;
  const startTime = Date.now();
  
  // Tag logs with execution mode
  const modeTag = executionMode === "SIMULATION_NO_CREDENTIALS" ? "[SIMULATION]" : "[LIVE]";
  console.log(`${modeTag} [Activity] Executing integration step: ${step.id} (${step.name})`);
  
  // Validate step is an integration step
  if (!isIntegrationStep(step)) {
    throw ApplicationFailure.nonRetryable(
      `Step ${step.id} is not an integration step`,
      "INVALID_STEP_TYPE",
      { stepId: step.id, actionType: step.actionType }
    );
  }
  
  const { integrationType, action, params } = step.integrationConfig;
  
  // Get the appropriate handler from the factory
  const handler = IntegrationHandlerFactory[integrationType];
  
  if (!handler) {
    throw ApplicationFailure.nonRetryable(
      `Unknown integration type: ${integrationType}`,
      "UNKNOWN_INTEGRATION",
      { stepId: step.id, integrationType }
    );
  }
  
  // Validate credentials are provided
  if (!credentials) {
    throw ApplicationFailure.nonRetryable(
      `No credentials provided for integration: ${integrationType}`,
      "MISSING_CREDENTIALS",
      { stepId: step.id, integrationType }
    );
  }
  
  // Resolve parameter references from previous step outputs
  const resolvedParams = resolveParameterReferences(params, previousOutputs, stepInput);
  
  try {
    // Execute the integration
    const result = await handler(credentials, {
      action,
      params: resolvedParams,
    });
    
    const durationMs = Date.now() - startTime;
    
    if (!result.success) {
      // Log failure with step context
      console.error(`[Activity] Step ${step.id} failed:`, result.error);
      
      throw ApplicationFailure.retryable(
        result.error || "Integration execution failed",
        "INTEGRATION_FAILED",
        { 
          stepId: step.id, 
          integrationType,
          action,
          error: result.error,
        }
      );
    }
    
    console.log(`[Activity] Step ${step.id} completed in ${durationMs}ms`);
    
    return {
      success: true,
      stepId: step.id,
      output: result.data,
      message: getStepMessage(step, "completed"),
      durationMs,
    };
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    // Re-throw if it's already an ApplicationFailure
    if (error instanceof ApplicationFailure) {
      throw error;
    }
    
    // Wrap unexpected errors
    console.error(`[Activity] Unexpected error in step ${step.id}:`, error);
    
    throw ApplicationFailure.retryable(
      error instanceof Error ? error.message : "Unknown error occurred",
      "UNEXPECTED_ERROR",
      { stepId: step.id, durationMs }
    );
  }
}

/**
 * Fetch code block from Supabase builds table
 * 
 * This activity retrieves the compiled TypeScript code from the builds table.
 * It supports multiple lookup strategies:
 * 1. Primary: Use buildId to query builds table
 * 2. Fallback: Use agentId to find latest completed build
 * 3. Alternative: Use codeBlockId as buildId if it's a valid UUID
 * 
 * @param agentId - Optional agent ID for fallback lookup
 * @param buildId - Optional build ID for primary lookup
 * @param codeBlockId - Code block ID (may be buildId itself)
 * @param userId - User ID for authorization (required for Supabase RLS)
 * @returns The compiled TypeScript code as a string
 * @throws ApplicationFailure.nonRetryable if code is missing or cannot be retrieved
 */
export async function fetchCodeBlockActivity(
  agentId: string | undefined,
  buildId: string | undefined,
  codeBlockId: string,
  userId: string
): Promise<string> {
  const startTime = Date.now();
  
  activityLog.info("Code Fetch Started", {
    agentId,
    buildId,
    codeBlockId,
    userId,
  });
  
  try {
    // Validate userId is provided (required for Supabase RLS)
    if (!userId) {
      activityLog.error("Code Fetch Failure", {
        buildId,
        codeBlockId,
        error: "userId is required for code retrieval",
      });
      
      throw ApplicationFailure.nonRetryable(
        "userId is required to fetch code from builds table",
        "MISSING_USER_ID",
        { codeBlockId }
      );
    }
    
    let build = null;
    let effectiveBuildId = buildId;
    
    // Strategy 1: Try codeBlockId as buildId first (most common case)
    if (codeBlockId && !buildId) {
      try {
        build = await getBuild(userId, codeBlockId);
        if (build && build.code) {
          effectiveBuildId = codeBlockId;
        }
      } catch (error) {
        // codeBlockId is not a valid buildId, continue to other strategies
        activityLog.debug("codeBlockId is not a valid buildId", { codeBlockId });
      }
    }
    
    // Strategy 2: Use provided buildId
    if (!build && buildId) {
      build = await getBuild(userId, buildId);
      effectiveBuildId = buildId;
    }
    
    // Strategy 3: Fallback to agentId to find latest completed build
    if (!build && agentId) {
      const supabase = await getSupabaseServer();
      
      const { data, error } = await supabase
        .from("builds")
        .select("*")
        .eq("user_id", userId)
        .eq("agent_id", agentId)
        .eq("state", "COMPLETED")
        .not("code", "is", null)
        .order("deployed_at", { ascending: false })
        .limit(1)
        .single();
      
      if (error) {
        if (error.code === "PGRST116") {
          // No build found
          build = null;
        } else {
          activityLog.error("Code Fetch Failure", {
            agentId,
            codeBlockId,
            error: error.message,
          });
          
          throw ApplicationFailure.retryable(
            `Failed to fetch build by agentId: ${error.message}`,
            "BUILD_FETCH_ERROR",
            { agentId, codeBlockId }
          );
        }
      } else {
        build = data as any;
        effectiveBuildId = build?.id;
      }
    }
    
    // Validate build was found
    if (!build) {
      activityLog.error("Code Fetch Failure", {
        buildId: effectiveBuildId,
        agentId,
        codeBlockId,
        error: "Build not found",
      });
      
      throw ApplicationFailure.nonRetryable(
        `Build not found for codeBlockId: ${codeBlockId}. Provide buildId or agentId in workflow input.`,
        "BUILD_NOT_FOUND",
        { codeBlockId, agentId, buildId }
      );
    }
    
    // Validate code exists
    if (!build.code || build.code.trim().length === 0) {
      activityLog.error("Code Fetch Failure", {
        buildId: effectiveBuildId,
        codeBlockId,
        error: "Build code is empty",
      });
      
      throw ApplicationFailure.nonRetryable(
        `Build ${effectiveBuildId} exists but has no code. Code may not have been generated yet.`,
        "CODE_MISSING",
        { buildId: effectiveBuildId, codeBlockId }
      );
    }
    
    const codeLength = build.code.length;
    const durationMs = Date.now() - startTime;
    
    activityLog.info("Code Fetch Success", {
      buildId: effectiveBuildId,
      codeBlockId,
      codeLength,
      durationMs,
    });
    
    return build.code;
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    // Re-throw if it's already an ApplicationFailure
    if (error instanceof ApplicationFailure) {
      throw error;
    }
    
    // Wrap unexpected errors
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    activityLog.error("Code Fetch Failure", {
      buildId,
      agentId,
      codeBlockId,
      error: errorMessage,
      durationMs,
    });
    
    throw ApplicationFailure.retryable(
      `Unexpected error fetching code: ${errorMessage}`,
      "UNEXPECTED_ERROR",
      { codeBlockId, durationMs }
    );
  }
}

/**
 * Execute a code block step
 * 
 * This activity executes dynamically generated code in a sandboxed environment.
 * Uses isolated-vm to create a fresh isolate for each step execution, preventing
 * state pollution between steps.
 */
export async function executeCodeActivity(
  step: WorkflowStep,
  codeSource: string,
  input: Record<string, unknown>,
  previousOutputs: StepOutputMap
): Promise<IntegrationActivityResult> {
  const startTime = Date.now();
  
  activityLog.info("Code execution started", {
    stepId: step.id,
    stepName: step.name,
    codeLength: codeSource.length,
  });
  
  try {
    // Validate code source is not empty
    if (!codeSource || codeSource.trim().length === 0) {
      activityLog.error("Code execution failed", {
        stepId: step.id,
        error: "Code source is empty",
      });
      
      throw ApplicationFailure.nonRetryable(
        `Code source is empty for step ${step.id}`,
        "EMPTY_CODE_SOURCE",
        { stepId: step.id }
      );
    }
    
    // Resolve input from previous outputs
    // This maps previous step outputs into the input object for the current step
    const resolvedInput = resolveParameterReferences(
      input as Record<string, unknown>,
      previousOutputs,
      {}
    );
    
    // Inject previous outputs as 'inputs' for the sandbox
    // The sandbox executor will make this available as the 'input' parameter
    const sandboxInput = {
      ...resolvedInput,
      // Also make previous outputs available directly for convenience
      previousOutputs,
    };
    
    // Execute in a fresh isolated-vm context
    // Each call to executeSandboxedCode creates a new isolate, ensuring
    // no state pollution between steps
    const timeout = step.codeConfig?.timeout 
      ? Math.min(step.codeConfig.timeout * 1000, 300000) // Convert to ms, cap at 5 min
      : 30000; // Default 30 seconds
    
    const sandboxResult = await executeSandboxedCode(
      codeSource,
      sandboxInput,
      {
        timeout,
        memoryLimit: 128, // 128 MB memory limit
        enableConsole: true, // Capture console.log output
      }
    );
    
    const durationMs = Date.now() - startTime;
    
    if (!sandboxResult.success) {
      activityLog.error("Code execution failed", {
        stepId: step.id,
        error: sandboxResult.error,
        executionTimeMs: sandboxResult.executionTimeMs,
        logs: sandboxResult.logs,
      });
      
      throw ApplicationFailure.nonRetryable(
        sandboxResult.error || "Code execution failed",
        "CODE_EXECUTION_FAILED",
        { 
          stepId: step.id, 
          durationMs,
          executionTimeMs: sandboxResult.executionTimeMs,
          logs: sandboxResult.logs,
        }
      );
    }
    
    activityLog.info("Code execution completed", {
      stepId: step.id,
      durationMs,
      executionTimeMs: sandboxResult.executionTimeMs,
      logCount: sandboxResult.logs?.length || 0,
    });
    
    return {
      success: true,
      stepId: step.id,
      output: sandboxResult.result,
      durationMs,
    };
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    // Re-throw if it's already an ApplicationFailure
    if (error instanceof ApplicationFailure) {
      throw error;
    }
    
    activityLog.error("Code execution failed", {
      stepId: step.id,
      error: error instanceof Error ? error.message : String(error),
      durationMs,
    });
    
    throw ApplicationFailure.retryable(
      error instanceof Error ? error.message : "Code execution failed",
      "CODE_EXECUTION_FAILED",
      { stepId: step.id, durationMs }
    );
  }
}

/**
 * Transform data between steps
 */
export async function executeTransformActivity(
  step: WorkflowStep,
  previousOutputs: StepOutputMap
): Promise<IntegrationActivityResult> {
  const startTime = Date.now();
  
  console.log(`[Activity] Executing transform step: ${step.id} (${step.name})`);
  
  if (!step.transformConfig) {
    throw ApplicationFailure.nonRetryable(
      `Step ${step.id} is missing transform configuration`,
      "MISSING_CONFIG",
      { stepId: step.id }
    );
  }
  
  try {
    const { inputMapping, transformExpression } = step.transformConfig;
    
    // Map inputs from previous outputs
    const mappedInputs: Record<string, unknown> = {};
    for (const [key, sourcePath] of Object.entries(inputMapping)) {
      mappedInputs[key] = getValueByPath(previousOutputs, sourcePath);
    }
    
    // Apply optional transform expression
    let output = mappedInputs;
    if (transformExpression) {
      output = evaluateTransformExpression(transformExpression, mappedInputs);
    }
    
    const durationMs = Date.now() - startTime;
    
    return {
      success: true,
      stepId: step.id,
      output,
      durationMs,
    };
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    throw ApplicationFailure.retryable(
      error instanceof Error ? error.message : "Transform failed",
      "TRANSFORM_FAILED",
      { stepId: step.id, durationMs }
    );
  }
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Resolve parameter references like "${step-1.output.data}" from previous outputs
 */
function resolveParameterReferences(
  params: Record<string, unknown>,
  previousOutputs: StepOutputMap,
  currentInput: Record<string, unknown>
): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};
  
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.startsWith("${") && value.endsWith("}")) {
      // Extract reference path: ${step-1.output.data} -> step-1.output.data
      const refPath = value.slice(2, -1);
      
      if (refPath.startsWith("input.")) {
        // Reference to current input
        resolved[key] = getValueByPath(currentInput, refPath.slice(6));
      } else {
        // Reference to previous step output
        resolved[key] = getValueByPath(previousOutputs, refPath);
      }
    } else if (typeof value === "object" && value !== null) {
      // Recursively resolve nested objects
      resolved[key] = resolveParameterReferences(
        value as Record<string, unknown>,
        previousOutputs,
        currentInput
      );
    } else {
      resolved[key] = value;
    }
  }
  
  return resolved;
}

/**
 * Get a value from an object by dot-notation path
 */
function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  
  return current;
}

// Note: executeSandboxedCode is now imported from @/lib/sandbox/executor
// which uses isolated-vm for secure code execution. The placeholder
// implementation has been removed.

/**
 * Evaluate a transform expression
 * 
 * NOTE: In production, use a safe expression evaluator
 */
function evaluateTransformExpression(
  expression: string,
  input: Record<string, unknown>
): Record<string, unknown> {
  try {
    // Simple JSON transformation support
    if (expression.startsWith("{") && expression.endsWith("}")) {
      // Template-based transformation
      let result = expression;
      for (const [key, value] of Object.entries(input)) {
        const placeholder = `\${${key}}`;
        result = result.replace(placeholder, JSON.stringify(value));
      }
      return JSON.parse(result);
    }
    
    // Return input as-is if no valid expression
    return input;
  } catch (error) {
    throw new Error(
      `Transform expression error: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// =============================================================================
// ACTIVITY EXPORTS FOR TEMPORAL WORKER
// =============================================================================

/**
 * All activities that need to be registered with the Temporal worker
 */
export const activities = {
  executeIntegrationActivity,
  executeCodeActivity,
  executeTransformActivity,
  fetchCodeBlock: fetchCodeBlockActivity, // Registered as 'fetchCodeBlock' to match workflow proxy
  fetchBuildCode, // Imported from code-retrieval.ts
};
