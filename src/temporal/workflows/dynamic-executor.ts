/**
 * Dynamic Workflow Executor for Temporal.io
 * 
 * This workflow executes any valid DAG defined in our JSON format.
 * It performs topological sorting, parallel execution of independent steps,
 * and maintains execution state throughout the workflow.
 */

import {
  proxyActivities,
  defineQuery,
  defineSignal,
  setHandler,
  condition,
  ApplicationFailure,
  sleep,
} from "@temporalio/workflow";

// Import types (these are safe to import in workflows)
import type {
  WorkflowExecutionInput,
  WorkflowExecutionOutput,
  WorkflowExecutionState,
  WorkflowStep,
  StepExecutionResult,
  StepOutputMap,
  IntegrationActivityInput,
  IntegrationActivityResult,
} from "@/types/workflow";
import type { CredentialData } from "@/lib/types/agent-schema";

// =============================================================================
// ACTIVITY PROXIES
// =============================================================================

// Proxy activities with their retry policies
const {
  executeIntegrationActivity,
  executeCodeActivity,
  executeTransformActivity,
} = proxyActivities<{
  executeIntegrationActivity: (input: IntegrationActivityInput) => Promise<IntegrationActivityResult>;
  executeCodeActivity: (
    step: WorkflowStep,
    codeSource: string,
    input: Record<string, unknown>,
    previousOutputs: StepOutputMap
  ) => Promise<IntegrationActivityResult>;
  executeTransformActivity: (
    step: WorkflowStep,
    previousOutputs: StepOutputMap
  ) => Promise<IntegrationActivityResult>;
}>({
  startToCloseTimeout: "5 minutes",
  retry: {
    initialInterval: "1 second",
    maximumInterval: "1 minute",
    backoffCoefficient: 2,
    maximumAttempts: 3,
  },
});

// Code fetch activity with shorter timeout (database query)
const { fetchCodeBlock: fetchCodeBlockActivity } = proxyActivities<{
  fetchCodeBlock: (
    agentId: string | undefined,
    buildId: string | undefined,
    codeBlockId: string,
    userId: string
  ) => Promise<string>;
}>({
  startToCloseTimeout: "30 seconds",
  retry: {
    initialInterval: "1 second",
    maximumInterval: "10 seconds",
    backoffCoefficient: 2,
    maximumAttempts: 2,
  },
});

// Build code retrieval activity - fetches code ONCE before workflow execution
const { fetchBuildCode: fetchBuildCodeActivity } = proxyActivities<{
  fetchBuildCode: (
    buildId: string,
    userId: string
  ) => Promise<string>;
}>({
  startToCloseTimeout: "30 seconds",
  retry: {
    initialInterval: "1 second",
    maximumInterval: "10 seconds",
    backoffCoefficient: 2,
    maximumAttempts: 2,
  },
});

// =============================================================================
// WORKFLOW SIGNALS AND QUERIES
// =============================================================================

/**
 * Query to get current workflow state
 */
export const getStateQuery = defineQuery<WorkflowExecutionState>("getState");

/**
 * Query to get step outputs
 */
export const getStepOutputsQuery = defineQuery<StepOutputMap>("getStepOutputs");

/**
 * Signal to cancel the workflow
 */
export const cancelSignal = defineSignal("cancel");

/**
 * Signal to pause the workflow
 */
export const pauseSignal = defineSignal("pause");

/**
 * Signal to resume a paused workflow
 */
export const resumeSignal = defineSignal("resume");

// =============================================================================
// TOPOLOGICAL SORT IMPLEMENTATION
// =============================================================================

/**
 * Performs Kahn's algorithm for topological sorting of the DAG
 * Returns steps grouped by their execution level (parallel execution groups)
 * 
 * @param steps - Array of workflow steps with dependencies
 * @returns Array of arrays, where each inner array contains steps that can run in parallel
 * @throws Error if the graph contains a cycle
 */
