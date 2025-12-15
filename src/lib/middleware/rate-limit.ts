/**
 * Rate Limiting Middleware
 * 
 * Provides in-memory rate limiting for API routes.
 * For production, consider using Redis for distributed rate limiting.
 */

import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("rate-limit");

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

// In-memory store (use Redis in production for distributed systems)
const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

export interface RateLimitConfig {
  /** Maximum requests allowed in the window */
  limit: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Custom identifier function (default: IP-based) */
  getIdentifier?: (request: NextRequest) => string;
  /** Custom response message */
  message?: string;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  limit: 100,
  windowMs: 60 * 1000, // 1 minute
  message: "Too many requests, please try again later.",
};

/**
 * Check rate limit for a request
 * Returns true if within limit, false if exceeded
 */
export function checkRateLimit(
  identifier: string,
  config: Partial<RateLimitConfig> = {}
): { allowed: boolean; remaining: number; resetTime: number } {
  const { limit, windowMs } = { ...DEFAULT_CONFIG, ...config };
  const now = Date.now();
  
  const record = rateLimitStore.get(identifier);
  
  // If no record or expired, create new one
  if (!record || now > record.resetTime) {
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return {
      allowed: true,
      remaining: limit - 1,
      resetTime: now + windowMs,
    };
  }
  
  // Check if limit exceeded
  if (record.count >= limit) {
    log.warn("Rate limit exceeded", { identifier, count: record.count });
    return {
      allowed: false,
      remaining: 0,
      resetTime: record.resetTime,
    };
  }
  
  // Increment count
  record.count++;
  
  return {
    allowed: true,
    remaining: limit - record.count,
    resetTime: record.resetTime,
  };
}

/**
 * Get identifier from request (IP-based by default)
 */
export function getRequestIdentifier(request: NextRequest): string {
  // Try to get real IP from common headers
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  
  // Fallback to a hash of the request
  return "unknown";
}

/**
 * Rate limit middleware for API routes
 * 
 * Usage:
 * ```
 * const limiter = createRateLimiter({ limit: 10, windowMs: 60000 });
 * 
 * export async function POST(request: NextRequest) {
 *   const rateLimitResult = limiter(request);
 *   if (rateLimitResult) return rateLimitResult;
 *   
 *   // Continue with handler
 * }
 * ```
 */
export function createRateLimiter(config: Partial<RateLimitConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  
  return function rateLimiter(request: NextRequest): NextResponse | null {
    const identifier = finalConfig.getIdentifier
      ? finalConfig.getIdentifier(request)
      : getRequestIdentifier(request);
    
    const { allowed, remaining, resetTime } = checkRateLimit(identifier, finalConfig);
    
    if (!allowed) {
      return NextResponse.json(
        {
          success: false,
          error: finalConfig.message,
          retryAfter: Math.ceil((resetTime - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": finalConfig.limit.toString(),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": resetTime.toString(),
            "Retry-After": Math.ceil((resetTime - Date.now()) / 1000).toString(),
          },
        }
      );
    }
    
    // Allowed - return null to continue
    return null;
  };
}

/**
 * Higher-order function to wrap an API route with rate limiting
 */
export function withRateLimit<T extends NextResponse>(
  config: Partial<RateLimitConfig>,
  handler: (request: NextRequest, ...args: unknown[]) => Promise<T>
) {
  const limiter = createRateLimiter(config);
  
  return async (request: NextRequest, ...args: unknown[]): Promise<T | NextResponse> => {
    const rateLimitResult = limiter(request);
    if (rateLimitResult) return rateLimitResult;
    
    return handler(request, ...args);
  };
}
