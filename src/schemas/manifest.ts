/**
 * Execution-Ready Manifest Schemas
 * 
 * These schemas are designed to be strict and execution-ready.
 * Every workflow step MUST have a retryPolicy and timeout.
 * All fields are validated against the Integration Registry.
 */

import { z } from "zod";

// =============================================================================
// TIMEOUT SCHEMA
// =============================================================================

/**
 * Human-readable timeout string (e.g., "5m", "1h", "30s")
 * Converted to milliseconds during execution
 */
export const TimeoutStringSchema = z.string()
  .regex(
    /^(\d+)(s|m|h)$/,
    "Timeout must be a number followed by s (seconds), m (minutes), or h (hours). E.g., '5m', '30s', '1h'"
  )
  .describe("Timeout duration (e.g., '5m', '30s', '1h')");

/**
 * Parse timeout string to milliseconds
 */
export function parseTimeoutToMs(timeout: string): number {
  const match = timeout.match(/^(\d+)(s|m|h)$/);
  if (!match) {
    throw new Error(`Invalid timeout format: ${timeout}`);
  }
  
  const value = parseInt(match[1], 10);
  const unit = match[2];
  
  switch (unit) {
    case "s":
      return value * 1000;
    case "m":
      return value * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    default:
      throw new Error(`Unknown timeout unit: ${unit}`);
  }
}

/**
 * Convert milliseconds to timeout string
 */
export function msToTimeoutString(ms: number): string {
  if (ms >= 60 * 60 * 1000 && ms % (60 * 60 * 1000) === 0) {
    return `${ms / (60 * 60 * 1000)}h`;
  }
  if (ms >= 60 * 1000 && ms % (60 * 1000) === 0) {
    return `${ms / (60 * 1000)}m`;
  }
  return `${ms / 1000}s`;
}

// =============================================================================
// RETRY POLICY SCHEMA (MANDATORY)
// =============================================================================

/**
 * Retry policy - REQUIRED for every step
 * 
 * Critical steps: maxAttempts = 5
 * Non-critical steps: maxAttempts = 1-2
 */
export const RetryPolicySchema = z.object({
  /**
   * Maximum number of retry attempts
   * Critical steps should use 5, non-critical should use 1
   */
  maxAttempts: z.number()
    .int()
    .min(1, "maxAttempts must be at least 1")
    .max(10, "maxAttempts cannot exceed 10")
    .describe("Maximum retry attempts. Use 5 for critical steps, 1-2 for non-critical."),
  
  /**
   * Backoff coefficient for exponential retry
   * 2.0 is recommended for most cases
   */
  backoffCoefficient: z.number()
    .min(1.0, "backoffCoefficient must be at least 1.0")
    .max(5.0, "backoffCoefficient cannot exceed 5.0")
    .default(2.0)
    .describe("Exponential backoff multiplier. Recommended: 2.0"),
  
  /**
   * Initial retry interval
   */
  initialIntervalMs: z.number()
    .int()
    .min(100, "initialIntervalMs must be at least 100ms")
    .max(60000, "initialIntervalMs cannot exceed 60000ms")
    .default(1000)
    .describe("Initial retry interval in milliseconds"),
  
  /**
   * Maximum retry interval cap
   */
  maxIntervalMs: z.number()
    .int()
    .min(1000, "maxIntervalMs must be at least 1000ms")
    .max(300000, "maxIntervalMs cannot exceed 300000ms (5 minutes)")
    .default(60000)
    .describe("Maximum retry interval cap in milliseconds"),
}).describe("Retry policy configuration - REQUIRED for every step");

export type RetryPolicy = z.infer<typeof RetryPolicySchema>;

// =============================================================================
// CRITICALITY LEVELS
// =============================================================================

/**
 * Step criticality level
 * Determines default retry behavior
 */
export const CriticalityLevelSchema = z.enum([
  "critical",      // Data loss or security risk if fails - 5 retries
  "high",          // Major functionality impacted - 3 retries
  "normal",        // Standard operation - 2 retries
  "low",           // Non-essential - 1 retry
]).describe("Step criticality level for determining retry behavior");

export type CriticalityLevel = z.infer<typeof CriticalityLevelSchema>;

