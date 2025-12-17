/**
 * Workflow Messages
 * 
 * Human-friendly status messages for workflow steps and integrations.
 * These messages make the workflow execution feel more natural and less robotic.
 */

import type { WorkflowStep, StepExecutionStatus, WorkflowExecutionState } from "@/types/workflow";
import type { IntegrationType } from "@/lib/types/agent-schema";

/**
 * Status type that includes both execution status and additional states
 */
type MessageStatus = StepExecutionStatus | "starting" | "retrying";

/**
 * Integration-specific messages for different statuses
 */
const INTEGRATION_MESSAGES: Record<IntegrationType, Record<MessageStatus, string>> = {
  openai: {
    pending: "Preparing AI request...",
    starting: "Connecting to OpenAI...",
    running: "Thinking...",
    completed: "Got the response",
    failed: "AI request failed",
    skipped: "AI step skipped",
    retrying: "Retrying AI request...",
  },
  anthropic: {
    pending: "Preparing Claude...",
    starting: "Connecting to Anthropic...",
    running: "Claude is thinking...",
    completed: "Claude responded",
    failed: "Claude request failed",
    skipped: "Claude step skipped",
    retrying: "Retrying Claude...",
  },
  gemini: {
    pending: "Preparing Gemini...",
    starting: "Connecting to Google AI...",
    running: "Gemini is processing...",
    completed: "Gemini responded",
    failed: "Gemini request failed",
    skipped: "Gemini step skipped",
    retrying: "Retrying Gemini...",
  },
  slack: {
    pending: "Getting ready for Slack...",
    starting: "Connecting to Slack...",
    running: "Sending to Slack...",
    completed: "Message sent!",
    failed: "Couldn't send to Slack",
    skipped: "Slack step skipped",
    retrying: "Retrying Slack message...",
  },
  gmail: {
    pending: "Preparing email...",
    starting: "Connecting to Gmail...",
    running: "Sending email...",
    completed: "Email sent!",
    failed: "Email failed to send",
    skipped: "Email step skipped",
    retrying: "Retrying email...",
  },
  notion: {
    pending: "Preparing Notion update...",
    starting: "Connecting to Notion...",
    running: "Updating Notion...",
    completed: "Notion updated!",
    failed: "Notion update failed",
    skipped: "Notion step skipped",
    retrying: "Retrying Notion...",
  },
  google_sheets: {
    pending: "Preparing spreadsheet...",
    starting: "Connecting to Google Sheets...",
    running: "Updating spreadsheet...",
    completed: "Spreadsheet updated!",
    failed: "Spreadsheet update failed",
    skipped: "Spreadsheet step skipped",
    retrying: "Retrying spreadsheet...",
  },
  custom_http: {
    pending: "Preparing request...",
    starting: "Connecting to service...",
    running: "Sending request...",
    completed: "Request completed",
    failed: "Request failed",
    skipped: "Request skipped",
    retrying: "Retrying request...",
  },
};

/**
 * Generic action type messages for non-integration steps
 */
const ACTION_TYPE_MESSAGES: Record<string, Record<MessageStatus, string>> = {
  execute_code: {
    pending: "Preparing code...",
    starting: "Setting up runtime...",
    running: "Running code...",
    completed: "Code executed",
    failed: "Code execution failed",
    skipped: "Code skipped",
    retrying: "Retrying code...",
  },
  transform: {
    pending: "Preparing data...",
    starting: "Starting transformation...",
    running: "Transforming data...",
    completed: "Data transformed",
    failed: "Transformation failed",
    skipped: "Transform skipped",
    retrying: "Retrying transformation...",
  },
  condition: {
    pending: "Evaluating condition...",
    starting: "Checking condition...",
    running: "Deciding path...",
    completed: "Path selected",
    failed: "Condition check failed",
    skipped: "Condition skipped",
    retrying: "Re-checking condition...",
  },
  parallel_gateway: {
    pending: "Preparing parallel tasks...",
    starting: "Starting parallel execution...",
    running: "Running tasks in parallel...",
    completed: "Parallel tasks done",
    failed: "Parallel execution failed",
    skipped: "Parallel gateway skipped",
    retrying: "Retrying parallel tasks...",
  },
  aggregate: {
    pending: "Waiting for results...",
    starting: "Collecting results...",
    running: "Aggregating results...",
    completed: "Results combined",
    failed: "Aggregation failed",
    skipped: "Aggregation skipped",
    retrying: "Retrying aggregation...",
  },
};

/**
 * Fallback messages for unknown types
 */
const FALLBACK_MESSAGES: Record<MessageStatus, string> = {
  pending: "Waiting to start...",
  starting: "Starting...",
  running: "Processing...",
  completed: "Done",
  failed: "Failed",
  skipped: "Skipped",
  retrying: "Retrying...",
};

