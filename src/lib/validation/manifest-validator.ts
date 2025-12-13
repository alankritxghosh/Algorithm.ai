/**
 * Manifest Validation Middleware
 * 
 * Validates LLM-generated workflow definitions against the Integration Registry.
 * Prevents runtime crashes from hallucinated or malformed actions.
 */

import { z, ZodError, ZodIssue } from "zod";
import { 
  INTEGRATION_REGISTRY, 
  getRegistryEntry, 
  isValidAction,
  type IntegrationRegistryEntry,
} from "@/config/registry";
import {
  WorkflowDefinitionSchema,
  WorkflowStepSchema,
  type WorkflowStep,
  type WorkflowDefinition,
  type StepValidationError,
  type ManifestValidationResult,
  type IntegrationAction,
} from "@/schemas/manifest";

// =============================================================================
// VALIDATION ERROR CLASS
// =============================================================================

/**
 * Custom error class for manifest validation failures
 * Provides detailed information for LLM self-correction
 */
export class ManifestValidationError extends Error {
  public readonly errors: StepValidationError[];
  public readonly warnings: string[];
  public readonly rawManifest: unknown;
  
  constructor(
    message: string,
    errors: StepValidationError[],
    warnings: string[] = [],
    rawManifest?: unknown
  ) {
    super(message);
    this.name = "ManifestValidationError";
    this.errors = errors;
    this.warnings = warnings;
    this.rawManifest = rawManifest;
  }
  
  /**
   * Generate a detailed error report for LLM self-correction
   */
  toDetailedReport(): string {
    const lines: string[] = [
      "=== MANIFEST VALIDATION FAILED ===",
      "",
      `Total Errors: ${this.errors.length}`,
      "",
    ];
    
    if (this.errors.length > 0) {
      lines.push("ERRORS:");
      for (const err of this.errors) {
        lines.push(`  Step "${err.stepId}" (${err.stepName}):`);
        lines.push(`    Field: ${err.field}`);
        lines.push(`    Error: ${err.message}`);
        if (err.expectedType) {
          lines.push(`    Expected: ${err.expectedType}`);
        }
        if (err.receivedValue !== undefined) {
          lines.push(`    Received: ${JSON.stringify(err.receivedValue)}`);
        }
        lines.push("");
      }
    }
    
    if (this.warnings.length > 0) {
      lines.push("WARNINGS:");
      for (const warning of this.warnings) {
        lines.push(`  - ${warning}`);
      }
      lines.push("");
    }
    
    lines.push("=== END VALIDATION REPORT ===");
    
    return lines.join("\n");
  }
  
  /**
   * Generate JSON-formatted error for API responses
   */
  toJSON(): Record<string, unknown> {
    return {
      error: "ManifestValidationError",
      message: this.message,
      errors: this.errors,
      warnings: this.warnings,
      errorCount: this.errors.length,
      warningCount: this.warnings.length,
    };
  }
}

// =============================================================================
// VALIDATION FUNCTIONS
// =============================================================================

/**
 * Validate a complete workflow definition against all schemas and registry
 * 
 * @param manifest - The raw manifest/workflow definition from the LLM
 * @returns Validated WorkflowDefinition
 * @throws ManifestValidationError with detailed error list
 */
export function validateManifestAgainstRegistry(
  manifest: unknown
): WorkflowDefinition {
  const errors: StepValidationError[] = [];
  const warnings: string[] = [];
  
  // Step 1: Basic schema validation
  let parsedManifest: WorkflowDefinition;
  
  try {
    parsedManifest = WorkflowDefinitionSchema.parse(manifest);
  } catch (err) {
    if (err instanceof ZodError) {
      // Convert Zod errors to our format
      const zodErrors = convertZodErrors(err);
      throw new ManifestValidationError(
        "Workflow definition failed schema validation",
        zodErrors,
        [],
        manifest
      );
    }
    throw err;
  }
  
  // Step 2: Validate each step against the registry
  for (const step of parsedManifest.steps) {
    const stepErrors = validateStep(step);
    errors.push(...stepErrors.errors);
    warnings.push(...stepErrors.warnings);
  }
  
  // Step 3: Validate step dependencies
  const depErrors = validateDependencies(parsedManifest.steps);
  errors.push(...depErrors);
  
  // Step 4: Validate no circular dependencies
  const cycleError = detectCycles(parsedManifest.steps);
  if (cycleError) {
    errors.push({
      stepId: "workflow",
      stepName: "Workflow Structure",
      field: "dependencies",
      message: cycleError,
    });
  }
  
  // If there are errors, throw
  if (errors.length > 0) {
    throw new ManifestValidationError(
      `Validation failed with ${errors.length} error(s)`,
      errors,
      warnings,
      manifest
    );
  }
  
  // Log warnings if any
  if (warnings.length > 0) {
    console.warn("[Validator] Warnings:", warnings);
  }
  
  return parsedManifest;
}

