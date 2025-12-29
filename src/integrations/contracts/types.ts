/**
 * Integration Contract Types
 */

import type { z } from "zod";

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  /**
   * Maximum number of retry attempts
   */
  maxAttempts: number;
  
  /**
   * Initial retry delay in milliseconds
   */
  initialDelayMs: number;
  
  /**
   * Maximum retry delay in milliseconds
   */
  maxDelayMs: number;
  
  /**
   * Backoff multiplier
   */
  backoffMultiplier: number;
  
  /**
   * Retryable error codes
   */
  retryableErrors?: string[];
}

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  /**
   * Requests per time window
   */
  requestsPerWindow: number;
  
  /**
   * Time window in milliseconds
   */
  windowMs: number;
  
  /**
   * Whether to queue requests when rate limited
   */
  queueWhenLimited: boolean;
}

/**
 * Integration contract
 */
export interface IntegrationContract {
  /**
   * Integration type identifier
   */
  integrationType: string;
  
  /**
   * Input validation schema
   */
  inputSchema: z.ZodSchema;
  
  /**
   * Output validation schema
   */
  outputSchema: z.ZodSchema;
  
  /**
   * Retry policy
   */
  retryPolicy: RetryPolicy;
  
  /**
   * Rate limit configuration
   */
  rateLimit?: RateLimitConfig;
  
  /**
   * Error transformation function
   */
  transformError?: (error: unknown) => {
    code: string;
    message: string;
    retryable: boolean;
  };
}