function topologicalSort(steps: WorkflowStep[]): WorkflowStep[][] {
  // Build adjacency list and in-degree map
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  const stepMap = new Map<string, WorkflowStep>();
  
  // Initialize
  for (const step of steps) {
    stepMap.set(step.id, step);
    inDegree.set(step.id, 0);
    adjacency.set(step.id, []);
  }
  
  // Build graph
  for (const step of steps) {
    for (const depId of step.dependencies) {
      if (!stepMap.has(depId)) {
        throw ApplicationFailure.nonRetryable(
          `Step ${step.id} depends on non-existent step ${depId}`,
          "INVALID_DEPENDENCY"
        );
      }
      
      // dep -> step (dep must complete before step)
      adjacency.get(depId)!.push(step.id);
      inDegree.set(step.id, (inDegree.get(step.id) || 0) + 1);
    }
  }
  
  // Kahn's algorithm with level grouping
  const levels: WorkflowStep[][] = [];
  let queue: string[] = [];
  
  // Find all nodes with no dependencies (in-degree 0)
  for (const [stepId, degree] of inDegree.entries()) {
    if (degree === 0) {
      queue.push(stepId);
    }
  }
  
  let processedCount = 0;
  
  while (queue.length > 0) {
    // All steps in current queue can run in parallel
    const currentLevel: WorkflowStep[] = queue.map(id => stepMap.get(id)!);
    levels.push(currentLevel);
    
    // Prepare next level
    const nextQueue: string[] = [];
    
    for (const stepId of queue) {
      processedCount++;
      
      // Reduce in-degree of dependent steps
      for (const dependentId of adjacency.get(stepId)!) {
        const newDegree = inDegree.get(dependentId)! - 1;
        inDegree.set(dependentId, newDegree);
        
        // If all dependencies satisfied, add to next level
        if (newDegree === 0) {
          nextQueue.push(dependentId);
        }
      }
    }
    
    queue = nextQueue;
  }
  
  // Check for cycles
  if (processedCount !== steps.length) {
    const remainingSteps = steps
      .filter(s => inDegree.get(s.id)! > 0)
      .map(s => s.id)
      .join(", ");
    
    throw ApplicationFailure.nonRetryable(
      `Workflow contains a cycle. Steps involved: ${remainingSteps}`,
      "CYCLE_DETECTED"
    );
  }
  
  return levels;
}

// =============================================================================
// MAIN WORKFLOW FUNCTION
// =============================================================================

/**
 * Execute a dynamic workflow based on the provided definition
 * 
 * This workflow:
 * 1. Validates the workflow definition
 * 2. Performs topological sort to determine execution order
 * 3. Executes steps level by level (parallel within levels)
 * 4. Maintains state and handles errors
 * 
 * @param input - The workflow execution input
 * @returns The workflow execution output
 */