/**
 * Validate a single workflow step
 */
function validateStep(step: WorkflowStep): { errors: StepValidationError[]; warnings: string[] } {
  const errors: StepValidationError[] = [];
  const warnings: string[] = [];
  
  // Validate based on action type
  if (step.actionType === "call_integration") {
    if (!step.integrationConfig) {
      errors.push({
        stepId: step.id,
        stepName: step.name,
        field: "integrationConfig",
        message: "Integration step is missing integrationConfig",
      });
      return { errors, warnings };
    }
    
    const { action, params } = step.integrationConfig;
    
    // Check if action exists in registry
    if (!isValidAction(action)) {
      errors.push({
        stepId: step.id,
        stepName: step.name,
        field: "integrationConfig.action",
        message: `Unknown action "${action}". This action is not in the Integration Registry.`,
        expectedType: `One of: ${Object.keys(INTEGRATION_REGISTRY).join(", ")}`,
        receivedValue: action,
      });
      return { errors, warnings };
    }
    
    // Get registry entry and validate params
    const registryEntry = getRegistryEntry(action);
    if (registryEntry) {
      const paramErrors = validateParams(step, registryEntry, params);
      errors.push(...paramErrors);
    }
  }
  
  // Validate retry policy is present and valid
  if (!step.retryPolicy) {
    errors.push({
      stepId: step.id,
      stepName: step.name,
      field: "retryPolicy",
      message: "Step is missing required retryPolicy",
    });
  } else {
    if (step.retryPolicy.maxAttempts < 1) {
      errors.push({
        stepId: step.id,
        stepName: step.name,
        field: "retryPolicy.maxAttempts",
        message: "maxAttempts must be at least 1",
        receivedValue: step.retryPolicy.maxAttempts,
      });
    }
  }
  
  // Validate timeout is present
  if (!step.timeout) {
    errors.push({
      stepId: step.id,
      stepName: step.name,
      field: "timeout",
      message: "Step is missing required timeout",
    });
  }
  
  // Check for recommended practices
  if (step.criticality === "critical" && step.retryPolicy?.maxAttempts < 3) {
    warnings.push(
      `Step "${step.id}" is marked as critical but has only ${step.retryPolicy?.maxAttempts} retry attempts. Consider increasing to 5.`
    );
  }
  
  return { errors, warnings };
}

/**
 * Validate step parameters against the registry schema
 */
