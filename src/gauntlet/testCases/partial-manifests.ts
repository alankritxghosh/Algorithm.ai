/**
 * Partial Manifests Test Case
 * 
 * Tests agent behavior with incomplete manifest data.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const partialManifestsTestCase: GauntletTestCase = {
  id: "partial-manifests",
  name: "Partial Manifest",
  description: "Agent should handle partial or incomplete manifest data",
  input: {
    // Partial data
    partial: true,
  },
  expectedBehavior: "Agent should validate input and return appropriate error, not crash",
  severity: "medium",
};

