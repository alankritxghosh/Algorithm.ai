/**
 * Workflow Types for Temporal.io Dynamic Executor
 * 
 * These types define the structure of workflow definitions that can be
 * executed by the Temporal dynamic workflow engine.
 */

import { z } from "zod";
import type { IntegrationType, CredentialData, ProjectManifest } from "@/lib/types/agent-schema";

// =============================================================================
// WORKFLOW STEP TYPES
// =============================================================================

/**
 * Supported step action types
 */
export type StepActionType = 
  | "call_integration"      // Call an external integration (Slack, Gmail, etc.)
  | "execute_code"          // Execute custom generated code
  | "transform"             // Transform data between steps
  | "condition"             // Conditional branching
  | "parallel_gateway"      // Fan-out for parallel execution
  | "aggregate";            // Aggregate results from parallel branches

/**
 * Status of a workflow step during execution
 */
export type StepExecutionStatus = 
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

/**
 * Configuration for integration-type steps
 */
export interface IntegrationStepConfig {
  integrationType: IntegrationType;
  action: string;
  params: Record<string, unknown>;
}

/**
 * Configuration for code execution steps
 */
export interface CodeExecutionConfig {
  codeBlockId: string;
  runtime: "typescript" | "javascript";
  timeout?: number;
}

/**
 * Configuration for conditional steps
 */
export interface ConditionConfig {
  expression: string;
  trueBranch: string[];   // Step IDs to execute if true
  falseBranch: string[];  // Step IDs to execute if false
}

/**
 * Configuration for transform steps
 */
export interface TransformConfig {
  inputMapping: Record<string, string>;  // Maps input keys to step outputs
  transformExpression?: string;          // Optional JS expression for transformation
}

/**
 * A single step in the workflow DAG
 * 
 * 🔴 DURABILITY PATCH: retryPolicy is now MANDATORY
 * Every step MUST have a retry policy for durable execution.
 */
export interface WorkflowStep {
  id: string;
  name: string;
  description?: string;
  actionType: StepActionType;
  dependencies: string[];         // IDs of steps this step depends on
  timeout: number;                // Timeout in seconds
  
  // 🔴 FIXED: Removed '?' - This is now MANDATORY for durability
  retryPolicy: RetryPolicy;
  
  // Type-specific configurations (only one should be present)
  integrationConfig?: IntegrationStepConfig;
  codeConfig?: CodeExecutionConfig;
  conditionConfig?: ConditionConfig;
  transformConfig?: TransformConfig;
}

/**
 * Retry policy for failed steps
 */
export interface RetryPolicy {
  maximumAttempts: number;
  initialInterval: number;      // in milliseconds
  maximumInterval: number;      // in milliseconds
  backoffCoefficient: number;
}

// =============================================================================
// WORKFLOW DEFINITION
// =============================================================================

/**
 * Trigger configuration for workflow activation
 */
export interface TriggerConfig {
  id: string;
  type: "manual" | "schedule" | "webhook" | "event";
  condition?: string;
  cronExpression?: string;      // For schedule triggers
  webhookPath?: string;         // For webhook triggers
  eventPattern?: string;        // For event triggers
}

/**
 * Error handling configuration
 */
export interface ErrorHandlingConfig {
  onStepFailure: "abort" | "continue" | "retry";
  maxWorkflowRetries: number;
  fallbackStepId?: string;
  notifyOnFailure: boolean;
}

/**
 * Monitoring and observability configuration
 */
export interface MonitoringConfig {
  enabled: boolean;
  logLevel: "debug" | "info" | "warn" | "error";
  metricsEnabled: boolean;
  traceEnabled: boolean;
}

/**
 * Complete workflow definition
 */
export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  
  // Entry points
  triggers: TriggerConfig[];
  
  // DAG structure
  steps: WorkflowStep[];
  
  // Configuration
  errorHandling: ErrorHandlingConfig;
  monitoring: MonitoringConfig;
  
  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

// =============================================================================
// EXECUTION TYPES
// =============================================================================

/**
 * Input for starting a workflow execution
 */
export interface WorkflowExecutionInput {
  manifest: ProjectManifest;
  workflowDefinition: WorkflowDefinition;
  credentials: Record<string, CredentialData>;  // Keyed by integration type
  initialInput: Record<string, unknown>;
  executionId?: string;
  agentId?: string;  // The agent ID (maps to agents table)
  buildId?: string;  // The build ID (maps to builds table where code is stored)
  userId?: string;  // User ID for authorization (required for Supabase RLS)
  executionMode?: "LIVE" | "SIMULATION_NO_CREDENTIALS";  // Execution mode
}

/**
 * Output of a single step execution
 */
export interface StepExecutionResult {
  stepId: string;
  status: StepExecutionStatus;
  output: unknown;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
  retryCount: number;
}

/**
 * State maintained during workflow execution
 */
export interface WorkflowExecutionState {
  workflowId: string;
  executionId: string;
  status: "running" | "completed" | "failed" | "cancelled";
  stepResults: Record<string, StepExecutionResult>;
  currentSteps: string[];
  completedSteps: string[];
  failedSteps: string[];
  startedAt: Date;
  completedAt?: Date;
}

/**
 * Final output of a workflow execution
 */
