/**
 * Worker Health Check API Route
 * 
 * GET /api/worker/health
 * 
 * Proxies the worker health check endpoint.
 * This allows the UI to check worker status without CORS issues.
 */

import { NextResponse } from "next/server";
import { checkWorkerHealth } from "@/lib/temporal";

export async function GET() {
  try {
    const healthStatus = await checkWorkerHealth();
    
    return NextResponse.json(healthStatus, {
      status: healthStatus.status === "healthy" ? 200 : 503,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "unhealthy" as const,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 503 }
    );
  }
}

