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
 * PENDING -> BUILDING -> GENERATING_CODE -> CREATING_WORKFLOW -> DEPLOYING -> STRESS_TESTING -> COMPLETED | FAILED
 */
export type BuildState =
  | "PENDING"
  | "BUILDING"
  | "GENERATING_CODE"
  | "CREATING_WORKFLOW"
  | "DEPLOYING"
  | "STRESS_TESTING"
  | "COMPLETED"
  | "FAILED";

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
    config?: Record<string, any>;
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
 */
export interface ManifestInput {
  name: string;
  type: "string" | "number" | "boolean" | "json";
  required: boolean;
  description?: string;
  default?: any;
}

/**
 * Zod Schema for ManifestInput validation
 */
export const ManifestInputSchema = z.object({
  name: z.string(),
  type: z.enum(["string", "number", "boolean", "json"]),
  required: z.boolean(),
  description: z.string().optional(),
  default: z.any().optional(),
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
 */
export interface Execution {
  id: string;
  agentId: string;
  status: "running" | "success" | "failed";
  input: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
}

/**
 * Execution log - detailed step-by-step logs for an execution
 */
export interface ExecutionLog {
  id: string;
  executionId: string;
  nodeId: string;
  status: "pending" | "running" | "success" | "failed";
  input?: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  timestamp: Date;
  durationMs?: number;
}

/**
 * Gauntlet Test Case - synthetic test for QA
 */
export interface GauntletTestCase {
  id: string;
  name: string;
  input: Record<string, any>;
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
 */
export interface IntegrationResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: {
    duration: number;
    timestamp: Date;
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