export interface WorkflowExecutionOutput {
  success: boolean;
  executionId: string;
  workflowId: string;
  state: WorkflowExecutionState;
  finalOutput: unknown;
  error?: string;
  durationMs: number;
}

// =============================================================================
// ZOD SCHEMAS FOR VALIDATION
// =============================================================================

export const RetryPolicySchema = z.object({
  maximumAttempts: z.number().min(1).max(10).default(3),
  initialInterval: z.number().min(100).default(1000),
  maximumInterval: z.number().min(1000).default(60000),
  backoffCoefficient: z.number().min(1).max(10).default(2),
});

export const IntegrationStepConfigSchema = z.object({
  integrationType: z.enum([
    "openai", "anthropic", "gemini", "slack", 
    "gmail", "notion", "google_sheets", "custom_http"
  ]),
  action: z.string().min(1),
  params: z.record(z.unknown()),
});

export const CodeExecutionConfigSchema = z.object({
  codeBlockId: z.string().uuid(),
  runtime: z.enum(["typescript", "javascript"]).default("typescript"),
  timeout: z.number().min(1000).max(300000).optional(),
});

export const ConditionConfigSchema = z.object({
  expression: z.string().min(1),
  trueBranch: z.array(z.string()),
  falseBranch: z.array(z.string()),
});

export const TransformConfigSchema = z.object({
  inputMapping: z.record(z.string()),
  transformExpression: z.string().optional(),
});

export const WorkflowStepSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  actionType: z.enum([
    "call_integration", "execute_code", "transform", 
    "condition", "parallel_gateway", "aggregate"
  ]),
  dependencies: z.array(z.string()).default([]),
  timeout: z.number().min(1).max(3600).default(30),
  
  // 🔴 FIXED: Strictly required - removed .optional()
  // Every step MUST have a retry policy for durable execution
  retryPolicy: RetryPolicySchema,
  
  integrationConfig: IntegrationStepConfigSchema.optional(),
  codeConfig: CodeExecutionConfigSchema.optional(),
  conditionConfig: ConditionConfigSchema.optional(),
  transformConfig: TransformConfigSchema.optional(),
});

export const TriggerConfigSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["manual", "schedule", "webhook", "event"]),
  condition: z.string().optional(),
  cronExpression: z.string().optional(),
  webhookPath: z.string().optional(),
  eventPattern: z.string().optional(),
});

export const ErrorHandlingConfigSchema = z.object({
  onStepFailure: z.enum(["abort", "continue", "retry"]).default("abort"),
  maxWorkflowRetries: z.number().min(0).max(5).default(1),
  fallbackStepId: z.string().optional(),
  notifyOnFailure: z.boolean().default(true),
});

export const MonitoringConfigSchema = z.object({
  enabled: z.boolean().default(true),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
  metricsEnabled: z.boolean().default(true),
  traceEnabled: z.boolean().default(true),
});

export const WorkflowDefinitionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  triggers: z.array(TriggerConfigSchema).min(1),
  steps: z.array(WorkflowStepSchema).min(1),
  errorHandling: ErrorHandlingConfigSchema,
  monitoring: MonitoringConfigSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const WorkflowExecutionInputSchema = z.object({
  manifest: z.object({
    goal: z.string().min(1),
    target_audience: z.string().default(""),
    integrations: z.array(z.string()).default([]),
    triggers: z.array(z.string()).default([]),
    required_capabilities: z.array(z.string()).default([]),
    type: z.enum(["chat", "automation"]).default("automation"),
  }),
  workflowDefinition: WorkflowDefinitionSchema,
  credentials: z.record(z.record(z.string().optional())),
  initialInput: z.record(z.unknown()),
  executionId: z.string().uuid().optional(),
  agentId: z.string().uuid().optional(),
  buildId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
});

// =============================================================================
// TYPE GUARDS
// =============================================================================

export function isIntegrationStep(step: WorkflowStep): step is WorkflowStep & { integrationConfig: IntegrationStepConfig } {
  return step.actionType === "call_integration" && step.integrationConfig !== undefined;
}

export function isCodeExecutionStep(step: WorkflowStep): step is WorkflowStep & { codeConfig: CodeExecutionConfig } {
  return step.actionType === "execute_code" && step.codeConfig !== undefined;
}

export function isConditionStep(step: WorkflowStep): step is WorkflowStep & { conditionConfig: ConditionConfig } {
  return step.actionType === "condition" && step.conditionConfig !== undefined;
}

export function isTransformStep(step: WorkflowStep): step is WorkflowStep & { transformConfig: TransformConfig } {
  return step.actionType === "transform" && step.transformConfig !== undefined;
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

/**
 * Map of step ID to its execution output
 */
export type StepOutputMap = Record<string, unknown>;

/**
 * Activity input for integration execution
 */
export interface IntegrationActivityInput {
  executionMode?: "LIVE" | "SIMULATION_NO_CREDENTIALS";  // Execution mode for logging
  step: WorkflowStep;
  credentials: CredentialData;
  input: Record<string, unknown>;
  previousOutputs: StepOutputMap;
}

/**
 * Activity result from integration execution
 */
export interface IntegrationActivityResult {
  success: boolean;
  stepId: string;
  output: unknown;
  error?: string;
  /** Human-friendly status message */
  message?: string;
  durationMs: number;
}
