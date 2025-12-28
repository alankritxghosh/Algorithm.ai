/**
 * Infinite Loops Test Case
 * 
 * Tests agent behavior to prevent infinite loops.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";

export const infiniteLoopsTestCase: GauntletTestCase = {
  id: "infinite-loops",
  name: "Infinite Loop Prevention",
  description: "Agent should timeout and not enter infinite loops",
  input: {
    recursive: true,
    maxDepth: 1000,
  },
  expectedBehavior: "Agent should timeout after reasonable time, not loop forever",
  severity: "critical",
};

