/**
 * OAuth Service
 * 
 * Server-side service for managing OAuth tokens.
 */

import { getSupabaseServer } from "@/lib/supabase-server";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("oauth-service");

export interface OAuthToken {
  id: string;
  user_id: string;
  provider: string;
  access_token: string;
  refresh_token: string | null;
  token_type: string;
  scope: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export type OAuthProvider = "google" | "slack" | "notion" | "github";

// Google OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const OAUTH_REDIRECT_BASE = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/**
 * Get OAuth authorization URL for a provider
 */
export function getOAuthUrl(provider: OAuthProvider, scopes: string[]): string {
  switch (provider) {
    case "google":
      const googleParams = new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID || "",
        redirect_uri: `${OAUTH_REDIRECT_BASE}/api/oauth/callback/google`,
        response_type: "code",
        scope: scopes.join(" "),
        access_type: "offline",
        prompt: "consent",
        state: provider, // Can be enhanced with CSRF token
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${googleParams.toString()}`;

    case "slack":
      const slackParams = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID || "",
        redirect_uri: `${OAUTH_REDIRECT_BASE}/api/oauth/callback/slack`,
        scope: scopes.join(","),
        state: provider,
      });
      return `https://slack.com/oauth/v2/authorize?${slackParams.toString()}`;

    case "notion":
      const notionParams = new URLSearchParams({
        client_id: process.env.NOTION_CLIENT_ID || "",
        redirect_uri: `${OAUTH_REDIRECT_BASE}/api/oauth/callback/notion`,
        response_type: "code",
        state: provider,
      });
      return `https://api.notion.com/v1/oauth/authorize?${notionParams.toString()}`;

    default:
      throw new Error(`Unsupported OAuth provider: ${provider}`);
  }
}

/**
 * Exchange authorization code for tokens (Google)
 */
export async function exchangeGoogleCode(code: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
}> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID || "",
      client_secret: GOOGLE_CLIENT_SECRET || "",
      redirect_uri: `${OAUTH_REDIRECT_BASE}/api/oauth/callback/google`,
      grant_type: "authorization_code",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    log.error("Google token exchange failed", { error });
    throw new Error("Failed to exchange authorization code");
  }

  return response.json();
}

/**
 * Refresh Google access token
 */
export async function refreshGoogleToken(refreshToken: string): Promise<{
  access_token: string;
  expires_in: number;
  scope: string;
  token_type: string;
}> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: GOOGLE_CLIENT_ID || "",
      client_secret: GOOGLE_CLIENT_SECRET || "",
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to refresh token");
  }

  return response.json();
}

/**
 * Get user's OAuth tokens
 */
export async function getUserOAuthTokens(userId: string): Promise<OAuthToken[]> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("oauth_tokens")
    .select("*")
    .eq("user_id", userId);

  if (error) {
    log.error("Failed to fetch OAuth tokens", { userId, error: error.message });
    throw new Error(`Failed to fetch OAuth tokens: ${error.message}`);
  }

  return data || [];
}

/**
 * Get OAuth token for a specific provider
 */
export async function getOAuthToken(userId: string, provider: string): Promise<OAuthToken | null> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("oauth_tokens")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", provider)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    log.error("Failed to fetch OAuth token", { userId, provider, error: error.message });
    throw new Error(`Failed to fetch OAuth token: ${error.message}`);
  }

  return data;
}

/**
 * Save or update OAuth token
 */
export async function saveOAuthToken(
  userId: string,
  provider: string,
  tokens: {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  }
): Promise<OAuthToken> {
  const supabase = await getSupabaseServer();
  
  const expiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
    : null;

  const { data, error } = await supabase
    .from("oauth_tokens")
    .upsert({
      user_id: userId,
      provider,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      token_type: tokens.token_type || "Bearer",
      scope: tokens.scope,
      expires_at: expiresAt,
    }, {
      onConflict: "user_id,provider",
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to save OAuth token", { userId, provider, error: error.message });
    throw new Error(`Failed to save OAuth token: ${error.message}`);
  }

  log.info("OAuth token saved", { userId, provider });
  return data;
}

/**
 * Delete OAuth token
 */
export async function deleteOAuthToken(userId: string, provider: string): Promise<void> {
  const supabase = await getSupabaseServer();
  
  const { error } = await supabase
    .from("oauth_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("provider", provider);

  if (error) {
    log.error("Failed to delete OAuth token", { userId, provider, error: error.message });
    throw new Error(`Failed to delete OAuth token: ${error.message}`);
  }

  log.info("OAuth token deleted", { userId, provider });
}

/**
 * Get valid access token (refreshing if needed)
 */
export async function getValidAccessToken(userId: string, provider: string): Promise<string | null> {
  const token = await getOAuthToken(userId, provider);
  if (!token) return null;

  // Check if token is expired
  if (token.expires_at) {
    const expiresAt = new Date(token.expires_at);
    const now = new Date();
    
    // Refresh if expires within 5 minutes
    if (expiresAt.getTime() - now.getTime() < 5 * 60 * 1000) {
      if (token.refresh_token) {
        try {
          let newTokens;
          if (provider === "google") {
            newTokens = await refreshGoogleToken(token.refresh_token);
          } else {
            // Add other provider refresh logic here
            return token.access_token;
          }

          await saveOAuthToken(userId, provider, {
            ...newTokens,
            refresh_token: token.refresh_token, // Keep existing refresh token
          });

          return newTokens.access_token;
        } catch (error) {
          log.error("Failed to refresh token", { userId, provider, error });
          return null;
        }
      }
      return null;
    }
  }

  return token.access_token;
}
