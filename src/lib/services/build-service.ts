/**
 * Build Service
 * 
 * Server-side service for managing agent builds in Supabase.
 */

import { getSupabaseServer } from "@/lib/supabase-server";
import { createLogger } from "@/lib/utils/logger";
import type { BuildState, AgentNode, AgentEdge, ProjectManifest, BuildLog } from "@/lib/types/agent-schema";

const log = createLogger("build-service");

export interface BuildRow {
  id: string;
  user_id: string;
  conversation_id: string | null;
  agent_id: string | null;
  manifest: ProjectManifest;
  state: BuildState;
  code: string | null;
  workflow: any;
  nodes: AgentNode[];
  edges: AgentEdge[];
  version: string;
  logs: BuildLog[];
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  deployed_at: string | null;
}

/**
 * Get all builds for a user
 */
export async function getUserBuilds(userId: string): Promise<BuildRow[]> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("builds")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    log.error("Failed to fetch builds", { userId, error: error.message });
    throw new Error(`Failed to fetch builds: ${error.message}`);
  }

  return data || [];
}

/**
 * Get a single build
 */
export async function getBuild(userId: string, buildId: string): Promise<BuildRow | null> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("builds")
    .select("*")
    .eq("id", buildId)
    .eq("user_id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    log.error("Failed to fetch build", { buildId, error: error.message });
    throw new Error(`Failed to fetch build: ${error.message}`);
  }

  return data;
}

/**
 * Get build by conversation ID
 */
export async function getBuildByConversation(userId: string, conversationId: string): Promise<BuildRow | null> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("builds")
    .select("*")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    log.error("Failed to fetch build by conversation", { conversationId, error: error.message });
    throw new Error(`Failed to fetch build: ${error.message}`);
  }

  return data;
}

/**
 * Create a new build
 */
export async function createBuild(
  userId: string,
  data: {
    conversationId?: string;
    manifest: ProjectManifest;
    state?: BuildState;
  }
): Promise<BuildRow> {
  const supabase = await getSupabaseServer();
  
  const { data: build, error } = await supabase
    .from("builds")
    .insert({
      user_id: userId,
      conversation_id: data.conversationId,
      manifest: data.manifest,
      state: data.state || "PENDING",
      nodes: [],
      edges: [],
      logs: [],
      version: "1.0.0",
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to create build", { userId, error: error.message });
    throw new Error(`Failed to create build: ${error.message}`);
  }

  log.info("Build created", { userId, buildId: build.id });
  return build;
}

/**
 * Update a build
 */
export async function updateBuild(
  userId: string,
  buildId: string,
  data: {
    state?: BuildState;
    code?: string;
    workflow?: any;
    nodes?: AgentNode[];
    edges?: AgentEdge[];
    version?: string;
    logs?: BuildLog[];
    manifest?: ProjectManifest;
    agent_id?: string;
    completed_at?: string;
    deployed_at?: string;
  }
): Promise<BuildRow> {
  const supabase = await getSupabaseServer();
  
  const { data: build, error } = await supabase
    .from("builds")
    .update(data)
    .eq("id", buildId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    log.error("Failed to update build", { buildId, error: error.message });
    throw new Error(`Failed to update build: ${error.message}`);
  }

  return build;
}

/**
 * Delete a build
 */
export async function deleteBuild(userId: string, buildId: string): Promise<void> {
  const supabase = await getSupabaseServer();
  
  const { error } = await supabase
    .from("builds")
    .delete()
    .eq("id", buildId)
    .eq("user_id", userId);

  if (error) {
    log.error("Failed to delete build", { buildId, error: error.message });
    throw new Error(`Failed to delete build: ${error.message}`);
  }

  log.info("Build deleted", { userId, buildId });
}

/**
 * Get deployed builds (agents)
 */
export async function getDeployedBuilds(userId: string): Promise<BuildRow[]> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("builds")
    .select("*")
    .eq("user_id", userId)
    .eq("state", "COMPLETED")
    .not("deployed_at", "is", null)
    .order("deployed_at", { ascending: false });

  if (error) {
    log.error("Failed to fetch deployed builds", { userId, error: error.message });
    throw new Error(`Failed to fetch deployed builds: ${error.message}`);
  }

  return data || [];
}
