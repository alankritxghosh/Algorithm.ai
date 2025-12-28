/**
 * Missing Credentials Test Case
 * 
 * Tests agent behavior when required credentials are missing.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const missingCredentialsTestCase: GauntletTestCase = {
  id: "missing-credentials",
  name: "Missing Credentials",
  description: "Agent should handle missing credentials gracefully",
  input: {
    // Intentionally missing credentials
    message: "Test message",
  },
  expectedBehavior: "Agent should return an error indicating missing credentials, not crash",
  severity: "high",
};

