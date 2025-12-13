/**
 * Temporal.io Module Index
 * 
 * This module provides the Temporal.io integration for Algorithm.ai's
 * dynamic workflow execution engine.
 * 
 * Architecture:
 * 
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │                        API Layer                                 │
 *   │                   /api/agent/run                                 │
 *   └───────────────────────────┬─────────────────────────────────────┘
 *                               │
 *                               ▼
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │                    Temporal Client                               │
 *   │                  (src/lib/temporal.ts)                          │
 *   │                                                                  │
 *   │   • startWorkflowExecution()                                    │
 *   │   • getWorkflowStatus()                                         │
 *   │   • getWorkflowResult()                                         │
 *   │   • cancelWorkflow()                                            │
 *   └───────────────────────────┬─────────────────────────────────────┘
 *                               │
 *                               ▼
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │                    Temporal Server                               │
 *   │              (localhost:7233 or Cloud)                          │
 *   └───────────────────────────┬─────────────────────────────────────┘
 *                               │
 *                               ▼
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │                    Temporal Worker                               │
 *   │                  (src/temporal/worker.ts)                       │
 *   │                                                                  │
 *   │   Registered Workflows:                                         │
 *   │   • executeDynamicWorkflow                                      │
 *   │                                                                  │
 *   │   Registered Activities:                                        │
 *   │   • executeIntegrationActivity                                  │
 *   │   • executeCodeActivity                                         │
 *   │   • executeTransformActivity                                    │
 *   └───────────────────────────┬─────────────────────────────────────┘
 *                               │
 *                               ▼
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │                  Integration Handlers                            │
 *   │            (src/lib/integrations/handlers)                      │
 *   │                                                                  │
 *   │   • OpenAI   • Slack    • Gmail                                 │
 *   │   • Anthropic • Notion  • Google Sheets                         │
 *   │   • Gemini   • Custom HTTP                                      │
 *   └─────────────────────────────────────────────────────────────────┘
 * 
 * Usage:
 * 
 *   // Start a workflow
 *   import { startWorkflowExecution } from '@/lib/temporal';
 *   
 *   const { workflowId, runId } = await startWorkflowExecution({
 *     manifest: projectManifest,
 *     workflowDefinition: workflowDef,
 *     credentials: { openai: { apiKey: '...' } },
 *     initialInput: { message: 'Hello' },
 *   });
 * 
 *   // Check status
 *   const status = await getWorkflowStatus(workflowId);
 * 
 *   // Get result
 *   const result = await getWorkflowResult(workflowId);
 * 
 * Configuration:
 * 
 *   Environment Variables:
 *   - TEMPORAL_ADDRESS: Server address (default: localhost:7233)
 *   - TEMPORAL_NAMESPACE: Namespace (default: default)
 *   - TEMPORAL_TASK_QUEUE: Task queue name (default: algorithm-ai-workflows)
 *   - TEMPORAL_CLOUD_ENABLED: Use Temporal Cloud (default: false)
 *   - TEMPORAL_CLOUD_CERT_PATH: Path to mTLS cert (for cloud)
 *   - TEMPORAL_CLOUD_KEY_PATH: Path to mTLS key (for cloud)
 */

// Re-export workflow types
export type {
  WorkflowStep,
  WorkflowDefinition,
  WorkflowExecutionInput,
  WorkflowExecutionOutput,
  WorkflowExecutionState,
  StepExecutionResult,
  StepOutputMap,
  IntegrationActivityInput,
  IntegrationActivityResult,
} from "@/types/workflow";

// Re-export activities
export {
  executeIntegrationActivity,
  executeCodeActivity,
  executeTransformActivity,
} from "./activities";

// Re-export workflows
export {
  executeDynamicWorkflow,
  getStateQuery,
  getStepOutputsQuery,
  cancelSignal,
  pauseSignal,
  resumeSignal,
} from "./workflows";