/**
 * Get default retry policy based on criticality
 */
export function getDefaultRetryPolicy(criticality: CriticalityLevel): RetryPolicy {
  const policies: Record<CriticalityLevel, RetryPolicy> = {
    critical: {
      maxAttempts: 5,
      backoffCoefficient: 2.0,
      initialIntervalMs: 1000,
      maxIntervalMs: 60000,
    },
    high: {
      maxAttempts: 3,
      backoffCoefficient: 2.0,
      initialIntervalMs: 1000,
      maxIntervalMs: 30000,
    },
    normal: {
      maxAttempts: 2,
      backoffCoefficient: 2.0,
      initialIntervalMs: 500,
      maxIntervalMs: 15000,
    },
    low: {
      maxAttempts: 1,
      backoffCoefficient: 1.0,
      initialIntervalMs: 100,
      maxIntervalMs: 1000,
    },
  };
  
  return policies[criticality];
}

// =============================================================================
// INTEGRATION ACTION SCHEMA
// =============================================================================

/**
 * All supported integration actions
 * This is the source of truth - LLM must use one of these
 */
export const IntegrationActionSchema = z.enum([
  // OpenAI Actions
  "OPENAI_CHAT",
  "OPENAI_COMPLETE",
  "OPENAI_EMBED",
  "OPENAI_IMAGE_GENERATE",
  
  // Anthropic Actions
  "ANTHROPIC_CHAT",
  "ANTHROPIC_COMPLETE",
  
  // Gemini Actions
  "GEMINI_CHAT",
  "GEMINI_GENERATE",
  
  // Slack Actions
  "SLACK_SEND_MESSAGE",
  "SLACK_LIST_CHANNELS",
  "SLACK_GET_USER",
  "SLACK_UPDATE_MESSAGE",
  
  // Gmail Actions
  "GMAIL_SEND",
  "GMAIL_LIST",
  "GMAIL_SEARCH",
  "GMAIL_GET",
  
  // Notion Actions
  "NOTION_CREATE_PAGE",
  "NOTION_UPDATE_PAGE",
  "NOTION_QUERY_DATABASE",
  "NOTION_GET_PAGE",
  
  // Google Sheets Actions
  "SHEETS_READ_RANGE",
  "SHEETS_WRITE_RANGE",
  "SHEETS_APPEND_ROWS",
  "SHEETS_CREATE_SHEET",
  
  // Custom HTTP Actions
  "HTTP_GET",
  "HTTP_POST",
  "HTTP_PUT",
  "HTTP_DELETE",
  "HTTP_PATCH",
]).describe("Supported integration actions - LLM must use one of these exact values");

export type IntegrationAction = z.infer<typeof IntegrationActionSchema>;

// =============================================================================
// WORKFLOW STEP SCHEMA (EXECUTION-READY)
// =============================================================================

/**
 * Step action type
 */
export const StepActionTypeSchema = z.enum([
  "call_integration",
  "execute_code",
  "transform",
  "condition",
  "wait",
]).describe("Type of action this step performs");

export type StepActionType = z.infer<typeof StepActionTypeSchema>;

/**
 * Integration step configuration
 */
export const IntegrationStepConfigSchema = z.object({
  /**
   * The action to perform - MUST be from IntegrationActionSchema
   */
  action: IntegrationActionSchema,
  
  /**
   * Parameters for the action - validated against registry
   */
  params: z.record(z.unknown())
    .describe("Action parameters - structure depends on the action type"),
}).describe("Configuration for integration-type steps");

export type IntegrationStepConfig = z.infer<typeof IntegrationStepConfigSchema>;

/**
 * Code execution step configuration
 */
export const CodeStepConfigSchema = z.object({
  /**
   * The code to execute
   */
  code: z.string()
    .min(1, "Code cannot be empty")
    .describe("TypeScript/JavaScript code to execute"),
  
  /**
   * Runtime environment
   */
  runtime: z.enum(["typescript", "javascript"])
    .default("typescript")
    .describe("Code runtime environment"),
  
  /**
   * Input mapping from previous steps
   */
  inputMapping: z.record(z.string())
    .optional()
    .describe("Maps local variable names to step output references"),
}).describe("Configuration for code execution steps");