export async function executeDynamicWorkflow(
  input: WorkflowExecutionInput
): Promise<WorkflowExecutionOutput> {
  const startTime = Date.now();
  const { manifest, workflowDefinition, credentials, initialInput } = input;
  
  // Initialize workflow state
  const state: WorkflowExecutionState = {
    workflowId: workflowDefinition.id,
    executionId: input.executionId || `exec-${Date.now()}`,
    status: "running",
    stepResults: {},
    currentSteps: [],
    completedSteps: [],
    failedSteps: [],
    startedAt: new Date(),
  };
  
  // Output map for passing data between steps
  const stepOutputs: StepOutputMap = {
    // Make initial input available as "input" reference
    input: initialInput,
  };
  
  // Control flags
  let isCancelled = false;
  let isPaused = false;
  
  // ==========================================================================
  // SIGNAL HANDLERS
  // ==========================================================================
  
  setHandler(cancelSignal, () => {
    isCancelled = true;
    state.status = "cancelled";
  });
  
  setHandler(pauseSignal, () => {
    isPaused = true;
  });
  
  setHandler(resumeSignal, () => {
    isPaused = false;
  });
  
  // ==========================================================================
  // QUERY HANDLERS
  // ==========================================================================
  
  setHandler(getStateQuery, () => state);
  setHandler(getStepOutputsQuery, () => stepOutputs);
  
  // ==========================================================================
  // WORKFLOW EXECUTION
  // ==========================================================================
  
  try {
    // Validate workflow has steps
    if (!workflowDefinition.steps || workflowDefinition.steps.length === 0) {
      throw ApplicationFailure.nonRetryable(
        "Workflow definition has no steps",
        "EMPTY_WORKFLOW"
      );
    }
    
    console.log(`[Workflow] Starting execution: ${state.executionId}`);
    console.log(`[Workflow] Steps to execute: ${workflowDefinition.steps.length}`);
    
    // ==========================================================================
    // FETCH ALL UNIQUE CODE BLOCKS BEFORE EXECUTION
    // ==========================================================================
    // Collect all unique codeBlockIds from code execution steps
    const codeBlockIds = new Set<string>();
    for (const step of workflowDefinition.steps) {
      if (step.actionType === "execute_code" && step.codeConfig?.codeBlockId) {
        codeBlockIds.add(step.codeConfig.codeBlockId);
      }
    }
    
    // Map of codeBlockId -> code string
    const codeMap = new Map<string, string>();
    
    if (codeBlockIds.size > 0 && input.userId) {
      console.log(`[Workflow] Found ${codeBlockIds.size} unique code block(s) to fetch`);
      
      // Fetch all unique code blocks in parallel
      const fetchPromises = Array.from(codeBlockIds).map(async (codeBlockId) => {
        try {
          // Try using codeBlockId as buildId first (most common case)
          const code = await fetchBuildCodeActivity(codeBlockId, input.userId!);
          codeMap.set(codeBlockId, code);
          console.log(`[Workflow] Fetched code for codeBlockId: ${codeBlockId}`, {
            codeLength: code.length,
          });
          return { codeBlockId, success: true };
        } catch (error) {
          // If codeBlockId is not a valid buildId, we'll fetch per-step
          console.log(`[Workflow] codeBlockId ${codeBlockId} is not a buildId, will fetch per-step`);
          return { codeBlockId, success: false };
        }
      });
      
      await Promise.allSettled(fetchPromises);
      
      console.log(`[Workflow] Pre-fetched ${codeMap.size} code block(s) successfully`);
    } else {
      console.log(`[Workflow] No code blocks to pre-fetch, will fetch per-step if needed`);
    }
    
    // Perform topological sort to get execution levels
    const executionLevels = topologicalSort(workflowDefinition.steps);
    
    console.log(`[Workflow] Execution levels: ${executionLevels.length}`);
    executionLevels.forEach((level, idx) => {
      console.log(`[Workflow] Level ${idx}: ${level.map(s => s.id).join(", ")}`);
    });
    
    // Execute each level
    for (let levelIndex = 0; levelIndex < executionLevels.length; levelIndex++) {
      // Check for cancellation
      if (isCancelled) {
        console.log("[Workflow] Cancelled by signal");
        break;
      }
      
      // Wait while paused
      while (isPaused && !isCancelled) {
        await sleep(1000);
      }
      
      const currentLevel = executionLevels[levelIndex];
      state.currentSteps = currentLevel.map(s => s.id);
      
      console.log(`[Workflow] Executing level ${levelIndex + 1}/${executionLevels.length}`);
      
      // Execute all steps in current level in parallel
      const levelResults = await Promise.allSettled(
        currentLevel.map(step => executeStep(step, stepOutputs, credentials, input, codeMap))
      );
      
      // Process results
      let levelFailed = false;
      
      for (let i = 0; i < currentLevel.length; i++) {
        const step = currentLevel[i];
        const result = levelResults[i];
        
        if (result.status === "fulfilled") {
          // Step succeeded
          const stepResult: StepExecutionResult = {
            stepId: step.id,
            status: "completed",
            output: result.value.output,
            startedAt: new Date(Date.now() - result.value.durationMs),
            completedAt: new Date(),
            durationMs: result.value.durationMs,
            retryCount: 0,
          };
          
          state.stepResults[step.id] = stepResult;
          state.completedSteps.push(step.id);
          stepOutputs[step.id] = result.value.output;
          
          console.log(`[Workflow] Step ${step.id} completed`);
          
        } else {
          // Step failed
          const error = result.reason;
          const errorMessage = error instanceof Error ? error.message : String(error);
          
          const stepResult: StepExecutionResult = {
            stepId: step.id,
            status: "failed",
            output: null,
            error: errorMessage,
            startedAt: new Date(),
            completedAt: new Date(),
            retryCount: 0,
          };
          
          state.stepResults[step.id] = stepResult;
          state.failedSteps.push(step.id);
          
          console.error(`[Workflow] Step ${step.id} FAILED: ${errorMessage}`);
          
          // Handle based on error policy
          if (workflowDefinition.errorHandling.onStepFailure === "abort") {
            levelFailed = true;
          }
        }
      }
      
      state.currentSteps = [];
      
      // Abort if any step failed and policy is abort
      if (levelFailed) {
        state.status = "failed";
        break;
      }
    }
    
    // Determine final status
    if (!isCancelled && state.status !== "failed") {
      state.status = state.failedSteps.length > 0 ? "failed" : "completed";
    }
    
    state.completedAt = new Date();
    
    // Determine final output
    const finalOutput = determineFinalOutput(workflowDefinition.steps, stepOutputs);
    
    const durationMs = Date.now() - startTime;
    
    console.log(`[Workflow] Execution ${state.status} in ${durationMs}ms`);
    
    return {
      success: state.status === "completed",
      executionId: state.executionId,
      workflowId: state.workflowId,
      state,
      finalOutput,
      error: state.failedSteps.length > 0 
        ? `Steps failed: ${state.failedSteps.join(", ")}`
        : undefined,
      durationMs,
    };
    
  } catch (error) {
    // Workflow-level error
    state.status = "failed";
    state.completedAt = new Date();
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[Workflow] Fatal error: ${errorMessage}`);
    
    return {
      success: false,
      executionId: state.executionId,
      workflowId: state.workflowId,
      state,
      finalOutput: null,
      error: errorMessage,
      durationMs: Date.now() - startTime,
    };
  }
}

// =============================================================================
// STEP EXECUTION
// =============================================================================

/**
 * Execute a single workflow step based on its type
 */
async function executeStep(
  step: WorkflowStep,
  previousOutputs: StepOutputMap,
  credentials: Record<string, CredentialData>,
  input: WorkflowExecutionInput,
  codeMap: Map<string, string>
): Promise<IntegrationActivityResult> {
  
  switch (step.actionType) {
    case "call_integration": {
      if (!step.integrationConfig) {
        throw ApplicationFailure.nonRetryable(
          `Integration step ${step.id} missing integrationConfig`,
          "MISSING_CONFIG",
          { stepId: step.id }
        );
      }
      
      const integrationType = step.integrationConfig.integrationType;
      const stepCredentials = credentials[integrationType];
      
      if (!stepCredentials) {
        throw ApplicationFailure.nonRetryable(
          `No credentials provided for integration: ${integrationType}`,
          "MISSING_CREDENTIALS",
          { stepId: step.id, integrationType }
        );
      }
      
      const activityInput: IntegrationActivityInput = {
        step,
        credentials: stepCredentials,
        input: {},
        previousOutputs,
      };
      
      return await executeIntegrationActivity(activityInput);
    }
    
    case "execute_code": {
      if (!step.codeConfig) {
        throw ApplicationFailure.nonRetryable(
          `Code execution step ${step.id} missing codeConfig`,
          "MISSING_CONFIG",
          { stepId: step.id }
        );
      }
      
      const codeBlockId = step.codeConfig.codeBlockId;
      
      // Use pre-fetched code from map if available, otherwise fall back to per-step fetch
      let codeSource: string;
      
      if (codeMap.has(codeBlockId)) {
        // Use the code fetched before workflow execution for this specific codeBlockId
        codeSource = codeMap.get(codeBlockId)!;
        console.log(`[Workflow] Using pre-fetched code for step ${step.id} (codeBlockId: ${codeBlockId})`, {
          codeLength: codeSource.length,
        });
      } else {
        // Fallback: fetch code per-step (for backwards compatibility or if pre-fetch failed)
        console.log(`[Workflow] Fetching code per-step for step ${step.id} (codeBlockId: ${codeBlockId})`);
        codeSource = await getCodeBlockSource(codeBlockId, input);
      }
      
      return await executeCodeActivity(step, codeSource, {}, previousOutputs);
    }
    
    case "transform": {
      return await executeTransformActivity(step, previousOutputs);
    }
    
    case "condition": {
      // Evaluate condition and return which branch to take
      if (!step.conditionConfig) {
        throw ApplicationFailure.nonRetryable(
          `Condition step ${step.id} missing conditionConfig`,
          "MISSING_CONFIG",
          { stepId: step.id }
        );
      }
      
      const conditionResult = evaluateCondition(
        step.conditionConfig.expression,
        previousOutputs
      );
      
      return {
        success: true,
        stepId: step.id,
        output: {
          result: conditionResult,
          branch: conditionResult ? "true" : "false",
          nextSteps: conditionResult 
            ? step.conditionConfig.trueBranch 
            : step.conditionConfig.falseBranch,
        },
        durationMs: 0,
      };
    }
    
    case "parallel_gateway":
    case "aggregate": {
      // These are structural nodes, pass through
      return {
        success: true,
        stepId: step.id,
        output: { type: step.actionType },
        durationMs: 0,
      };
    }
    
    default: {
      throw ApplicationFailure.nonRetryable(
        `Unknown step action type: ${step.actionType}`,
        "UNKNOWN_ACTION_TYPE",
        { stepId: step.id, actionType: step.actionType }
      );
    }
  }
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Get code block source by ID
 * 
 * Retrieves the compiled TypeScript code from Supabase builds table.
 * Verifies agentId and buildId from workflow input and calls the fetch activity.
 */
async function getCodeBlockSource(
  codeBlockId: string,
  input: WorkflowExecutionInput
): Promise<string> {
  // Verify userId is provided (required for Supabase RLS)
  if (!input.userId) {
    throw ApplicationFailure.nonRetryable(
      `userId is required in workflow input to fetch code. Provide userId when starting the workflow.`,
      "MISSING_USER_ID",
      { codeBlockId }
    );
  }
  
  // Verify at least one of agentId or buildId is provided
  if (!input.agentId && !input.buildId) {
    throw ApplicationFailure.nonRetryable(
      `Either agentId or buildId must be provided in workflow input to fetch code. codeBlockId: ${codeBlockId}`,
      "MISSING_BUILD_CONTEXT",
      { codeBlockId }
    );
  }
  
  console.log(`[Workflow] Fetching code for codeBlockId: ${codeBlockId}`, {
    agentId: input.agentId,
    buildId: input.buildId,
    userId: input.userId,
  });
  
  try {
    // Call the fetch activity to retrieve code from Supabase
    const codeSource = await fetchCodeBlockActivity(
      input.agentId,
      input.buildId,
      codeBlockId,
      input.userId
    );
    
    console.log(`[Workflow] Code fetched successfully for codeBlockId: ${codeBlockId}`, {
      codeLength: codeSource.length,
    });
    
    return codeSource;
  } catch (error) {
    console.error(`[Workflow] Failed to fetch code for codeBlockId: ${codeBlockId}`, error);
    
    // Re-throw ApplicationFailure as-is
    if (error instanceof ApplicationFailure) {
      throw error;
    }
    
    // Wrap unexpected errors
    throw ApplicationFailure.nonRetryable(
      `Failed to fetch code: ${error instanceof Error ? error.message : String(error)}`,
      "CODE_FETCH_FAILED",
      { codeBlockId }
    );
  }
}

/**
 * Evaluate a condition expression
 */
function evaluateCondition(
  expression: string,
  outputs: StepOutputMap
): boolean {
  try {
    // Simple expression evaluation
    // In production, use a safe expression evaluator
    
    // Replace step references with actual values
    let evalExpression = expression;
    
    for (const [stepId, output] of Object.entries(outputs)) {
      const placeholder = `\${${stepId}}`;
      if (evalExpression.includes(placeholder)) {
        evalExpression = evalExpression.replace(
          placeholder,
          JSON.stringify(output)
        );
      }
    }
    
    // Very simple truthy check for MVP
    // In production, use a proper expression parser
    if (evalExpression === "true") return true;
    if (evalExpression === "false") return false;
    
    return Boolean(evalExpression);
  } catch {
    return false;
  }
}

/**
 * Determine the final output of the workflow
 * Uses the output of the last step(s) with no dependents
 */
function determineFinalOutput(
  steps: WorkflowStep[],
  outputs: StepOutputMap
): unknown {
  // Find terminal steps (steps that nothing depends on)
  const dependedUpon = new Set<string>();
  
  for (const step of steps) {
    for (const depId of step.dependencies) {
      dependedUpon.add(depId);
    }
  }
  
  const terminalSteps = steps.filter(s => !dependedUpon.has(s.id));
  
  if (terminalSteps.length === 1) {
    return outputs[terminalSteps[0].id];
  }
  
  // Multiple terminal steps - combine their outputs
  const combinedOutput: Record<string, unknown> = {};
  for (const step of terminalSteps) {
    combinedOutput[step.id] = outputs[step.id];
  }
  
  return combinedOutput;
}
