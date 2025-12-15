/**
 * Safe Expression Evaluator
 * 
 * Evaluates simple expressions (conditions, transforms) without using
 * eval() or Function(). Uses a safe expression parser.
 */

import { createLogger } from "@/lib/utils/logger";

const log = createLogger("expression-evaluator");

/**
 * Supported operators for safe evaluation
 */
const OPERATORS = {
  // Comparison
  "==": (a: unknown, b: unknown) => a == b,
  "===": (a: unknown, b: unknown) => a === b,
  "!=": (a: unknown, b: unknown) => a != b,
  "!==": (a: unknown, b: unknown) => a !== b,
  "<": (a: number, b: number) => a < b,
  "<=": (a: number, b: number) => a <= b,
  ">": (a: number, b: number) => a > b,
  ">=": (a: number, b: number) => a >= b,
  
  // Logical
  "&&": (a: unknown, b: unknown) => a && b,
  "||": (a: unknown, b: unknown) => a || b,
  
  // Arithmetic
  "+": (a: number, b: number) => a + b,
  "-": (a: number, b: number) => a - b,
  "*": (a: number, b: number) => a * b,
  "/": (a: number, b: number) => a / b,
  "%": (a: number, b: number) => a % b,
} as const;

/**
 * Get a nested property from an object using dot notation
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    
    // Handle array index notation like "items[0]"
    const match = part.match(/^(\w+)\[(\d+)\]$/);
    if (match) {
      const [, key, index] = match;
      current = (current as Record<string, unknown>)[key];
      if (Array.isArray(current)) {
        current = current[parseInt(index, 10)];
      } else {
        return undefined;
      }
    } else {
      current = (current as Record<string, unknown>)[part];
    }
  }
  
  return current;
}

/**
 * Parse and evaluate a simple condition expression
 * 
 * Supports:
 * - Variable references: {{variableName}}
 * - Dot notation: {{step1.output.value}}
 * - Comparisons: ==, ===, !=, !==, <, <=, >, >=
 * - Logical operators: &&, ||
 * - Literals: strings, numbers, booleans, null
 */
export function evaluateCondition(
  expression: string,
  context: Record<string, unknown>
): boolean {
  try {
    const result = evaluateExpression(expression, context);
    return Boolean(result);
  } catch (error) {
    log.warn("Condition evaluation failed", {
      expression,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return false;
  }
}

/**
 * Evaluate a simple expression and return the result
 */
export function evaluateExpression(
  expression: string,
  context: Record<string, unknown>
): unknown {
  const trimmed = expression.trim();
  
  // Handle empty expressions
  if (!trimmed) {
    return undefined;
  }
  
  // Handle template literals: {{variableName}}
  if (trimmed.startsWith("{{") && trimmed.endsWith("}}")) {
    const path = trimmed.slice(2, -2).trim();
    return getNestedValue(context, path);
  }
  
  // Handle boolean literals
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (trimmed === "undefined") return undefined;
  
  // Handle number literals
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed);
  }
  
  // Handle string literals (quoted)
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  
  // Try to parse as binary expression
  return parseBinaryExpression(trimmed, context);
}

/**
 * Parse binary expressions like "a > b" or "x == y"
 */
function parseBinaryExpression(
  expression: string,
  context: Record<string, unknown>
): unknown {
  // Find operator (order matters - longer operators first)
  const operatorOrder = ["===", "!==", "==", "!=", "<=", ">=", "&&", "||", "<", ">", "+", "-", "*", "/", "%"];
  
  for (const op of operatorOrder) {
    // Find the operator not inside template literals
    const index = findOperatorIndex(expression, op);
    
    if (index !== -1) {
      const left = expression.slice(0, index).trim();
      const right = expression.slice(index + op.length).trim();
      
      const leftValue = evaluateExpression(left, context);
      const rightValue = evaluateExpression(right, context);
      
      const operatorFn = OPERATORS[op as keyof typeof OPERATORS];
      return operatorFn(leftValue as never, rightValue as never);
    }
  }
  
  // No binary operator found, try as simple variable reference
  const value = getNestedValue(context, expression);
  if (value !== undefined) {
    return value;
  }
  
  // Return the expression as-is (might be a string literal without quotes)
  return expression;
}

/**
 * Find operator index, avoiding operators inside template literals
 */
function findOperatorIndex(expression: string, operator: string): number {
  let depth = 0;
  
  for (let i = 0; i < expression.length - operator.length + 1; i++) {
    if (expression[i] === "{" && expression[i + 1] === "{") {
      depth++;
      i++; // Skip next char
    } else if (expression[i] === "}" && expression[i + 1] === "}") {
      depth--;
      i++; // Skip next char
    } else if (depth === 0 && expression.slice(i, i + operator.length) === operator) {
      return i;
    }
  }
  
  return -1;
}

/**
 * Perform simple string interpolation
 * Replaces {{variable}} with values from context
 */
export function interpolateString(
  template: string,
  context: Record<string, unknown>
): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const value = getNestedValue(context, path.trim());
    if (value === undefined || value === null) {
      return "";
    }
    if (typeof value === "object") {
      return JSON.stringify(value);
    }
    return String(value);
  });
}

/**
 * Validate that an expression is safe to evaluate
 */
export function validateExpression(expression: string): { valid: boolean; error?: string } {
  // Check for dangerous patterns
  const dangerous = [
    /\beval\s*\(/,
    /\bFunction\s*\(/,
    /\bimport\s*\(/,
    /\brequire\s*\(/,
    /\bprocess\b/,
    /\b__proto__\b/,
    /\bconstructor\b/,
    /\bprototype\b/,
  ];
  
  for (const pattern of dangerous) {
    if (pattern.test(expression)) {
      return {
        valid: false,
        error: `Dangerous pattern detected: ${pattern.source}`,
      };
    }
  }
  
  // Check for balanced braces
  let braceCount = 0;
  for (const char of expression) {
    if (char === "{") braceCount++;
    if (char === "}") braceCount--;
    if (braceCount < 0) {
      return { valid: false, error: "Unbalanced braces" };
    }
  }
  
  if (braceCount !== 0) {
    return { valid: false, error: "Unbalanced braces" };
  }
  
  return { valid: true };
}
