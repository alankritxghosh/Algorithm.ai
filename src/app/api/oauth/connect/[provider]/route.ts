/**
 * OAuth Connect Route
 * 
 * GET /api/oauth/connect/[provider] - Redirect to OAuth provider
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { getOAuthUrl, type OAuthProvider } from "@/lib/services/oauth-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("oauth-connect");

// Define scopes for each provider
const PROVIDER_SCOPES: Record<string, string[]> = {
  google: [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  slack: [
    "channels:read",
    "chat:write",
    "users:read",
  ],
  notion: [
    // Notion uses a single scope
  ],
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;

  // Validate provider
  const validProviders = ["google", "slack", "notion"];
  if (!validProviders.includes(provider)) {
    return NextResponse.json(
      { success: false, error: "Invalid OAuth provider" },
      { status: 400 }
    );
  }

  // Check authentication
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      // Redirect to login with return URL
      const returnUrl = encodeURIComponent(`/api/oauth/connect/${provider}`);
      return NextResponse.redirect(new URL(`/auth/login?returnUrl=${returnUrl}`, request.url));
    }
  }

  try {
    const scopes = PROVIDER_SCOPES[provider] || [];
    const authUrl = getOAuthUrl(provider as OAuthProvider, scopes);
    
    log.info("Redirecting to OAuth provider", { provider });
    
    return NextResponse.redirect(authUrl);
  } catch (error) {
    log.error("Failed to generate OAuth URL", {
      provider,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    
    // Redirect to integrations page with error
    return NextResponse.redirect(
      new URL(`/dashboard/integrations?error=oauth_failed&provider=${provider}`, request.url)
    );
  }
}
