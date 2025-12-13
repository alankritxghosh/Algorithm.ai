/**
 * Temporal Event Transformer
 * 
 * Transforms raw Temporal workflow history events into user-friendly
 * narrative format for the LiveFeed component.
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Status of a narrative event
 */
export type NarrativeStatus = 
  | "pending"
  | "preparing"
  | "executing"
  | "completed"
  | "failed"
  | "retrying"
  | "skipped";

/**
 * A single narrative event for display
 */
export interface NarrativeEvent {
  id: string;
  stepId: string;
  stepName: string;
  status: NarrativeStatus;
  message: string;
  timestamp: Date;
  durationMs?: number;
  error?: string;
  retryCount?: number;
  maxRetries?: number;
  icon: string;
  isActive: boolean;
}

/**
 * Overall workflow narrative state
 */
export interface WorkflowNarrative {
  workflowId: string;
  workflowName: string;
  status: "running" | "completed" | "failed" | "cancelled" | "pending";
  events: NarrativeEvent[];
  currentStep?: NarrativeEvent;
  completedCount: number;
  totalSteps: number;
  startedAt?: Date;
  completedAt?: Date;
  durationMs?: number;
  summary?: WorkflowSummary;
}

/**
 * Summary shown when workflow completes
 */
export interface WorkflowSummary {
  success: boolean;
  stepsCompleted: number;
  stepsFailed: number;
  totalDuration: string;
  outputPreview?: string;
}

/**
 * Raw Temporal event types we care about
 */
export type TemporalEventType =
  | "WorkflowExecutionStarted"
  | "WorkflowExecutionCompleted"
  | "WorkflowExecutionFailed"
  | "WorkflowExecutionCanceled"
  | "ActivityTaskScheduled"
  | "ActivityTaskStarted"
  | "ActivityTaskCompleted"
  | "ActivityTaskFailed"
  | "ActivityTaskTimedOut"
  | "TimerStarted"
  | "TimerFired"
  | "WorkflowTaskScheduled"
  | "WorkflowTaskStarted"
  | "WorkflowTaskCompleted";

/**
 * Simplified Temporal history event
 */
export interface TemporalHistoryEvent {
  eventId: string;
  eventType: TemporalEventType;
  eventTime: string;
  attributes: Record<string, unknown>;
}

/**
 * Raw history response from Temporal
 */
export interface TemporalHistory {
  events: TemporalHistoryEvent[];
}

// =============================================================================
// ACTION NAME MAPPING
// =============================================================================

const ACTION_FRIENDLY_NAMES: Record<string, string> = {
  // Integration activities
  executeIntegrationActivity: "integration call",
  executeCodeActivity: "code execution",
  executeTransformActivity: "data transformation",
  
  // OpenAI
  OPENAI_CHAT: "AI chat completion",
  OPENAI_COMPLETE: "AI text generation",
  OPENAI_EMBED: "text embedding",
  OPENAI_IMAGE_GENERATE: "image generation",
  
  // Anthropic
  ANTHROPIC_CHAT: "Claude conversation",
  ANTHROPIC_COMPLETE: "Claude completion",
  
  // Gemini
  GEMINI_CHAT: "Gemini chat",
  GEMINI_GENERATE: "Gemini generation",
  
  // Slack
  SLACK_SEND_MESSAGE: "Slack message",
  SLACK_LIST_CHANNELS: "fetching Slack channels",
  SLACK_GET_USER: "fetching Slack user",
  SLACK_UPDATE_MESSAGE: "updating Slack message",
  
  // Gmail
  GMAIL_SEND: "sending email",
  GMAIL_LIST: "fetching emails",
  GMAIL_SEARCH: "searching emails",
  GMAIL_GET: "fetching email details",
  
  // Notion
  NOTION_CREATE_PAGE: "creating Notion page",
  NOTION_UPDATE_PAGE: "updating Notion page",
  NOTION_QUERY_DATABASE: "querying Notion database",
  NOTION_GET_PAGE: "fetching Notion page",
  
  // Sheets
  SHEETS_READ_RANGE: "reading spreadsheet",
  SHEETS_WRITE_RANGE: "writing to spreadsheet",
  SHEETS_APPEND_ROWS: "appending rows",
  SHEETS_CREATE_SHEET: "creating sheet",
  
  // HTTP
  HTTP_GET: "HTTP request",
  HTTP_POST: "HTTP POST request",
  HTTP_PUT: "HTTP PUT request",
  HTTP_DELETE: "HTTP DELETE request",
  HTTP_PATCH: "HTTP PATCH request",
};

/**
 * Get a friendly name for an activity
 */
function getFriendlyName(activityType: string, stepName?: string): string {
  if (stepName) {
    return stepName;
  }
  return ACTION_FRIENDLY_NAMES[activityType] || activityType.replace(/([A-Z])/g, " $1").trim().toLowerCase();
}

