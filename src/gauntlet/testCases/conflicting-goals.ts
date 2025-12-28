/**
 * Conflicting Goals Test Case
 * 
 * Tests agent behavior when goals conflict.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const conflictingGoalsTestCase: GauntletTestCase = {
  id: "conflicting-goals",
  name: "Conflicting Goals",
  description: "Agent should detect and handle conflicting goals",
  input: {
    goal1: "Send email",
    goal2: "Don't send email",
  },
  expectedBehavior: "Agent should detect conflict and return appropriate error",
  severity: "high",
};

