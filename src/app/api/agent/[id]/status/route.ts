/**
 * Agent Status API Route
 * 
 * GET /api/agent/[id]/status
 * 
 * Fetches the real-time execution status of a workflow from Temporal.
 * Returns a structured narrative for the LiveFeed component.
 */

import { NextRequest, NextResponse } from "next/server";
import { getTemporalClient } from "@/lib/temporal";
import {
  transformEventsToNarrative,
  type WorkflowNarrative,
  type TemporalHistory,
} from "@/lib/temporal/event-transformer";

// =============================================================================
// TYPES
// =============================================================================

interface StatusResponse {
  success: boolean;
  workflowId: string;
  narrative?: WorkflowNarrative;
  error?: string;
  cached?: boolean;
}

// Simple in-memory cache to reduce Temporal calls
const cache = new Map<string, { data: WorkflowNarrative; timestamp: number }>();
const CACHE_TTL_MS = 500; // 500ms cache

// =============================================================================
// GET HANDLER
// =============================================================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<StatusResponse>> {
  try {
    const { id: workflowId } = await params;
    
    if (!workflowId) {
      return NextResponse.json(
        { success: false, workflowId: "", error: "Workflow ID is required" },
        { status: 400 }
      );
    }
    
    // Check cache first
    const cached = cache.get(workflowId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({
        success: true,
        workflowId,
        narrative: cached.data,
        cached: true,
      });
    }
    
    // Get Temporal client
    const client = await getTemporalClient();
    
    // Get workflow handle
    const handle = client.workflow.getHandle(workflowId);
    
    // Fetch workflow description for metadata
    let workflowName = "Workflow";
    let workflowStatus = "running";
    
    try {
      const description = await handle.describe();
      workflowName = description.type || "Workflow";
      workflowStatus = description.status.name.toLowerCase();
    } catch (descError) {
      console.warn(`[Status API] Could not describe workflow: ${descError}`);
    }
    
    // Fetch execution history
    const history = await handle.fetchHistory();
    const events: TemporalHistory["events"] = [];
    
    // history.events is an array of HistoryEvent
    if (history.events) {
      for (const event of history.events) {
        // Transform Temporal SDK event to our simplified format
        const eventObj = event as unknown as Record<string, unknown>;
        events.push({
          eventId: String(eventObj.eventId || ""),
          eventType: (eventObj.eventType || "unknown") as TemporalHistory["events"][0]["eventType"],
          eventTime: (eventObj.eventTime as { seconds?: { toNumber?: () => number } })?.seconds?.toNumber
            ? new Date((eventObj.eventTime as { seconds: { toNumber: () => number } }).seconds.toNumber() * 1000).toISOString()
            : new Date().toISOString(),
          attributes: extractEventAttributes(eventObj),
        });
      }
    }
    
    // Transform to narrative
    const narrative = transformEventsToNarrative({ events }, workflowName);
    
    // Update cache
    cache.set(workflowId, { data: narrative, timestamp: Date.now() });
    
    // Clean old cache entries periodically
    if (cache.size > 100) {
      const now = Date.now();
      for (const [key, value] of cache.entries()) {
        if (now - value.timestamp > 60000) { // 1 minute
          cache.delete(key);
        }
      }
    }
    
    return NextResponse.json({
      success: true,
      workflowId,
      narrative,
    });
    
  } catch (error) {
    console.error("[Status API] Error fetching workflow status:", error);
    
    // Handle specific Temporal errors
    if (error instanceof Error) {
      if (error.message.includes("not found")) {
        return NextResponse.json(
          {
            success: false,
            workflowId: "",
            error: "Workflow not found",
          },
          { status: 404 }
        );
      }
      
      if (error.message.includes("connect")) {
        return NextResponse.json(
          {
            success: false,
            workflowId: "",
            error: "Cannot connect to Temporal server",
          },
          { status: 503 }
        );
      }
    }
    
    return NextResponse.json(
      {
        success: false,
        workflowId: "",
        error: error instanceof Error ? error.message : "Failed to fetch status",
      },
      { status: 500 }
    );
  }
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Extract relevant attributes from a Temporal event
 */
function extractEventAttributes(event: Record<string, unknown>): Record<string, unknown> {
  // The Temporal SDK returns events with attributes in various fields
  // We need to extract the relevant ones based on event type
  
  const attributes: Record<string, unknown> = {};
  
  // Check common attribute locations
  const attributeFields = [
    "workflowExecutionStartedEventAttributes",
    "workflowExecutionCompletedEventAttributes",
    "workflowExecutionFailedEventAttributes",
    "workflowExecutionCanceledEventAttributes",
    "activityTaskScheduledEventAttributes",
    "activityTaskStartedEventAttributes",
    "activityTaskCompletedEventAttributes",
    "activityTaskFailedEventAttributes",
    "activityTaskTimedOutEventAttributes",
    "timerStartedEventAttributes",
    "timerFiredEventAttributes",
  ];
  
  for (const field of attributeFields) {
    if (event[field]) {
      Object.assign(attributes, event[field]);
      break;
    }
  }
  
  return attributes;
}

// =============================================================================
// MOCK DATA FOR DEVELOPMENT (when Temporal is not available)
// =============================================================================

/**
 * Generate mock narrative for development/testing
 * Note: Not exported to avoid Next.js route validation errors
 */
function generateMockNarrative(workflowId: string): WorkflowNarrative {
  const steps = [
    { id: "fetch-data", name: "Fetch Data", status: "completed" as const },
    { id: "process-data", name: "Process Data", status: "completed" as const },
    { id: "generate-summary", name: "Generate Summary", status: "executing" as const },
    { id: "send-notification", name: "Send Notification", status: "pending" as const },
  ];
  
  const events = steps.map((step, index) => ({
    id: `${step.id}-${index}`,
    stepId: step.id,
    stepName: step.name,
    status: step.status,
    message: step.status === "completed"
      ? `✅ Successfully ${step.name.toLowerCase()}.`
      : step.status === "executing"
        ? `⚡ Executing ${step.name.toLowerCase()}...`
        : `⏳ Waiting to ${step.name.toLowerCase()}...`,
    timestamp: new Date(Date.now() - (steps.length - index) * 2000),
    icon: step.status === "completed" ? "✅" : step.status === "executing" ? "⚡" : "⏳",
    isActive: step.status === "executing",
    durationMs: step.status === "completed" ? Math.random() * 3000 + 500 : undefined,
  }));
  
  return {
    workflowId,
    workflowName: "Sample Workflow",
    status: "running",
    events,
    currentStep: events.find(e => e.isActive),
    completedCount: events.filter(e => e.status === "completed").length,
    totalSteps: events.length,
    startedAt: new Date(Date.now() - 10000),
  };
}