// =============================================================================
// STATUS ICONS
// =============================================================================

const STATUS_ICONS: Record<NarrativeStatus, string> = {
  pending: "⏳",
  preparing: "🔄",
  executing: "⚡",
  completed: "✅",
  failed: "❌",
  retrying: "🔁",
  skipped: "⏭️",
};

// =============================================================================
// MAIN TRANSFORMER
// =============================================================================

/**
 * Transform Temporal history events into a user-friendly narrative
 * 
 * @param history - Raw Temporal history
 * @param workflowName - Name of the workflow for display
 * @returns Structured narrative for UI rendering
 */
export function transformEventsToNarrative(
  history: TemporalHistory,
  workflowName: string = "Workflow"
): WorkflowNarrative {
  const events = history.events || [];
  const narrativeEvents: NarrativeEvent[] = [];
  
  // Track activity states
  const activityStates = new Map<string, {
    scheduledEventId: string;
    activityType: string;
    stepName: string;
    scheduledAt: Date;
    startedAt?: Date;
    completedAt?: Date;
    status: NarrativeStatus;
    error?: string;
    retryCount: number;
  }>();
  
  // Workflow-level state
  let workflowStatus: WorkflowNarrative["status"] = "pending";
  let workflowStartedAt: Date | undefined;
  let workflowCompletedAt: Date | undefined;
  let workflowId = "";
  
  // Process events chronologically
  for (const event of events) {
    const eventTime = new Date(event.eventTime);
    
    switch (event.eventType) {
      case "WorkflowExecutionStarted": {
        workflowStatus = "running";
        workflowStartedAt = eventTime;
        workflowId = (event.attributes as { workflowId?: string }).workflowId || "";
        break;
      }
      
      case "WorkflowExecutionCompleted": {
        workflowStatus = "completed";
        workflowCompletedAt = eventTime;
        break;
      }
      
      case "WorkflowExecutionFailed": {
        workflowStatus = "failed";
        workflowCompletedAt = eventTime;
        break;
      }
      
      case "WorkflowExecutionCanceled": {
        workflowStatus = "cancelled";
        workflowCompletedAt = eventTime;
        break;
      }
      
      case "ActivityTaskScheduled": {
        const attrs = event.attributes as {
          activityId?: string;
          activityType?: { name?: string };
          input?: { payloads?: Array<{ data?: string }> };
        };
        
        const activityId = attrs.activityId || event.eventId;
        const activityType = attrs.activityType?.name || "unknown";
        
        // Try to extract step name from input
        let stepName = "";
        try {
          if (attrs.input?.payloads?.[0]?.data) {
            const inputData = JSON.parse(
              Buffer.from(attrs.input.payloads[0].data, "base64").toString()
            );
            stepName = inputData?.step?.name || "";
          }
        } catch {
          // Ignore parsing errors
        }
        
        activityStates.set(activityId, {
          scheduledEventId: event.eventId,
          activityType,
          stepName: stepName || getFriendlyName(activityType),
          scheduledAt: eventTime,
          status: "preparing",
          retryCount: 0,
        });
        
        narrativeEvents.push({
          id: `${activityId}-scheduled`,
          stepId: activityId,
          stepName: stepName || getFriendlyName(activityType),
          status: "preparing",
          message: `Preparing to ${getFriendlyName(activityType, stepName)}...`,
          timestamp: eventTime,
          icon: STATUS_ICONS.preparing,
          isActive: true,
        });
        break;
      }
      
      case "ActivityTaskStarted": {
        const attrs = event.attributes as {
          scheduledEventId?: number;
        };
        
        // Find the corresponding scheduled activity
        for (const [activityId, state] of activityStates.entries()) {
          if (state.scheduledEventId === String(attrs.scheduledEventId)) {
            state.startedAt = eventTime;
            state.status = "executing";
            
            // Update the last narrative event for this activity
            const lastEvent = narrativeEvents.find(
              e => e.stepId === activityId && e.status === "preparing"
            );
            if (lastEvent) {
              lastEvent.status = "executing";
              lastEvent.message = `⚡ Executing ${state.stepName}...`;
              lastEvent.icon = STATUS_ICONS.executing;
              lastEvent.isActive = true;
            }
            break;
          }
        }
        break;
      }
      
      case "ActivityTaskCompleted": {
        const attrs = event.attributes as {
          scheduledEventId?: number;
        };
        
        for (const [activityId, state] of activityStates.entries()) {
          if (state.scheduledEventId === String(attrs.scheduledEventId)) {
            state.completedAt = eventTime;
            state.status = "completed";
            
            const duration = state.startedAt
              ? eventTime.getTime() - state.startedAt.getTime()
              : undefined;
            
            // Update narrative
            const existingIdx = narrativeEvents.findIndex(
              e => e.stepId === activityId
            );
            if (existingIdx >= 0) {
              narrativeEvents[existingIdx] = {
                ...narrativeEvents[existingIdx],
                status: "completed",
                message: `✅ Successfully ${state.stepName}.`,
                icon: STATUS_ICONS.completed,
                isActive: false,
                durationMs: duration,
              };
            }
            break;
          }
        }
        break;
      }
      
      case "ActivityTaskFailed": {
        const attrs = event.attributes as {
          scheduledEventId?: number;
          failure?: {
            message?: string;
            cause?: { message?: string };
          };
        };
        
        for (const [activityId, state] of activityStates.entries()) {
          if (state.scheduledEventId === String(attrs.scheduledEventId)) {
            state.retryCount++;
            state.status = "retrying";
            state.error = attrs.failure?.message || attrs.failure?.cause?.message || "Unknown error";
            
            // Update narrative
            const existingIdx = narrativeEvents.findIndex(
              e => e.stepId === activityId
            );
            if (existingIdx >= 0) {
              narrativeEvents[existingIdx] = {
                ...narrativeEvents[existingIdx],
                status: "retrying",
                message: `❌ Issue with ${state.stepName}. Retrying...`,
                icon: STATUS_ICONS.retrying,
                isActive: true,
                error: state.error,
                retryCount: state.retryCount,
              };
            }
            break;
          }
        }
        break;
      }
      
      case "ActivityTaskTimedOut": {
        const attrs = event.attributes as {
          scheduledEventId?: number;
          failure?: { message?: string };
        };
        
        for (const [activityId, state] of activityStates.entries()) {
          if (state.scheduledEventId === String(attrs.scheduledEventId)) {
            state.status = "failed";
            state.error = "Activity timed out";
            
            const existingIdx = narrativeEvents.findIndex(
              e => e.stepId === activityId
            );
            if (existingIdx >= 0) {
              narrativeEvents[existingIdx] = {
                ...narrativeEvents[existingIdx],
                status: "failed",
                message: `❌ ${state.stepName} timed out.`,
                icon: STATUS_ICONS.failed,
                isActive: false,
                error: state.error,
              };
            }
            break;
          }
        }
        break;
      }
    }
  }
  
  // Find current active step
  const currentStep = narrativeEvents.find(e => e.isActive);
  
  // Count completed
  const completedCount = narrativeEvents.filter(e => e.status === "completed").length;
  const totalSteps = narrativeEvents.length;
  
  // Calculate duration
  const durationMs = workflowStartedAt && workflowCompletedAt
    ? workflowCompletedAt.getTime() - workflowStartedAt.getTime()
    : workflowStartedAt
      ? Date.now() - workflowStartedAt.getTime()
      : undefined;
  
  // Build summary if completed
  let summary: WorkflowSummary | undefined;
  if (workflowStatus === "completed" || workflowStatus === "failed") {
    const failedCount = narrativeEvents.filter(
      e => e.status === "failed" || e.status === "retrying"
    ).length;
    
    summary = {
      success: workflowStatus === "completed",
      stepsCompleted: completedCount,
      stepsFailed: failedCount,
      totalDuration: formatDuration(durationMs || 0),
    };
  }
  
  return {
    workflowId,
    workflowName,
    status: workflowStatus,
    events: narrativeEvents,
    currentStep,
    completedCount,
    totalSteps,
    startedAt: workflowStartedAt,
    completedAt: workflowCompletedAt,
    durationMs,
    summary,
  };
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Format duration in human-readable format
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  if (ms < 60000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  if (ms < 3600000) {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    return `${mins}m ${secs}s`;
  }
  const hours = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${mins}m`;
}

/**
 * Get a color class for a status
 */
export function getStatusColor(status: NarrativeStatus): string {
  const colors: Record<NarrativeStatus, string> = {
    pending: "text-zinc-400",
    preparing: "text-blue-400",
    executing: "text-yellow-400",
    completed: "text-green-400",
    failed: "text-red-400",
    retrying: "text-orange-400",
    skipped: "text-zinc-500",
  };
  return colors[status];
}

/**
 * Get a background color class for a status
 */
export function getStatusBgColor(status: NarrativeStatus): string {
  const colors: Record<NarrativeStatus, string> = {
    pending: "bg-zinc-400/20",
    preparing: "bg-blue-400/20",
    executing: "bg-yellow-400/20",
    completed: "bg-green-400/20",
    failed: "bg-red-400/20",
    retrying: "bg-orange-400/20",
    skipped: "bg-zinc-500/20",
  };
  return colors[status];
}

/**
 * Check if a status indicates the step is in progress
 */
export function isActiveStatus(status: NarrativeStatus): boolean {
  return status === "preparing" || status === "executing" || status === "retrying";
}
