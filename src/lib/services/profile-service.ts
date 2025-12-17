/**
 * Profile Service
 * 
 * Server-side service for managing user profiles in Supabase.
 */

import { getSupabaseServer } from "@/lib/supabase-server";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("profile-service");

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  plan_id: string;
  subscription_status: string;
  notifications_email: boolean;
  notifications_updates: boolean;
  notifications_marketing: boolean;
  theme: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdate {
  full_name?: string;
  avatar_url?: string;
  notifications_email?: boolean;
  notifications_updates?: boolean;
  notifications_marketing?: boolean;
  theme?: string;
  timezone?: string;
}

/**
 * Get user profile
 */
export async function getProfile(userId: string): Promise<ProfileRow | null> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    log.error("Failed to fetch profile", { userId, error: error.message });
    throw new Error(`Failed to fetch profile: ${error.message}`);
  }

  return data;
}

/**
 * Update user profile
 */
export async function updateProfile(userId: string, data: ProfileUpdate): Promise<ProfileRow> {
  const supabase = await getSupabaseServer();
  
  const { data: profile, error } = await supabase
    .from("profiles")
    .update(data)
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    log.error("Failed to update profile", { userId, error: error.message });
    throw new Error(`Failed to update profile: ${error.message}`);
  }

  log.info("Profile updated", { userId });
  return profile;
}

/**
 * Get user usage statistics
 */
export async function getUserUsage(userId: string): Promise<{
  plan_id: string;
  monthly_limit: number;
  current_spend: number;
  remaining: number;
  subscription_status: string;
}> {
  const supabase = await getSupabaseServer();
  
  // Call the RPC function we created
  const { data, error } = await supabase
    .rpc("get_user_budget_status", { p_user_id: userId });

  if (error) {
    log.error("Failed to fetch usage", { userId, error: error.message });
    // Return defaults if function fails
    return {
      plan_id: "free",
      monthly_limit: 10,
      current_spend: 0,
      remaining: 10,
      subscription_status: "active",
    };
  }

  if (data && data.length > 0) {
    return {
      plan_id: data[0].plan_id || "free",
      monthly_limit: Number(data[0].monthly_limit) || 10,
      current_spend: Number(data[0].current_spend) || 0,
      remaining: Number(data[0].remaining) || 10,
      subscription_status: data[0].subscription_status || "active",
    };
  }

  return {
    plan_id: "free",
    monthly_limit: 10,
    current_spend: 0,
    remaining: 10,
    subscription_status: "active",
  };
}

/**
 * Get agent count for user
 */
export async function getAgentCount(userId: string): Promise<{ total: number; deployed: number }> {
  const supabase = await getSupabaseServer();
  
  // Get total agents
  const { count: total, error: totalError } = await supabase
    .from("agents")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  // Get deployed agents
  const { count: deployed, error: deployedError } = await supabase
    .from("agents")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "deployed");

  return {
    total: total || 0,
    deployed: deployed || 0,
  };
}

/**
 * Get execution count for user (this month)
 */
export async function getExecutionCount(userId: string): Promise<number> {
  const supabase = await getSupabaseServer();
  
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  
  const { count, error } = await supabase
    .from("executions")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", startOfMonth.toISOString());

  return count || 0;
}