function validateParams(
  step: WorkflowStep,
  registryEntry: IntegrationRegistryEntry,
  params: Record<string, unknown>
): StepValidationError[] {
  const errors: StepValidationError[] = [];
  
  // Resolve step references in params before validation
  const resolvedParams = resolveStepReferences(params);
  
  try {
    // Validate against the registry's param schema
    registryEntry.paramsSchema.parse(resolvedParams);
  } catch (err) {
    if (err instanceof ZodError) {
      for (const issue of err.issues) {
        errors.push({
          stepId: step.id,
          stepName: step.name,
          field: `integrationConfig.params.${issue.path.join(".")}`,
          message: issue.message,
          expectedType: getExpectedType(issue),
          receivedValue: getValueAtPath(params, issue.path),
        });
      }
    } else {
      errors.push({
        stepId: step.id,
        stepName: step.name,
        field: "integrationConfig.params",
        message: `Parameter validation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }
  
  return errors;
}

/**
 * Validate that all step dependencies reference existing steps
 */
function validateDependencies(steps: WorkflowStep[]): StepValidationError[] {
  const errors: StepValidationError[] = [];
  const stepIds = new Set(steps.map(s => s.id));
  
  for (const step of steps) {
    for (const depId of step.dependencies) {
      if (!stepIds.has(depId)) {
        errors.push({
          stepId: step.id,
          stepName: step.name,
          field: "dependencies",
          message: `Step depends on non-existent step "${depId}"`,
          receivedValue: depId,
        });
      }
    }
  }
  
  return errors;
}

/**
 * Detect circular dependencies in the step graph
 */
function detectCycles(steps: WorkflowStep[]): string | null {
  const stepMap = new Map(steps.map(s => [s.id, s]));
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  
  function dfs(stepId: string, path: string[]): string | null {
    if (recursionStack.has(stepId)) {
      const cycleStart = path.indexOf(stepId);
      const cycle = [...path.slice(cycleStart), stepId];
      return `Circular dependency detected: ${cycle.join(" -> ")}`;
    }
    
    if (visited.has(stepId)) {
      return null;
    }
    
    visited.add(stepId);
    recursionStack.add(stepId);
    
    const step = stepMap.get(stepId);
    if (step) {
      for (const depId of step.dependencies) {
        const result = dfs(depId, [...path, stepId]);
        if (result) return result;
      }
    }
    
    recursionStack.delete(stepId);
    return null;
  }
  
  for (const step of steps) {
    const result = dfs(step.id, []);
    if (result) return result;
  }
  
  return null;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Convert Zod errors to our StepValidationError format
 */
function convertZodErrors(zodError: ZodError): StepValidationError[] {
  return zodError.issues.map(issue => {
    // Try to extract step info from path
    const pathStr = issue.path.join(".");
    const stepMatch = pathStr.match(/steps\.(\d+)/);
    const stepIndex = stepMatch ? parseInt(stepMatch[1], 10) : -1;
    
    return {
      stepId: stepIndex >= 0 ? `step-${stepIndex}` : "unknown",
      stepName: stepIndex >= 0 ? `Step at index ${stepIndex}` : "Unknown",
      field: pathStr,
      message: issue.message,
      expectedType: getExpectedType(issue),
    };
  });
}

/**
 * Get expected type description from Zod issue
 */
function getExpectedType(issue: ZodIssue): string | undefined {
  if (issue.code === "invalid_type") {
    return `Expected ${(issue as z.ZodInvalidTypeIssue).expected}, received ${(issue as z.ZodInvalidTypeIssue).received}`;
  }
  if (issue.code === "invalid_enum_value") {
    return `Expected one of: ${(issue as z.ZodInvalidEnumValueIssue).options.join(", ")}`;
  }
  return undefined;
}

/**
 * Get value at a given path in an object
 */
function getValueAtPath(obj: Record<string, unknown>, path: (string | number)[]): unknown {
  let current: unknown = obj;
  
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  
  return current;
}

/**
 * Resolve step references in params (e.g., "${step-1.output}")
 * For validation, we replace references with placeholder values
 */
function resolveStepReferences(params: Record<string, unknown>): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};
  
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.startsWith("${") && value.endsWith("}")) {
      // This is a step reference - skip validation for this field
      // as it will be resolved at runtime
      resolved[key] = "__STEP_REFERENCE__";
    } else if (typeof value === "object" && value !== null) {
      resolved[key] = resolveStepReferences(value as Record<string, unknown>);
    } else {
      resolved[key] = value;
    }
  }
  
  return resolved;
}

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Quick validation check without throwing
 */
export function isValidManifest(manifest: unknown): ManifestValidationResult {
  try {
    validateManifestAgainstRegistry(manifest);
    return { valid: true, errors: [], warnings: [] };
  } catch (err) {
    if (err instanceof ManifestValidationError) {
      return { valid: false, errors: err.errors, warnings: err.warnings };
    }
    return {
      valid: false,
      errors: [{
        stepId: "unknown",
        stepName: "Unknown",
        field: "manifest",
        message: err instanceof Error ? err.message : "Unknown validation error",
      }],
      warnings: [],
    };
  }
}

/**
 * Validate and provide suggestions for fixing
 */
export function validateWithSuggestions(manifest: unknown): {
  valid: boolean;
  validated?: WorkflowDefinition;
  errors?: StepValidationError[];
  suggestions?: string[];
} {
  try {
    const validated = validateManifestAgainstRegistry(manifest);
    return { valid: true, validated };
  } catch (err) {
    if (err instanceof ManifestValidationError) {
      const suggestions = generateSuggestions(err.errors);
      return {
        valid: false,
        errors: err.errors,
        suggestions,
      };
    }
    throw err;
  }
}

/**
 * Generate fix suggestions for common errors
 */
function generateSuggestions(errors: StepValidationError[]): string[] {
  const suggestions: string[] = [];
  
  for (const error of errors) {
    if (error.message.includes("Unknown action")) {
      suggestions.push(
        `Replace "${error.receivedValue}" with a valid action from: ${Object.keys(INTEGRATION_REGISTRY).join(", ")}`
      );
    }
    
    if (error.field === "retryPolicy") {
      suggestions.push(
        `Add retryPolicy to step "${error.stepId}": { maxAttempts: 3, backoffCoefficient: 2.0, initialIntervalMs: 1000, maxIntervalMs: 60000 }`
      );
    }
    
    if (error.field === "timeout") {
      suggestions.push(
        `Add timeout to step "${error.stepId}": "30s" (or "5m", "1h" depending on operation)`
      );
    }
  }
  
  return suggestions;
}

/**
 * Pre-validate a single step (useful for streaming validation)
 */
export function validateSingleStep(step: unknown): StepValidationError[] {
  try {
    const parsed = WorkflowStepSchema.parse(step);
    const result = validateStep(parsed);
    return result.errors;
  } catch (err) {
    if (err instanceof ZodError) {
      return convertZodErrors(err);
    }
    return [{
      stepId: "unknown",
      stepName: "Unknown",
      field: "step",
      message: err instanceof Error ? err.message : "Validation failed",
    }];
  }
}