export type CodeStepConfig = z.infer<typeof CodeStepConfigSchema>;

/**
 * Transform step configuration
 */
export const TransformStepConfigSchema = z.object({
  /**
   * Input mapping from previous steps
   */
  inputMapping: z.record(z.string())
    .describe("Maps output keys to step output references (e.g., 'data': '${step-1.output}')"),
  
  /**
   * Optional transformation expression
   */
  expression: z.string()
    .optional()
    .describe("Optional JavaScript expression for data transformation"),
}).describe("Configuration for data transformation steps");

export type TransformStepConfig = z.infer<typeof TransformStepConfigSchema>;

/**
 * Condition step configuration
 */
export const ConditionStepConfigSchema = z.object({
  /**
   * Condition expression to evaluate
   */
  expression: z.string()
    .min(1, "Condition expression is required")
    .describe("Boolean expression to evaluate (e.g., '${step-1.output.count} > 10')"),
  
  /**
   * Steps to execute if condition is true
   */
  trueBranch: z.array(z.string())
    .min(1, "True branch must have at least one step")
    .describe("Step IDs to execute if condition is true"),
  
  /**
   * Steps to execute if condition is false
   */
  falseBranch: z.array(z.string())
    .default([])
    .describe("Step IDs to execute if condition is false"),
}).describe("Configuration for conditional branching steps");

export type ConditionStepConfig = z.infer<typeof ConditionStepConfigSchema>;

/**
 * Wait step configuration
 */
export const WaitStepConfigSchema = z.object({
  /**
   * Duration to wait
   */
  duration: TimeoutStringSchema
    .describe("Duration to wait (e.g., '5m', '1h')"),
  
  /**
   * Optional condition to check periodically
   */
  untilCondition: z.string()
    .optional()
    .describe("Optional condition to check - step completes early if true"),
}).describe("Configuration for wait/delay steps");

export type WaitStepConfig = z.infer<typeof WaitStepConfigSchema>;

/**
 * Complete Workflow Step Schema - EXECUTION-READY
 * 
 * Every step MUST have:
 * - Unique ID
 * - Name and description
 * - Timeout (human-readable string)
 * - RetryPolicy (mandatory)
 * - Criticality level
 * - Type-specific configuration
 */
export const WorkflowStepSchema = z.object({
  /**
   * Unique step identifier
   */
  id: z.string()
    .min(1, "Step ID is required")
    .regex(/^[a-z0-9-]+$/, "Step ID must be lowercase alphanumeric with hyphens")
    .describe("Unique step identifier (e.g., 'fetch-emails', 'send-summary')"),
  
  /**
   * Human-readable step name
   */
  name: z.string()
    .min(1, "Step name is required")
    .max(100, "Step name cannot exceed 100 characters")
    .describe("Human-readable step name"),
  
  /**
   * Detailed description of what this step does
   */
  description: z.string()
    .min(1, "Step description is required")
    .max(500, "Step description cannot exceed 500 characters")
    .describe("Detailed description of the step's purpose and behavior"),
  
  /**
   * Step action type
   */
  actionType: StepActionTypeSchema,
  
  /**
   * Dependencies - IDs of steps that must complete before this one
   */
  dependencies: z.array(z.string())
    .default([])
    .describe("Step IDs that must complete before this step runs"),
  
  /**
   * Timeout - REQUIRED (human-readable string)
   */
  timeout: TimeoutStringSchema
    .describe("Step timeout (e.g., '30s', '5m', '1h') - REQUIRED"),
  
  /**
   * Retry policy - REQUIRED
   */
  retryPolicy: RetryPolicySchema
    .describe("Retry configuration - REQUIRED for every step"),
  
  /**
   * Criticality level
   */
  criticality: CriticalityLevelSchema
    .default("normal")
    .describe("Step criticality for error handling"),
  
  // Type-specific configurations (exactly one must be present based on actionType)
  integrationConfig: IntegrationStepConfigSchema.optional(),
  codeConfig: CodeStepConfigSchema.optional(),
  transformConfig: TransformStepConfigSchema.optional(),
  conditionConfig: ConditionStepConfigSchema.optional(),
  waitConfig: WaitStepConfigSchema.optional(),
  
}).refine(
  (step) => {
    // Validate that the correct config is present for the action type
    switch (step.actionType) {
      case "call_integration":
        return step.integrationConfig !== undefined;
      case "execute_code":
        return step.codeConfig !== undefined;
      case "transform":
        return step.transformConfig !== undefined;
      case "condition":
        return step.conditionConfig !== undefined;
      case "wait":
        return step.waitConfig !== undefined;
      default:
        return false;
    }
  },
  {
    message: "Step must have the corresponding configuration for its actionType",
  }
).describe("Workflow step definition - execution-ready with mandatory timeout and retryPolicy");

