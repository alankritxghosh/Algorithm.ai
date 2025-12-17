/**
 * OAuth Status Route
 * 
 * GET /api/oauth/status - Get OAuth connection status for all providers
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { getUserOAuthTokens } from "@/lib/services/oauth-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("oauth-status");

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
      const tokens = await getUserOAuthTokens(auth.userId);
      
      // Map to status format (don't expose actual tokens)
      const connections = tokens.map((token) => ({
        provider: token.provider,
        connected: true,
        scope: token.scope,
        expires_at: token.expires_at,
        connected_at: token.created_at,
      }));

      return NextResponse.json({
        success: true,
        connections,
      });
    } catch (error) {
      log.error("Failed to fetch OAuth status", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch OAuth status" },
        { status: 500 }
      );
    }
  }

  // Dev mode
  return NextResponse.json({
    success: true,
    connections: [],
    message: "Auth skipped in development",
  });
}
