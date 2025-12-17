/**
 * Builds API Routes
 * 
 * GET /api/builds - List all builds
 * POST /api/builds - Create a new build
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { getUserBuilds, createBuild } from "@/lib/services/build-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("builds-api");

/**
 * GET /api/builds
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
      const builds = await getUserBuilds(auth.userId);
      
      return NextResponse.json({
        success: true,
        builds,
      });
    } catch (error) {
      log.error("Failed to fetch builds", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch builds" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    success: true,
    builds: [],
    message: "Auth skipped in development",
  });
}

/**
 * POST /api/builds
 */
export async function POST(request: NextRequest) {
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
      
      if (!body.manifest) {
        return NextResponse.json(
          { success: false, error: "Manifest is required" },
          { status: 400 }
        );
      }

      const build = await createBuild(auth.userId, {
        conversationId: body.conversationId,
        manifest: body.manifest,
        state: body.state,
      });

      return NextResponse.json({
        success: true,
        build,
      });
    } catch (error) {
      log.error("Failed to create build", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to create build" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Cannot create without authentication" },
    { status: 401 }
  );
}
