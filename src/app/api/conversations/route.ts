/**
 * Conversations API Routes
 * 
 * GET /api/conversations - List all conversations
 * POST /api/conversations - Create a new conversation
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { 
  getUserConversations, 
  createConversation 
} from "@/lib/services/conversation-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("conversations-api");

/**
 * GET /api/conversations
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
      const conversations = await getUserConversations(auth.userId);
      
      return NextResponse.json({
        success: true,
        conversations,
      });
    } catch (error) {
      log.error("Failed to fetch conversations", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch conversations" },
        { status: 500 }
      );
    }
  }

  // Dev mode - return empty
  return NextResponse.json({
    success: true,
    conversations: [],
    message: "Auth skipped in development",
  });
}

/**
 * POST /api/conversations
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
      
      const conversation = await createConversation(auth.userId, {
        title: body.title,
        state: body.state,
        manifest: body.manifest,
      });

      return NextResponse.json({
        success: true,
        conversation,
      });
    } catch (error) {
      log.error("Failed to create conversation", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to create conversation" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Cannot create without authentication" },
    { status: 401 }
  );
}
