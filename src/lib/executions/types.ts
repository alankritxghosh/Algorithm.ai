/**
 * Execution Types
 * 
 * Defines execution modes and related types for agent execution.
 */

/**
 * Execution mode enum
 * Binary: either LIVE or SIMULATION
 */
export enum ExecutionMode {
  /**
   * Live execution with real credentials
   * Actions are actually performed (emails sent, API calls made, etc.)
   */
  LIVE = "LIVE",
  
  /**
   * Simulation mode without credentials
   * No real actions are taken, only simulated responses
   */
  SIMULATION_NO_CREDENTIALS = "SIMULATION_NO_CREDENTIALS",
}

/**
 * Execution metadata
 */
export interface ExecutionMetadata {
  /**
   * Execution mode
   */
  mode: ExecutionMode;
  
  /**
   * Whether this execution is live
   */
  isLive: boolean;
  
  /**
   * Whether this execution is simulation
   */
  isSimulation: boolean;
  
  /**
   * Timestamp of execution
   */
  timestamp: string;
  
  /**
   * Execution ID
   */
  executionId: string;
  
  /**
   * Agent ID
   */
  agentId?: string;
  
  /**
   * User ID
   */
  userId?: string;
}

/**
 * Determine execution mode from credentials
 */
export function determineExecutionMode(
  hasCredentials: boolean
): ExecutionMode {
  if (hasCredentials) {
    return ExecutionMode.LIVE;
  }
  return ExecutionMode.SIMULATION_NO_CREDENTIALS;
}

/**
 * Create execution metadata
 */
export function createExecutionMetadata(
  mode: ExecutionMode,
  executionId: string,
  agentId?: string,
  userId?: string
): ExecutionMetadata {
  return {
    mode,
    isLive: mode === ExecutionMode.LIVE,
    isSimulation: mode === ExecutionMode.SIMULATION_NO_CREDENTIALS,
    timestamp: new Date().toISOString(),
    executionId,
    agentId,
    userId,
  };
}

