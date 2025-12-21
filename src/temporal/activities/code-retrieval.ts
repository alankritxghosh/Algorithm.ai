/**
 * Code Retrieval Activity
 * 
 * Fetches compiled TypeScript code from Supabase builds table.
 * This activity is called ONCE before workflow execution to retrieve
 * all code upfront, eliminating per-step database queries.
 */

import { ApplicationFailure } from "@temporalio/workflow";
import { getBuild } from "@/lib/services/build-service";
import { createLogger } from "@/lib/utils/logger";

const activityLog = createLogger("code-retrieval-activity");

/**
 * Fetch build code from Supabase builds table
 * 
 * This activity retrieves the compiled TypeScript code from the builds table
 * using the buildId. It's designed to be called once before workflow execution
 * to fetch all code upfront.
 * 
 * @param buildId - The build ID (maps to builds.id in Supabase)
 * @param userId - User ID for authorization (required for Supabase RLS)
 * @returns The compiled TypeScript code as a string
 * @throws ApplicationFailure.nonRetryable if code is missing or cannot be retrieved
 */
export async function fetchBuildCode(
  buildId: string,
  userId: string
): Promise<string> {
  const startTime = Date.now();
  
  activityLog.info("Build Code Fetch Started", {
    buildId,
    userId,
  });
  
  try {
    // Validate userId is provided (required for Supabase RLS)
    if (!userId) {
      activityLog.error("Build Code Fetch Failure", {
        buildId,
        error: "userId is required for code retrieval",
      });
      
      throw ApplicationFailure.nonRetryable(
        "userId is required to fetch code from builds table",
        "MISSING_USER_ID",
        { buildId }
      );
    }
    
    // Validate buildId is provided
    if (!buildId) {
      activityLog.error("Build Code Fetch Failure", {
        error: "buildId is required",
      });
      
      throw ApplicationFailure.nonRetryable(
        "buildId is required to fetch code from builds table",
        "MISSING_BUILD_ID",
        {}
      );
    }
    
    // Fetch build from Supabase
    const build = await getBuild(userId, buildId);
    
    // Validate build was found
    if (!build) {
      activityLog.error("Build Code Fetch Failure", {
        buildId,
        userId,
        error: "Build not found",
      });
      
      throw ApplicationFailure.nonRetryable(
        `Build not found: ${buildId}. Ensure the build exists and belongs to the user.`,
        "BUILD_NOT_FOUND",
        { buildId, userId }
      );
    }
    
    // Validate code exists
    if (!build.code || build.code.trim().length === 0) {
      activityLog.error("Build Code Fetch Failure", {
        buildId,
        error: "Build code is empty",
      });
      
      throw ApplicationFailure.nonRetryable(
        `Build ${buildId} exists but has no code. Code may not have been generated yet.`,
        "CODE_MISSING",
        { buildId }
      );
    }
    
    const codeLength = build.code.length;
    const durationMs = Date.now() - startTime;
    
    activityLog.info("Build Code Fetch Success", {
      buildId,
      codeLength,
      durationMs,
    });
    
    return build.code;
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    
    // Re-throw if it's already an ApplicationFailure
    if (error instanceof ApplicationFailure) {
      throw error;
    }
    
    // Wrap unexpected errors
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    activityLog.error("Build Code Fetch Failure", {
      buildId,
      error: errorMessage,
      durationMs,
    });
    
    throw ApplicationFailure.retryable(
      `Unexpected error fetching build code: ${errorMessage}`,
      "UNEXPECTED_ERROR",
      { buildId, durationMs }
    );
  }
}
