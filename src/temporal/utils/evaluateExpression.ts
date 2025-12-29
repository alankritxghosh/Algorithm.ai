/**
 * Deterministic Expression Evaluator for Temporal Workflows
 * 
 * Uses expression-eval package for safe, deterministic expression evaluation.
 * Fails fast on invalid expressions - no silent fallbacks.
 * 
 * This is used in workflow condition evaluation and must be deterministic.
 */

import * as expressionEval from "expression-eval";
import { ApplicationFailure } from "@temporalio/workflow";
import type { StepOutputMap } from "@/types/workflow";

const log = console; // Use console in workflows (logger not available)

/**
 * Evaluate a condition expression in a workflow
 * 
 * @param expression - The expression to evaluate (e.g., "step1.output.count > 10")
 * @param outputs - Map of step outputs available for reference
 * @returns Boolean result of the expression
 * @throws ApplicationFailure.nonRetryable if expression is invalid
 */
export function evaluateCondition(
  expression: string,
  outputs: StepOutputMap
): boolean {
  try {
    const result = evaluateExpression(expression, outputs);
    return Boolean(result);
  } catch (error) {
    // Fail fast - no silent fallback
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    log.error("[Workflow] Condition evaluation failed", {
      expression,
      error: errorMessage,
      availableOutputs: Object.keys(outputs),
    });
    
    throw ApplicationFailure.nonRetryable(
      `Condition evaluation failed: ${errorMessage}. Expression: "${expression}". ` +
      `Available outputs: ${Object.keys(outputs).join(", ")}`,
      "EXPRESSION_EVAL_ERROR",
      {
        expression,
        error: errorMessage,
        availableOutputs: Object.keys(outputs),
      }
    );
  }
}

/**
 * Evaluate an expression and return its result
 * 
 * @param expression - The expression to evaluate
 * @param context - Context object with variables available in the expression
 * @returns The evaluated result
 * @throws ApplicationFailure.nonRetryable if expression is invalid
 */
export function evaluateExpression(
  expression: string,
  context: Record<string, unknown>
): unknown {
  // Validate expression is not empty
  const trimmed = expression.trim();
  if (!trimmed) {
    throw ApplicationFailure.nonRetryable(
      "Expression is empty",
      "EMPTY_EXPRESSION",
      { expression }
    );
  }

  // Prepare context for expression-eval
  // expression-eval expects variables to be directly accessible
  // We'll create a safe context object
  const safeContext: Record<string, unknown> = {};
  
  // Copy context values, ensuring they're JSON-serializable
  for (const [key, value] of Object.entries(context)) {
    // Only include primitive values and plain objects/arrays
    if (
      value === null ||
      value === undefined ||
      typeof value === "boolean" ||
      typeof value === "number" ||
      typeof value === "string" ||
      (typeof value === "object" && !(value instanceof Date) && !(value instanceof RegExp))
    ) {
      safeContext[key] = value;
    } else {
      // Convert complex types to JSON string
      try {
        safeContext[key] = JSON.parse(JSON.stringify(value));
      } catch {
        // Skip non-serializable values
        log.warn(`[Workflow] Skipping non-serializable context key: ${key}`);
      }
    }
  }

  try {
    // Parse the expression AST
    const ast = expressionEval.parse(trimmed);
    
    // Evaluate the AST with the context
    // expression-eval exports 'eval' not 'evaluate'
    const result = (expressionEval as any).eval(ast, safeContext);
    
    return result;
  } catch (parseError) {
    // Parse error - expression syntax is invalid
    const errorMessage = parseError instanceof Error ? parseError.message : String(parseError);
    
    log.error("[Workflow] Expression parse error", {
      expression: trimmed,
      error: errorMessage,
      contextKeys: Object.keys(safeContext),
    });
    
    throw ApplicationFailure.nonRetryable(
      `Expression parse error: ${errorMessage}. Expression: "${trimmed}". ` +
      `Available variables: ${Object.keys(safeContext).join(", ")}`,
      "EXPRESSION_PARSE_ERROR",
      {
        expression: trimmed,
        error: errorMessage,
        availableVariables: Object.keys(safeContext),
      }
    );
  }
}

/**
 * Validate that an expression is safe to evaluate
 * 
 * @param expression - The expression to validate
 * @returns Validation result with error message if invalid
 */
export function validateExpression(expression: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = expression.trim();
  
  if (!trimmed) {
    return { valid: false, error: "Expression is empty" };
  }

  try {
    // Try to parse the expression
    expressionEval.parse(trimmed);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Invalid expression syntax",
    };
  }
}

