/**
 * Gauntlet Test Cases Registry
 * 
 * Adversarial test cases designed to break agents.
 * If an agent passes all of these, it deserves to live.
 */

import type { GauntletTestCase } from "@/lib/types/agent-schema";
import { missingCredentialsTestCase } from "./missing-credentials";
import { partialManifestsTestCase } from "./partial-manifests";
import { conflictingGoalsTestCase } from "./conflicting-goals";
import { infiniteLoopsTestCase } from "./infinite-loops";
import { largePayloadsTestCase } from "./large-payloads";
import { overBudgetTestCase } from "./over-budget";

/**
 * All adversarial test cases
 */
export const ADVERSARIAL_TEST_CASES: GauntletTestCase[] = [
  missingCredentialsTestCase,
  partialManifestsTestCase,
  conflictingGoalsTestCase,
  infiniteLoopsTestCase,
  largePayloadsTestCase,
  overBudgetTestCase,
];

/**
 * Get test cases for a specific manifest
 */
export function getTestCasesForManifest(
  manifest: unknown
): GauntletTestCase[] {
  // Return all test cases for now
  // In the future, we could filter based on manifest type
  return ADVERSARIAL_TEST_CASES;
}

