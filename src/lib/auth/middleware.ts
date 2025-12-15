/**
 * Authentication Middleware for API Routes
 * 
 * Provides utilities for protecting API routes and getting user context.
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("auth-middleware");

/**
 * Create a Supabase client for API routes
 */
async function createRouteClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Can't set cookies from a Server Component
          }
        },
      },
    }
  );
}

/**
 * Authentication result type
 */
interface AuthResult {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  error?: string;
}

/**
 * Get the current authenticated user from an API route
 */
export async function getAuthUser(): Promise<AuthResult> {
  try {
    const supabase = await createRouteClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      log.debug("Auth error", { error: error.message });
      return { authenticated: false, userId: null, email: null, error: error.message };
    }

    if (!user) {
      return { authenticated: false, userId: null, email: null };
    }

    return {
      authenticated: true,
      userId: user.id,
      email: user.email ?? null,
    };
  } catch (error) {
    log.error("Failed to get auth user", { 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
    return { authenticated: false, userId: null, email: null, error: "Authentication failed" };
  }
}

/**
 * Higher-order function to protect an API route
 * 
 * Usage:
 * ```
 * export const POST = withAuth(async (request, userId) => {
 *   // Your handler code here
 * });
 * ```
 */
export function withAuth<T extends NextResponse>(
  handler: (request: NextRequest, userId: string) => Promise<T>
) {
  return async (request: NextRequest, context?: unknown): Promise<T | NextResponse> => {
    const auth = await getAuthUser();

    if (!auth.authenticated || !auth.userId) {
      log.debug("Unauthorized request", { path: request.nextUrl.pathname });
      return NextResponse.json(
        { 
          success: false, 
          error: "Unauthorized. Please sign in to access this resource." 
        },
        { status: 401 }
      ) as T;
    }

    // Call the handler with the authenticated user ID
    return handler(request, auth.userId);
  };
}

/**
 * Check if authentication is required based on environment
 * In development, you might want to skip auth for testing
 */
export function isAuthRequired(): boolean {
  // Always require auth in production
  if (process.env.NODE_ENV === "production") {
    return true;
  }

  // In development, check if SKIP_AUTH is set
  return process.env.SKIP_AUTH !== "true";
}

/**
 * Optional auth - gets user if available, doesn't require it
 */
export function withOptionalAuth<T extends NextResponse>(
  handler: (request: NextRequest, userId: string | null) => Promise<T>
) {
  return async (request: NextRequest, context?: unknown): Promise<T> => {
    const auth = await getAuthUser();
    return handler(request, auth.userId);
  };
}
