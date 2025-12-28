/**
 * Agent Manifest Contract
 * 
 * Defines the contract for agent manifests used during code generation.
 * Ensures consistency between manifest and generated code.
 */

import type { ProjectManifest } from "@/lib/types/agent-schema";

/**
 * Validated agent manifest
 * Extends ProjectManifest with additional validation
 */
export interface ValidatedAgentManifest extends ProjectManifest {
  /**
   * Required integrations that must be present in generated code
   */
  requiredIntegrations: string[];
  
  /**
   * Required capabilities that must be implemented
   */
  requiredCapabilities: string[];
  
  /**
   * Allowed integration types (whitelist)
   */
  allowedIntegrations: string[];
}

/**
 * Manifest validation result
 */
export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate that a manifest is complete and valid for code generation
 */
export function validateManifestForCodeGeneration(
  manifest: ProjectManifest
): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Must have a goal
  if (!manifest.goal || manifest.goal.trim().length === 0) {
    errors.push("Manifest must have a non-empty goal");
  }

  // Must have a type
  if (!manifest.type || !["chat", "automation"].includes(manifest.type)) {
    errors.push("Manifest must have a valid type (chat or automation)");
  }

  // Validate integrations
  if (manifest.integrations && manifest.integrations.length > 0) {
    const allowedIntegrations = [
      "openai",
      "anthropic",
      "gemini",
      "slack",
      "gmail",
      "notion",
      "google_sheets",
      "custom_http",
    ];
    
    for (const integration of manifest.integrations) {
      const normalized = integration.toLowerCase().replace(/\s+/g, "_");
      if (!allowedIntegrations.includes(normalized)) {
        warnings.push(`Integration "${integration}" may not be supported`);
      }
    }
  }

  // Validate capabilities
  if (manifest.required_capabilities && manifest.required_capabilities.length > 0) {
    // Capabilities are free-form, but we can validate they're not empty
    for (const capability of manifest.required_capabilities) {
      if (!capability || capability.trim().length === 0) {
        warnings.push("Empty capability found in required_capabilities");
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

