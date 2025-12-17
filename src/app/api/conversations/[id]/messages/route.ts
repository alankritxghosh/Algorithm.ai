/**
 * Messages API Routes
 * 
 * POST /api/conversations/[id]/messages - Add a message
 * PUT /api/conversations/[id]/messages - Sync all messages (bulk update)
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { 
  addMessage,
  syncMessages
} from "@/lib/services/conversation-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("messages-api");

/**
 * POST /api/conversations/[id]/messages
 */
export async function POST(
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
      
      if (!body.role || !body.content) {
        return NextResponse.json(
          { success: false, error: "Missing role or content" },
          { status: 400 }
        );
      }

      const message = await addMessage(auth.userId, id, {
        role: body.role,
        content: body.content,
      });

      return NextResponse.json({
        success: true,
        message,
      });
    } catch (error) {
      log.error("Failed to add message", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to add message" },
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
 * PUT /api/conversations/[id]/messages
 * Syncs all messages (replaces existing)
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
      
      if (!Array.isArray(body.messages)) {
        return NextResponse.json(
          { success: false, error: "Messages must be an array" },
          { status: 400 }
        );
      }

      const messages = await syncMessages(auth.userId, id, body.messages);

      return NextResponse.json({
        success: true,
        messages,
      });
    } catch (error) {
      log.error("Failed to sync messages", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to sync messages" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}
