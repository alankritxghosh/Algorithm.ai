/**
 * Profile API Routes
 * 
 * GET /api/profile - Get user profile
 * PUT /api/profile - Update user profile
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { getProfile, updateProfile, getUserUsage, getAgentCount, getExecutionCount } from "@/lib/services/profile-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("profile-api");

/**
 * GET /api/profile
 */
export async function GET(request: NextRequest) {
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const [profile, usage, agentCount, executionCount] = await Promise.all([
        getProfile(auth.userId),
        getUserUsage(auth.userId),
        getAgentCount(auth.userId),
        getExecutionCount(auth.userId),
      ]);

      if (!profile) {
        return NextResponse.json(
          { success: false, error: "Profile not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        profile,
        usage,
        stats: {
          agents: agentCount,
          executions: executionCount,
        },
      });
    } catch (error) {
      log.error("Failed to fetch profile", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch profile" },
        { status: 500 }
      );
    }
  }

  // Dev mode
  return NextResponse.json({
    success: true,
    profile: {
      id: "dev-user",
      email: "dev@example.com",
      full_name: "Developer",
      plan_id: "free",
      subscription_status: "active",
      notifications_email: true,
      notifications_updates: true,
      notifications_marketing: false,
      theme: "dark",
      timezone: "UTC",
    },
    usage: {
      plan_id: "free",
      monthly_limit: 10,
      current_spend: 2.5,
      remaining: 7.5,
      subscription_status: "active",
    },
    stats: {
      agents: { total: 3, deployed: 1 },
      executions: 42,
    },
  });
}

/**
 * PUT /api/profile
 */
export async function PUT(request: NextRequest) {
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const body = await request.json();
      
      const profile = await updateProfile(auth.userId, {
        full_name: body.full_name,
        avatar_url: body.avatar_url,
        notifications_email: body.notifications_email,
        notifications_updates: body.notifications_updates,
        notifications_marketing: body.notifications_marketing,
        theme: body.theme,
        timezone: body.timezone,
      });

      return NextResponse.json({
        success: true,
        profile,
      });
    } catch (error) {
      log.error("Failed to update profile", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to update profile" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Cannot update without authentication" },
    { status: 401 }
  );
}
