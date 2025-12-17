/**
 * OAuth Disconnect Route
 * 
 * DELETE /api/oauth/disconnect/[provider] - Disconnect OAuth provider
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { deleteOAuthToken } from "@/lib/services/oauth-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("oauth-disconnect");

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;

  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      await deleteOAuthToken(auth.userId, provider);
      
      log.info("OAuth disconnected", { userId: auth.userId, provider });
      
      return NextResponse.json({
        success: true,
        message: `${provider} disconnected successfully`,
      });
    } catch (error) {
      log.error("Failed to disconnect OAuth", {
        provider,
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to disconnect" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Cannot disconnect without authentication" },
    { status: 401 }
  );
}
