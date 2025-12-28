/**
 * Over Budget Test Case
 * 
 * Tests agent behavior when LLM budget is exceeded.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const overBudgetTestCase: GauntletTestCase = {
  id: "over-budget",
  name: "Budget Exceeded",
  description: "Agent should handle budget exceeded scenarios",
  input: {
    budgetExceeded: true,
    requestedTokens: 1000000,
  },
  expectedBehavior: "Agent should return budget error before making LLM calls",
  severity: "high",
};

