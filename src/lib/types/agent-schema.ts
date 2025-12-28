import { z } from "zod";

/**
 * Interview State Machine
 * AWAITING_INPUT -> ANALYZING -> PROBING -> READY_FOR_SIGNOFF -> COMPLETED
 */
export type InterviewState =
  | "AWAITING_INPUT"
  | "ANALYZING"
  | "PROBING"
  | "READY_FOR_SIGNOFF"
  | "COMPLETED";

/**
 * Build State Machine
 * PENDING -> BUILDING -> GENERATING_CODE -> CREATING_WORKFLOW -> DEPLOYING -> STRESS_TESTING -> COMPLETED | FAILED | CANCELLED
 */
export type BuildState =
  | "PENDING"
  | "BUILDING"
  | "GENERATING_CODE"
  | "CREATING_WORKFLOW"
  | "DEPLOYING"
  | "STRESS_TESTING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

/**
 * Agent Type - Determines the runtime interface
 */
export type AgentType = "chat" | "automation";

/**
 * Agent Node - For ReactFlow visualization
 */
export interface AgentNode {
  id: string;
  type: "trigger" | "action" | "condition";
  position: { x: number; y: number };
  data: {
    label: string;
    description?: string;
    code?: string;
    integration?: string;
    // 🔴 FIXED: any -> unknown
    config?: Record<string, unknown>;
  };
}

/**
 * Agent Edge - Connections between nodes
 */
export interface AgentEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
}

/**
 * Project Manifest - The extracted requirements from the interview
 */
export interface ProjectManifest {
  goal: string;
  target_audience: string;
  integrations: string[];
  triggers: string[];
  required_capabilities: string[];
  type: AgentType;
  inputs?: ManifestInput[];
}

/**
 * Input field definition for automation agents
 * 
 * 🔴 SCHEMA PATCH: default changed from 'any' to 'unknown'
 */
export interface ManifestInput {
  name: string;
  type: "string" | "number" | "boolean" | "json";
  required: boolean;
  description?: string;
  // 🔴 FIXED: Changed from 'any' to 'unknown' for type safety
  default?: unknown;
}

/**
 * Zod Schema for ManifestInput validation
 * 
 * 🔴 SCHEMA PATCH: z.any() replaced with z.unknown()
 */
export const ManifestInputSchema = z.object({
  name: z.string(),
  type: z.enum(["string", "number", "boolean", "json"]),
  required: z.boolean(),
  description: z.string().optional(),
  // 🔴 FIXED: z.any() -> z.unknown() for strict type safety
  // If we need specific types, use: z.union([z.string(), z.number(), z.boolean(), z.record(z.string())])
  default: z.unknown().optional(),
});

/**
 * Zod Schema for ProjectManifest validation
 * Used by the AI to extract structured data
 */
export const ProjectManifestSchema = z.object({
  goal: z.string().min(1, "Goal is required"),
  target_audience: z.string().default(""),
  integrations: z.array(z.string()).default([]),
  triggers: z.array(z.string()).default([]),
  required_capabilities: z.array(z.string()).default([]),
  type: z.enum(["chat", "automation"]).default("automation"),
  inputs: z.array(ManifestInputSchema).optional(),
});

/**
 * Partial manifest for incremental updates
 */
export type PartialManifest = Partial<ProjectManifest>;

/**
 * Chat Message structure
 */
export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
}

/**
 * Agent Build structure
 */
export interface AgentBuild {
  id: string;
  conversationId: string;
  manifest: ProjectManifest;
  state: BuildState;
  code?: string;
  workflow?: string;
  nodes: AgentNode[];
  edges: AgentEdge[];
  logs: BuildLog[];
  version: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  deployedAt?: Date;
}

/**
 * Build log entry
 */
export interface BuildLog {
  id: string;
  timestamp: Date;
  level: "info" | "success" | "warning" | "error";
  message: string;
}

/**
 * Execution record - tracks each run of an agent
 * 
 * 🔴 SCHEMA PATCH: any -> unknown for strict typing
 */
export interface Execution {
  id: string;
  agentId: string;
  status: "running" | "success" | "failed";
  // 🔴 FIXED: any -> unknown
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
}

/**
 * Execution log - detailed step-by-step logs for an execution
 * 
 * 🔴 SCHEMA PATCH: any -> unknown for strict typing
 */
