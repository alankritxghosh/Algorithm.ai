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
 * PENDING -> BUILDING -> GENERATING_CODE -> CREATING_WORKFLOW -> DEPLOYING -> COMPLETED | FAILED
 */
export type BuildState =
  | "PENDING"
  | "BUILDING"
  | "GENERATING_CODE"
  | "CREATING_WORKFLOW"
  | "DEPLOYING"
  | "COMPLETED"
  | "FAILED";

/**
 * Project Manifest - The extracted requirements from the interview
 */
export interface ProjectManifest {
  goal: string;
  target_audience: string;
  integrations: string[];
  triggers: string[];
  required_capabilities: string[];
}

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
  logs: BuildLog[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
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
 * Initial empty manifest
 */
export const emptyManifest: ProjectManifest = {
  goal: "",
  target_audience: "",
  integrations: [],
  triggers: [],
  required_capabilities: [],
};