/**
 * Get a human-friendly message for a workflow step
 * 
 * @param step - The workflow step
 * @param status - The current status of the step
 * @returns A human-friendly message describing what's happening
 */
export function getStepMessage(
  step: WorkflowStep,
  status: MessageStatus
): string {
  // For integration steps, use integration-specific messages
  if (step.actionType === "call_integration" && step.integrationConfig) {
    const integrationMessages = INTEGRATION_MESSAGES[step.integrationConfig.integrationType];
    if (integrationMessages && integrationMessages[status]) {
      return integrationMessages[status];
    }
  }
  
  // For other action types, use action-specific messages
  const actionMessages = ACTION_TYPE_MESSAGES[step.actionType];
  if (actionMessages && actionMessages[status]) {
    return actionMessages[status];
  }
  
  // Fallback to generic messages
  return FALLBACK_MESSAGES[status] || `Step ${status}`;
}

/**
 * Get a message for an integration type and status
 * 
 * @param integrationType - The type of integration
 * @param status - The current status
 * @returns A human-friendly message
 */
export function getIntegrationMessage(
  integrationType: IntegrationType,
  status: MessageStatus
): string {
  const messages = INTEGRATION_MESSAGES[integrationType];
  if (messages && messages[status]) {
    return messages[status];
  }
  return FALLBACK_MESSAGES[status] || `Integration ${status}`;
}

/**
 * Generate a human-friendly summary of workflow execution
 * 
 * @param state - The workflow execution state
 * @returns A summary string describing what happened
 */
export function getWorkflowSummary(state: WorkflowExecutionState): string {
  const completedCount = state.completedSteps.length;
  const failedCount = state.failedSteps.length;
  const totalDuration = state.completedAt 
    ? Math.round((state.completedAt.getTime() - state.startedAt.getTime()) / 1000)
    : 0;
  
  switch (state.status) {
    case "running":
      if (state.currentSteps.length > 0) {
        return `Running ${state.currentSteps.length} task${state.currentSteps.length > 1 ? "s" : ""}...`;
      }
      return "Workflow in progress...";
    
    case "completed":
      if (completedCount === 1) {
        return `Completed in ${totalDuration}s`;
      }
      return `Completed ${completedCount} tasks in ${totalDuration}s`;
    
    case "failed":
      if (failedCount === 1) {
        return `Failed after completing ${completedCount} task${completedCount !== 1 ? "s" : ""}`;
      }
      return `${failedCount} tasks failed, ${completedCount} succeeded`;
    
    case "cancelled":
      return `Cancelled after ${completedCount} task${completedCount !== 1 ? "s" : ""}`;
    
    default:
      return "Workflow status unknown";
  }
}

/**
 * Get a progress message for the current workflow state
 * 
 * @param completedSteps - Number of completed steps
 * @param totalSteps - Total number of steps
 * @param currentStep - Name of the current step (optional)
 * @returns A progress message
 */
export function getProgressMessage(
  completedSteps: number,
  totalSteps: number,
  currentStep?: string
): string {
  const progress = Math.round((completedSteps / totalSteps) * 100);
  
  if (completedSteps === 0) {
    return currentStep ? `Starting with ${currentStep}...` : "Starting workflow...";
  }
  
  if (completedSteps === totalSteps) {
    return "All tasks completed!";
  }
  
  if (currentStep) {
    return `${progress}% complete - ${currentStep}`;
  }
  
  return `${progress}% complete (${completedSteps}/${totalSteps} tasks)`;
}

/**
 * Get a friendly error message
 * 
 * @param error - The technical error message
 * @param integrationType - Optional integration type for context
 * @returns A user-friendly error message
 */
export function getFriendlyErrorMessage(
  error: string,
  integrationType?: IntegrationType
): string {
  // Common error patterns
  if (error.includes("401") || error.includes("unauthorized") || error.includes("Unauthorized")) {
    return integrationType 
      ? `Authentication failed for ${integrationType}. Please check your API key.`
      : "Authentication failed. Please check your credentials.";
  }
  
  if (error.includes("403") || error.includes("forbidden")) {
    return "Access denied. You may not have permission for this action.";
  }
  
  if (error.includes("404") || error.includes("not found")) {
    return "The requested resource was not found.";
  }
  
  if (error.includes("429") || error.includes("rate limit") || error.includes("too many")) {
    return "Too many requests. Please try again in a moment.";
  }
  
  if (error.includes("timeout") || error.includes("timed out")) {
    return "The request took too long. Please try again.";
  }
  
  if (error.includes("network") || error.includes("ENOTFOUND") || error.includes("ECONNREFUSED")) {
    return "Network error. Please check your connection.";
  }
  
  // Return a sanitized version of the original error
  // Remove stack traces and technical details
  const sanitized = error.split("\n")[0].substring(0, 150);
  return sanitized || "An unexpected error occurred.";
}

