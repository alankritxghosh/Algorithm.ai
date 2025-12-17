/**
 * Single Build API Routes
 * 
 * GET /api/builds/[id] - Get build
 * PUT /api/builds/[id] - Update build
 * DELETE /api/builds/[id] - Delete build
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { getBuild, updateBuild, deleteBuild } from "@/lib/services/build-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("build-api");

/**
 * GET /api/builds/[id]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const { id } = await params;
      const build = await getBuild(auth.userId, id);
      
      if (!build) {
        return NextResponse.json(
          { success: false, error: "Build not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        build,
      });
    } catch (error) {
      log.error("Failed to fetch build", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch build" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

/**
 * PUT /api/builds/[id]
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const { id } = await params;
      const body = await request.json();
      
      const build = await updateBuild(auth.userId, id, {
        state: body.state,
        code: body.code,
        workflow: body.workflow,
        nodes: body.nodes,
        edges: body.edges,
        version: body.version,
        logs: body.logs,
        manifest: body.manifest,
        agent_id: body.agent_id,
        completed_at: body.completed_at,
        deployed_at: body.deployed_at,
      });

      return NextResponse.json({
        success: true,
        build,
      });
    } catch (error) {
      log.error("Failed to update build", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to update build" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

/**
 * DELETE /api/builds/[id]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const { id } = await params;
      await deleteBuild(auth.userId, id);

      return NextResponse.json({
        success: true,
      });
    } catch (error) {
      log.error("Failed to delete build", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to delete build" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}
