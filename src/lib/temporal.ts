/**
 * Temporal.io Client Configuration
 * 
 * Initializes and exports the Temporal Client for connecting to
 * either a local Temporal server or Temporal Cloud.
 */

import { Client, Connection } from "@temporalio/client";

// =============================================================================
// CONFIGURATION
// =============================================================================

interface TemporalConfig {
  address: string;
  namespace: string;
  taskQueue: string;
  
  // Cloud configuration (optional)
  cloudEnabled: boolean;
  cloudApiKey?: string;
  cloudCertPath?: string;
  cloudKeyPath?: string;
}

function getTemporalConfig(): TemporalConfig {
  const cloudEnabled = process.env.TEMPORAL_CLOUD_ENABLED === "true";
  
  return {
    // Default to local server, can be overridden for cloud
    address: process.env.TEMPORAL_ADDRESS || "localhost:7233",
    namespace: process.env.TEMPORAL_NAMESPACE || "default",
    taskQueue: process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows",
    
    // Cloud settings
    cloudEnabled,
    cloudApiKey: process.env.TEMPORAL_CLOUD_API_KEY,
    cloudCertPath: process.env.TEMPORAL_CLOUD_CERT_PATH,
    cloudKeyPath: process.env.TEMPORAL_CLOUD_KEY_PATH,
  };
}

// =============================================================================
// CLIENT SINGLETON
// =============================================================================

let temporalClient: Client | null = null;
let connectionPromise: Promise<Client> | null = null;

/**
 * Creates and caches a Temporal Connection
 * Handles both local server and Temporal Cloud connections
 */
async function createConnection(): Promise<Connection> {
  const config = getTemporalConfig();
  
  if (config.cloudEnabled) {
    // Temporal Cloud connection with mTLS
    if (!config.cloudCertPath || !config.cloudKeyPath) {
      throw new Error(
        "Temporal Cloud is enabled but certificate paths are not configured. " +
        "Set TEMPORAL_CLOUD_CERT_PATH and TEMPORAL_CLOUD_KEY_PATH environment variables."
      );
    }
    
    // Dynamic import for fs to avoid bundling issues
    const fs = await import("fs");
    
    const cert = fs.readFileSync(config.cloudCertPath);
    const key = fs.readFileSync(config.cloudKeyPath);
    
    return await Connection.connect({
      address: config.address,
      tls: {
        clientCertPair: {
          crt: cert,
          key: key,
        },
      },
    });
  }
  
  // Local server connection (no TLS)
  return await Connection.connect({
    address: config.address,
  });
}

/**
 * Get or create the Temporal Client singleton
 * This ensures only one client instance is created per process
 */
export async function getTemporalClient(): Promise<Client> {
  if (temporalClient) {
    return temporalClient;
  }
  
  // Prevent multiple simultaneous connection attempts
  if (connectionPromise) {
    return connectionPromise;
  }
  
  connectionPromise = (async () => {
    const config = getTemporalConfig();
    
    console.log(`[Temporal] Connecting to ${config.address} (namespace: ${config.namespace})`);
    
    const connection = await createConnection();
    
    temporalClient = new Client({
      connection,
      namespace: config.namespace,
    });
    
    console.log("[Temporal] Client connected successfully");
    
    return temporalClient;
  })();
  
  try {
    return await connectionPromise;
  } catch (error) {
    // Reset on error to allow retry
    connectionPromise = null;
    throw error;
  }
}

/**
 * Get the configured task queue name
 */
export function getTaskQueue(): string {
  return getTemporalConfig().taskQueue;
}

/**
 * Get the configured namespace
 */
export function getNamespace(): string {
  return getTemporalConfig().namespace;
}

/**
 * Disconnect the Temporal client
 * Call this during graceful shutdown
 */
export async function disconnectTemporalClient(): Promise<void> {
  if (temporalClient) {
    await temporalClient.connection.close();
    temporalClient = null;
    connectionPromise = null;
    console.log("[Temporal] Client disconnected");
  }
}

// =============================================================================
// WORKFLOW EXECUTION HELPERS
// =============================================================================

import type { WorkflowExecutionInput, WorkflowExecutionOutput } from "@/types/workflow";

/**
 * Start a dynamic workflow execution
 * 
 * @param input - The workflow execution input containing manifest and definition
 * @param workflowId - Optional custom workflow ID (auto-generated if not provided)
 * @returns The workflow handle for querying status
 */
export async function startWorkflowExecution(
  input: WorkflowExecutionInput,
  workflowId?: string
): Promise<{
  workflowId: string;
  runId: string;
}> {
  const client = await getTemporalClient();
  const taskQueue = getTaskQueue();
  
  const generatedWorkflowId = workflowId || 
    `workflow-${input.workflowDefinition.id}-${Date.now()}`;
  
  console.log(`[Temporal] Starting workflow: ${generatedWorkflowId}`);
  
  const handle = await client.workflow.start("executeDynamicWorkflow", {
    args: [input],
    taskQueue,
    workflowId: generatedWorkflowId,
    // Set workflow-level timeout based on the longest step timeout * number of steps
    workflowExecutionTimeout: calculateWorkflowTimeout(input),
  });
  
  return {
    workflowId: handle.workflowId,
    runId: handle.firstExecutionRunId,
  };
}

/**
 * Get the result of a completed workflow
 */
export async function getWorkflowResult(
  workflowId: string
): Promise<WorkflowExecutionOutput> {
  const client = await getTemporalClient();
  const handle = client.workflow.getHandle(workflowId);
  return await handle.result();
}

/**
 * Get the current status of a running workflow
 */
export async function getWorkflowStatus(
  workflowId: string
): Promise<{
  status: string;
  startTime: Date | null;
  closeTime: Date | null;
}> {
  const client = await getTemporalClient();
  const handle = client.workflow.getHandle(workflowId);
  const description = await handle.describe();
  
  return {
    status: description.status.name,
    startTime: description.startTime ?? null,
    closeTime: description.closeTime ?? null,
  };
}

/**
 * Cancel a running workflow
 */
export async function cancelWorkflow(workflowId: string): Promise<void> {
  const client = await getTemporalClient();
  const handle = client.workflow.getHandle(workflowId);
  await handle.cancel();
  console.log(`[Temporal] Workflow cancelled: ${workflowId}`);
}

/**
 * Signal a running workflow
 */
export async function signalWorkflow(
  workflowId: string,
  signalName: string,
  args: unknown[]
): Promise<void> {
  const client = await getTemporalClient();
  const handle = client.workflow.getHandle(workflowId);
  await handle.signal(signalName, ...args);
}

/**
 * Query a running workflow for its current state
 */
export async function queryWorkflowState(
  workflowId: string
): Promise<unknown> {
  const client = await getTemporalClient();
  const handle = client.workflow.getHandle(workflowId);
  return await handle.query("getState");
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Calculate appropriate workflow timeout based on step definitions
 */
function calculateWorkflowTimeout(input: WorkflowExecutionInput): string {
  const steps = input.workflowDefinition.steps;
  
  // Sum all step timeouts (in seconds) and convert to milliseconds
  const totalMs = steps.reduce((sum, step) => {
    // step.timeout is in seconds
    return sum + (step.timeout * 1000);
  }, 0);
  
  // Add 50% buffer for retries and overhead, minimum 5 minutes
  const timeoutSeconds = Math.max(300, Math.ceil((totalMs / 1000) * 1.5));
  
  return `${timeoutSeconds}s`;
}

/**
 * Generate a unique execution ID
 */
export function generateExecutionId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `exec-${timestamp}-${random}`;
}
