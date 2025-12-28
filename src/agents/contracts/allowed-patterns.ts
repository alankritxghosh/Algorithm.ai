/**
 * Allowed AST Patterns
 * 
 * Whitelist of allowed AST patterns for generated agent code.
 * Code that violates these patterns will be rejected.
 */

import type { Node } from "ts-morph";

/**
 * Check if a node is an allowed import
 */
export function isAllowedImport(node: Node): boolean {
  // Only allow imports from specific packages
  const allowedImports = [
    // Standard libraries
    "console",
    // Integration SDKs (to be defined)
    "@/lib/integrations",
  ];

  // This is a placeholder - actual implementation would check the import source
  return true; // For now, allow all imports (will be restricted later)
}

/**
 * Check if a node is a forbidden pattern
 */
export function isForbiddenPattern(node: Node): boolean {
  const forbiddenPatterns = [
    // Dynamic code execution
    "eval",
    "Function",
    "new Function",
    
    // Dynamic imports
    "import(",
    "require(",
    
    // Filesystem access
    "fs.",
    "readFile",
    "writeFile",
    
    // Process access
    "process.env",
    "process.exit",
    
    // Network (outside allowed integrations)
    "fetch", // Will be allowed through SDK only
    "http.",
    "https.",
    
    // Child processes
    "child_process",
    "exec",
    "spawn",
  ];

  const nodeText = node.getText();
  
  for (const pattern of forbiddenPatterns) {
    if (nodeText.includes(pattern)) {
      return true;
    }
  }

  return false;
}

/**
 * Allowed export patterns
 */
export const ALLOWED_EXPORT_PATTERNS = [
  "export default",
  "export async function",
  "export const",
] as const;

/**
 * Required export name
 */
export const REQUIRED_EXPORT_NAME = "default" as const;

