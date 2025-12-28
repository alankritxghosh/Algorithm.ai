/**
 * Build State Machine
 * 
 * Defines valid state transitions for agent builds.
 * Ensures builds progress through states in a deterministic way.
 */

import type { BuildState } from "@/lib/types/agent-schema";

/**
 * Valid state transitions
 * Each state can only transition to specific next states
 */
export const VALID_TRANSITIONS: Record<BuildState, BuildState[]> = {
  PENDING: ["BUILDING", "CANCELLED"],
  BUILDING: ["GENERATING_CODE", "FAILED", "CANCELLED"],
  GENERATING_CODE: ["CREATING_WORKFLOW", "FAILED", "CANCELLED"],
  CREATING_WORKFLOW: ["DEPLOYING", "FAILED", "CANCELLED"],
  DEPLOYING: ["STRESS_TESTING", "FAILED", "CANCELLED"],
  STRESS_TESTING: ["COMPLETED", "FAILED", "CANCELLED"],
  COMPLETED: [], // Terminal state
  FAILED: ["BUILDING"], // Can retry from failed
  CANCELLED: [], // Terminal state
};

/**
 * Check if a state transition is valid
 */
export function isValidTransition(
  from: BuildState,
  to: BuildState
): boolean {
  const allowedStates = VALID_TRANSITIONS[from];
  return allowedStates.includes(to);
}

/**
 * Get the next valid states from a current state
 */
export function getNextValidStates(current: BuildState): BuildState[] {
  return VALID_TRANSITIONS[current] || [];
}

/**
 * Validate and transition build state
 * Throws error if transition is invalid
 */
export function transitionBuildState(
  current: BuildState,
  next: BuildState
): BuildState {
  if (!isValidTransition(current, next)) {
    throw new Error(
      `Invalid state transition: ${current} -> ${next}. ` +
      `Valid transitions from ${current}: ${getNextValidStates(current).join(", ")}`
    );
  }
  
  return next;
}

/**
 * Check if a state is terminal (no further transitions)
 */
export function isTerminalState(state: BuildState): boolean {
  return VALID_TRANSITIONS[state].length === 0;
}

/**
 * Check if a state allows retry
 */
export function canRetryFromState(state: BuildState): boolean {
  return state === "FAILED";
}

