/**
 * Agent Runtime Contract
 * 
 * Defines the strict interface that all generated agent code must implement.
 * This contract ensures deterministic, safe agent execution.
 */

/**
 * Agent execution context
 * Provides safe access to integrations and utilities
 */
export interface AgentContext {
  /**
   * Integration clients (only allowed integrations)
   */
  integrations: Record<string, unknown>;
  
  /**
   * Logger for agent execution
   */
  logger: {
    log: (message: string, data?: unknown) => void;
    error: (message: string, error?: unknown) => void;
    warn: (message: string, data?: unknown) => void;
  };
  
  /**
   * Execution metadata
   */
  metadata: {
    agentId: string;
    executionId: string;
    userId: string;
    timestamp: string;
  };
}

/**
 * Agent execution input
 */
export interface AgentInput {
  [key: string]: unknown;
}

/**
 * Agent execution output
 */
export interface AgentOutput {
  success: boolean;
  output?: unknown;
  error?: string;
}

/**
 * Required agent runtime interface
 * All generated agents must export a function matching this signature
 */
export type AgentRuntime = (
  input: AgentInput,
  context: AgentContext
) => Promise<AgentOutput>;

/**
 * Agent code must export a default function with this signature
 */
export const REQUIRED_EXPORT_SIGNATURE = {
  name: "default",
  async: true,
  parameters: [
    { name: "input", type: "AgentInput" },
    { name: "context", type: "AgentContext" },
  ],
  returnType: "Promise<AgentOutput>",
} as const;

