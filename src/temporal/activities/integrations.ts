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
  const { step, credentials, input: stepInput, previousOutputs } = input;
  const startTime = Date.now();
  
  console.log(`[Activity] Executing integration step: ${step.id} (${step.name})`);
  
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
 * Execute a code block step
 * 
 * This activity executes dynamically generated code in a sandboxed environment.
 */
export async function executeCodeActivity(
  step: WorkflowStep,
  codeSource: string,
  input: Record<string, unknown>,
  previousOutputs: StepOutputMap
): Promise<IntegrationActivityResult> {
  const startTime = Date.now();
  
  console.log(`[Activity] Executing code step: ${step.id} (${step.name})`);
  
  try {
    // Resolve input from previous outputs
    const resolvedInput = resolveParameterReferences(
      input as Record<string, unknown>,
      previousOutputs,
      {}
    );
    
    // Create a sandboxed execution context
    // In production, this would use isolated-vm or similar
    const result = await executeSandboxedCode(codeSource, resolvedInput);
    
    const durationMs = Date.now() - startTime;
    
    return {
      success: true,
      stepId: step.id,
      output: result,
      durationMs,
    };
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    console.error(`[Activity] Code execution failed for step ${step.id}:`, error);
    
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

/**
 * Execute code in a sandboxed environment
 * 
 * NOTE: In production, this should use isolated-vm or similar for security
 */
async function executeSandboxedCode(
  code: string,
  input: Record<string, unknown>
): Promise<unknown> {
  // For now, we use a basic Function constructor
  // In production, use isolated-vm for proper sandboxing
  
  // Extract the execute function from the code
  const wrappedCode = `
    ${code}
    
    return typeof execute === 'function' 
      ? execute({ input }) 
      : { success: false, error: 'No execute function found' };
  `;
  
  try {
    // Create a function with limited scope
    const fn = new Function("input", wrappedCode);
    const result = await Promise.resolve(fn(input));
    return result;
  } catch (error) {
    throw new Error(
      `Code execution error: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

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
};