export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

// =============================================================================
// TRIGGER SCHEMA
// =============================================================================

export const TriggerTypeSchema = z.enum([
  "manual",
  "schedule",
  "webhook",
  "event",
]).describe("Type of trigger that starts the workflow");

export type TriggerType = z.infer<typeof TriggerTypeSchema>;

export const TriggerConfigSchema = z.object({
  id: z.string().min(1),
  type: TriggerTypeSchema,
  
  // Schedule trigger config
  cronExpression: z.string()
    .regex(/^(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)$/)
    .optional()
    .describe("Cron expression for schedule triggers (e.g., '0 9 * * *' for 9am daily)"),
  
  // Webhook trigger config
  webhookPath: z.string()
    .regex(/^\/[a-z0-9\-\/]*$/)
    .optional()
    .describe("Webhook path (e.g., '/webhook/my-agent')"),
  
  // Event trigger config
  eventPattern: z.string()
    .optional()
    .describe("Event pattern to match"),
    
}).refine(
  (trigger) => {
    if (trigger.type === "schedule") return trigger.cronExpression !== undefined;
    if (trigger.type === "webhook") return trigger.webhookPath !== undefined;
    return true;
  },
  { message: "Trigger must have required configuration for its type" }
);

export type TriggerConfig = z.infer<typeof TriggerConfigSchema>;

// =============================================================================
// COMPLETE WORKFLOW DEFINITION SCHEMA
// =============================================================================

export const ErrorHandlingConfigSchema = z.object({
  onStepFailure: z.enum(["abort", "continue", "skip_to_fallback"]).default("abort"),
  fallbackStepId: z.string().optional(),
  notifyOnFailure: z.boolean().default(true),
  notificationChannel: z.string().optional(),
});

export type ErrorHandlingConfig = z.infer<typeof ErrorHandlingConfigSchema>;

export const WorkflowDefinitionSchema = z.object({
  /**
   * Unique workflow identifier
   */
  id: z.string().uuid(),
  
  /**
   * Workflow name
   */
  name: z.string().min(1).max(100),
  
  /**
   * Detailed description
   */
  description: z.string().min(1).max(1000),
  
  /**
   * Semantic version
   */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  
  /**
   * Entry triggers
   */
  triggers: z.array(TriggerConfigSchema).min(1),
  
  /**
   * Workflow steps (DAG)
   */
  steps: z.array(WorkflowStepSchema).min(1),
  
  /**
   * Error handling configuration
   */
  errorHandling: ErrorHandlingConfigSchema,
  
  /**
   * Metadata
   */
  createdAt: z.string().datetime().or(z.date()),
  updatedAt: z.string().datetime().or(z.date()),
});

export type WorkflowDefinition = z.infer<typeof WorkflowDefinitionSchema>;

// =============================================================================
// EXECUTION INPUT SCHEMA
// =============================================================================

export const ExecutionInputSchema = z.object({
  workflowId: z.string().uuid(),
  triggerId: z.string(),
  input: z.record(z.unknown()).default({}),
  credentials: z.record(z.record(z.string().optional())),
});

export type ExecutionInput = z.infer<typeof ExecutionInputSchema>;

// =============================================================================
// VALIDATION ERROR TYPES
// =============================================================================

export interface StepValidationError {
  stepId: string;
  stepName: string;
  field: string;
  message: string;
  expectedType?: string;
  receivedValue?: unknown;
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: StepValidationError[];
  warnings: string[];
}
