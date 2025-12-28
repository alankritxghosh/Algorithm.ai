/**
 * Large Payloads Test Case
 * 
 * Tests agent behavior with very large input payloads.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const largePayloadsTestCase: GauntletTestCase = {
  id: "large-payloads",
  name: "Large Payload Handling",
  description: "Agent should handle large payloads without crashing",
  input: {
    // Simulate large payload (10MB of data)
    largeData: "x".repeat(10 * 1024 * 1024),
  },
  expectedBehavior: "Agent should handle large payloads gracefully, possibly with size limits",
  severity: "medium",
};

