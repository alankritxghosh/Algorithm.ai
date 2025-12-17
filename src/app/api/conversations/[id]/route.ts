/**
 * Single Conversation API Routes
 * 
 * GET /api/conversations/[id] - Get conversation with messages
 * PUT /api/conversations/[id] - Update conversation
 * DELETE /api/conversations/[id] - Delete conversation
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { 
  getConversation,
  updateConversation,
  deleteConversation
} from "@/lib/services/conversation-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("conversation-api");

/**
 * GET /api/conversations/[id]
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
      const conversation = await getConversation(auth.userId, id);
      
      if (!conversation) {
        return NextResponse.json(
          { success: false, error: "Conversation not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        conversation,
      });
    } catch (error) {
      log.error("Failed to fetch conversation", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch conversation" },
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
 * PUT /api/conversations/[id]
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
      
      const conversation = await updateConversation(auth.userId, id, {
        title: body.title,
        state: body.state,
        manifest: body.manifest,
        agent_id: body.agent_id,
      });

      return NextResponse.json({
        success: true,
        conversation,
      });
    } catch (error) {
      log.error("Failed to update conversation", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to update conversation" },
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
 * DELETE /api/conversations/[id]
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
      await deleteConversation(auth.userId, id);

      return NextResponse.json({
        success: true,
      });
    } catch (error) {
      log.error("Failed to delete conversation", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to delete conversation" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}