export interface ExecutionLog {
  id: string;
  executionId: string;
  nodeId: string;
  status: "pending" | "running" | "success" | "failed";
  // 🔴 FIXED: any -> unknown
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  timestamp: Date;
  durationMs?: number;
}

/**
 * Gauntlet Test Case - synthetic test for QA
 * 
 * 🔴 SCHEMA PATCH: any -> unknown for strict typing
 */
export interface GauntletTestCase {
  id: string;
  name: string;
  // 🔴 FIXED: any -> unknown
  input: Record<string, unknown>;
  expectedBehavior: string;
  passed?: boolean;
  error?: string;
}

/**
 * Gauntlet Result - result of stress testing
 */
export interface GauntletResult {
  passed: boolean;
  testCases: GauntletTestCase[];
  attempts: number;
  finalCode?: string;
  failReasons?: Array<{
    testId: string;
    testName: string;
    error?: string;
  }>;
}

// ============================================================================
// CREDENTIAL & INTEGRATION TYPES
// ============================================================================

/**
 * Supported integration types for credential management
 */
export type IntegrationType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "slack"
  | "gmail"
  | "notion"
  | "google_sheets"
  | "custom_http";

/**
 * Integration field definition for dynamic forms
 */
export interface IntegrationField {
  key: string;
  label: string;
  type: "text" | "password" | "url" | "select";
  placeholder?: string;
  options?: { value: string; label: string }[];
}

/**
 * Integration metadata - defines what a service needs
 */
export interface IntegrationDefinition {
  type: IntegrationType;
  name: string;
  description: string;
  icon?: string;
  requiredFields: IntegrationField[];
  optionalFields?: IntegrationField[];
  docsUrl?: string;
}

/**
 * Stored credential (encrypted at rest)
 */
export interface IntegrationCredential {
  id: string;
  type: IntegrationType;
  name: string;
  encryptedData: string;
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Decrypted credential data (never persisted directly)
 */
export interface CredentialData {
  apiKey?: string;
  apiSecret?: string;
  baseUrl?: string;
  webhookUrl?: string;
  accessToken?: string;
  refreshToken?: string;
  defaultChannel?: string;
  headerName?: string;
  [key: string]: string | undefined;
}

/**
 * Binds a credential to a specific workflow node
 */
export interface NodeCredentialBinding {
  nodeId: string;
  credentialId: string;
  integrationName: string;
}

/**
 * Agent-level credential configuration
 */
export interface AgentCredentialConfig {
  agentId: string;
  bindings: NodeCredentialBinding[];
  updatedAt: Date;
}

/**
 * Result from an integration execution
 * 
 * 🔴 SCHEMA PATCH: any -> unknown for strict typing
 */
export interface IntegrationResult {
  success: boolean;
  // 🔴 FIXED: any -> unknown
  data?: unknown;
  error?: string;
  metadata?: {
    duration?: number;
    timestamp?: Date;
    // Billing-related metadata (added for usage tracking)
    budgetExceeded?: boolean;
    reason?: string;
  };
}

/**
 * Initial empty manifest
 */
export const emptyManifest: ProjectManifest = {
  goal: "",
  target_audience: "",
  integrations: [],
  triggers: [],
  required_capabilities: [],
  type: "automation",
  inputs: [],
};

// ============================================================================
// AI AGENT RESPONSE SCHEMA - For Flow Graph Changes
// ============================================================================

/**
 * AI Agent Response Schema
 * Used when the AI suggests changes to the workflow graph
 */
const GraphChangeSchema = z.object({
  action: z.enum(['ADD_NODE', 'CONNECT_NODES', 'UPDATE_CONFIG']),
  nodeType: z.enum(['trigger', 'action', 'logic']).optional(),
  nodeId: z.string().optional(),
  service: z.string().optional(),
  label: z.string().optional(),
  position: z.object({ x: z.number(), y: z.number() }).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  sourceNodeId: z.string().optional(),
  targetNodeId: z.string().optional(),
  rationale: z.string()
});

export const AgentResponseSchema = z.object({
  chatResponse: z.string(),
  proposedGraphChanges: z.array(GraphChangeSchema).optional()
});

export type AgentResponse = z.infer<typeof AgentResponseSchema>;
export type GraphChange = z.infer<typeof GraphChangeSchema>;
