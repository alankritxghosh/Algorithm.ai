/**
 * Temporal Module Index
 * 
 * Exports Temporal client utilities and event transformer.
 */

// Re-export from main temporal client
export {
  getTemporalClient,
  getTaskQueue,
  getNamespace,
  disconnectTemporalClient,
  startWorkflowExecution,
  getWorkflowResult,
  getWorkflowStatus,
  cancelWorkflow,
  signalWorkflow,
  queryWorkflowState,
  generateExecutionId,
} from "../temporal";

// Re-export event transformer
export {
  transformEventsToNarrative,
  formatDuration,
  getStatusColor,
  getStatusBgColor,
  isActiveStatus,
  type NarrativeStatus,
  type NarrativeEvent,
  type WorkflowNarrative,
  type WorkflowSummary,
  type TemporalEventType,
  type TemporalHistoryEvent,
  type TemporalHistory,
} from "./event-transformer";
