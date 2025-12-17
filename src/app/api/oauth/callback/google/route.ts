/**
 * Google OAuth Callback Route
 * 
 * GET /api/oauth/callback/google - Handle Google OAuth callback
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { exchangeGoogleCode, saveOAuthToken } from "@/lib/services/oauth-service";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("oauth-callback-google");

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const state = searchParams.get("state");

  // Handle OAuth errors
  if (error) {
    log.error("OAuth error from Google", { error });
    return NextResponse.redirect(
      new URL(`/dashboard/integrations?error=${encodeURIComponent(error)}&provider=google`, request.url)
    );
  }

  // Validate code
  if (!code) {
    return NextResponse.redirect(
      new URL("/dashboard/integrations?error=no_code&provider=google", request.url)
    );
  }

  // Get authenticated user
  let userId: string | null = null;
  
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.redirect(
        new URL("/auth/login?error=auth_required", request.url)
      );
    }
    userId = auth.userId;
  } else {
    // Dev mode - use mock user
    userId = "dev-user";
  }

  try {
    // Exchange code for tokens
    log.info("Exchanging Google OAuth code", { userId });
    const tokens = await exchangeGoogleCode(code);

    // Save tokens to database
    await saveOAuthToken(userId, "google", {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_in: tokens.expires_in,
      scope: tokens.scope,
      token_type: tokens.token_type,
    });

    log.info("Google OAuth successful", { userId, scopes: tokens.scope });

    // Redirect to integrations page with success
    return NextResponse.redirect(
      new URL("/dashboard/integrations?success=google_connected", request.url)
    );
  } catch (error) {
    log.error("Failed to complete Google OAuth", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    
    return NextResponse.redirect(
      new URL("/dashboard/integrations?error=token_exchange_failed&provider=google", request.url)
    );
  }
}
