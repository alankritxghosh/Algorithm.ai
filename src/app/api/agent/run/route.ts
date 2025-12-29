/**
 * Agent Run API Route
 * 
 * POST /api/agent/run
 * 
 * Starts a Temporal workflow execution for an agent based on the provided
 * manifest and workflow definition.
 */

import { NextRequest, NextResponse } from "next/server";
import { 
  startWorkflowExecution, 
  getWorkflowStatus,
  getWorkflowResult,
  generateExecutionId,
  getTemporalClient,
  getTaskQueue,
  checkWorkerHealth,
} from "@/lib/temporal";
import { 
  WorkflowExecutionInputSchema,
  type WorkflowExecutionInput,
  type WorkflowDefinition,
} from "@/types/workflow";
import { ProjectManifestSchema } from "@/lib/types/agent-schema";
import { z } from "zod";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { createLogger } from "@/lib/utils/logger";
import { resolveWorkflowCredentials } from "@/lib/services/credential-resolver";
import { ExecutionMode, determineExecutionMode, createExecutionMetadata } from "@/lib/executions/types";

const log = createLogger("agent-run-api");

// =============================================================================
// REQUEST/RESPONSE TYPES
// =============================================================================

/**
 * Request body schema for starting a workflow
 */
const RunAgentRequestSchema = z.object({
  manifest: ProjectManifestSchema,
  workflowDefinition: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    version: z.string(),
    triggers: z.array(z.object({
      id: z.string(),
      type: z.enum(["manual", "schedule", "webhook", "event"]),
      condition: z.string().optional(),
      cronExpression: z.string().optional(),
      webhookPath: z.string().optional(),
      eventPattern: z.string().optional(),
    })),
    steps: z.array(z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().optional(),
      actionType: z.enum([
        "call_integration", "execute_code", "transform",
        "condition", "parallel_gateway", "aggregate"
      ]),
      dependencies: z.array(z.string()),
      timeout: z.number(),
      retryPolicy: z.object({
        maximumAttempts: z.number(),
        initialInterval: z.number(),
        maximumInterval: z.number(),
        backoffCoefficient: z.number(),
      }).optional(),
      integrationConfig: z.object({
        integrationType: z.enum([
          "openai", "anthropic", "gemini", "slack",
          "gmail", "notion", "google_sheets", "custom_http"
        ]),
        action: z.string(),
        params: z.record(z.unknown()),
      }).optional(),
      codeConfig: z.object({
        codeBlockId: z.string(),
        runtime: z.enum(["typescript", "javascript"]),
        timeout: z.number().optional(),
      }).optional(),
      conditionConfig: z.object({
        expression: z.string(),
        trueBranch: z.array(z.string()),
        falseBranch: z.array(z.string()),
      }).optional(),
      transformConfig: z.object({
        inputMapping: z.record(z.string()),
        transformExpression: z.string().optional(),
      }).optional(),
    })),
    errorHandling: z.object({
      onStepFailure: z.enum(["abort", "continue", "retry"]),
      maxWorkflowRetries: z.number(),
      fallbackStepId: z.string().optional(),
      notifyOnFailure: z.boolean(),
    }),
    monitoring: z.object({
      enabled: z.boolean(),
      logLevel: z.enum(["debug", "info", "warn", "error"]),
      metricsEnabled: z.boolean(),
      traceEnabled: z.boolean(),
    }),
    createdAt: z.string().or(z.date()).transform(val => 
      typeof val === 'string' ? new Date(val) : val
    ),
    updatedAt: z.string().or(z.date()).transform(val => 
      typeof val === 'string' ? new Date(val) : val
    ),
  }),
  // Credentials are now optional - server will resolve them from user's stored credentials
  credentials: z.record(z.record(z.string().optional())).optional(),
  // Agent ID for credential binding lookups
  agentId: z.string().optional(),
  initialInput: z.record(z.unknown()).optional(),
  async: z.boolean().optional().default(true),
});

type RunAgentRequest = z.infer<typeof RunAgentRequestSchema>;

interface RunAgentResponse {
  success: boolean;
  workflowId: string;
  runId?: string;
  executionId: string;
  status: string;
  message: string;
  result?: unknown;
  error?: string;
}

// =============================================================================
// TEST MODE SUPPORT
// =============================================================================

/**
 * Get test mode type from request header
 * - 'true': Mock response (UI testing, no Temporal)
 * - 'ingestion': Real Temporal workflow with noopWorkflow (load testing)
 * - null: Production mode
 * 
 * SECURITY: Test mode is ONLY allowed in non-production environments
 */
function getTestMode(request: NextRequest): 'mock' | 'ingestion' | null {
  // CRITICAL: Never allow test mode in production
  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  const testModeHeader = request.headers.get("X-Test-Mode");
  if (testModeHeader === "true") return 'mock';
  if (testModeHeader === "ingestion") return 'ingestion';
  return null;
}

/**
 * Generate mock response for test mode
 * Simulates successful workflow execution without real integrations
 */
function generateTestModeResponse(executionId: string): RunAgentResponse {
  const mockWorkflowId = `test-workflow-${executionId}`;
  return {
    success: true,
    workflowId: mockWorkflowId,
    runId: `test-run-${Date.now()}`,
    executionId,
    status: "completed",
    message: "[TEST MODE] Workflow simulated successfully",
    result: {
      testMode: true,
      simulatedAt: new Date().toISOString(),
      steps: [
        { id: "step-1", status: "completed", durationMs: 50 },
        { id: "step-2", status: "completed", durationMs: 30 },
      ],
    },
  };
}

/**
 * Generate a short unique ID for load test workflows
 */
function nanoid(): string {
  return Math.random().toString(36).substring(2, 10);
}

// =============================================================================
// POST HANDLER - Start Workflow
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<RunAgentResponse>> {
  const startTime = Date.now();
  
  // Check authentication if required
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated) {
      return NextResponse.json(
        { 
          success: false, 
          workflowId: "",
          executionId: "",
          status: "unauthorized",
          message: "Unauthorized",
          error: "Please sign in to access this resource" 
        },
        { status: 401 }
      );
    }
  }

  try {
    // Parse and validate request body
    const body = await request.json();
    const parseResult = RunAgentRequestSchema.safeParse(body);
    
    if (!parseResult.success) {
      log.warn("Validation error", { errors: parseResult.error.errors });
      
      return NextResponse.json(
        {
          success: false,
          workflowId: "",
          executionId: "",
          status: "validation_failed",
          message: "Invalid request body",
          error: parseResult.error.errors.map(e => `${e.path.join(".")}: ${e.message}`).join("; "),
        },
        { status: 400 }
      );
    }
    
    const { manifest, workflowDefinition, credentials, initialInput, async: isAsync } = parseResult.data;
    
    // ==========================================================================
    // WORKER HEALTH CHECK (CRITICAL)
    // ==========================================================================
    // Block execution if worker is not running
    const workerHealth = await checkWorkerHealth();
    if (workerHealth.status !== "healthy") {
      log.error("Worker is not healthy, blocking execution", { 
        healthStatus: workerHealth,
      });
      
      return NextResponse.json(
        {
          success: false,
          workflowId: "",
          executionId: "",
          status: "worker_offline",
          message: "Execution engine is offline",
          error: workerHealth.error || "Temporal worker is not running. Please start the worker service.",
        },
        { status: 503 }
      );
    }
    
    log.info("Worker health check passed, proceeding with execution");
    
    // Generate execution ID
    const executionId = generateExecutionId();
    
    // ==========================================================================
    // TEST MODE HANDLING
    // ==========================================================================
    const testMode = getTestMode(request);
    
    // INGESTION MODE: Start real Temporal workflow with noopWorkflow
    // This tests actual Temporal ingestion throughput
    if (testMode === 'ingestion') {
      console.log(`[API] INGESTION MODE: Starting noopWorkflow for load testing`);
      
      try {
        const client = await getTemporalClient();
        const taskQueue = getTaskQueue();
        const workflowId = `load-test-${nanoid()}`;
        
        const handle = await client.workflow.start("noopWorkflow", {
          taskQueue,
          workflowId,
        });
        
        return NextResponse.json({
          success: true,
          workflowId: handle.workflowId,
          executionId,
          status: "started",
          message: "[INGESTION MODE] noopWorkflow started successfully",
        });
      } catch (error) {
        console.error("[API] Ingestion mode error:", error);
        return NextResponse.json(
          {
            success: false,
            workflowId: "",
            executionId,
            status: "error",
            message: "Failed to start noopWorkflow",
            error: error instanceof Error ? error.message : "Unknown error",
          },
          { status: 503 }
        );
      }
    }
    
    // MOCK MODE: Return mock response for UI/unit tests (no Temporal)
    if (testMode === 'mock') {
      console.log(`[API] MOCK MODE: Simulating workflow execution`);
      
      // Simulate small latency for realistic load testing
      await new Promise(resolve => setTimeout(resolve, Math.random() * 50 + 10));
      
      return NextResponse.json(generateTestModeResponse(executionId));
    }
    
    // ==========================================================================
    // PRODUCTION MODE: Real workflow execution
    // ==========================================================================
    
    console.log(`[API] Starting workflow: ${workflowDefinition.name}`);
    console.log(`[API] Steps: ${workflowDefinition.steps.length}`);
    console.log(`[API] Mode: ${isAsync ? "async" : "sync"}`);
    
    // Resolve credentials from server if not provided by client
    let resolvedCredentials = credentials || {};
    
    // Get authenticated user for credential resolution
    const auth = await getAuthUser();
    
    if (auth.authenticated && auth.userId) {
      // Use agent ID from request, or fall back to workflow definition ID
      const effectiveAgentId = parseResult.data.agentId || workflowDefinition.id;
      
      try {
        // Resolve credentials from user's stored credentials
        const serverCredentials = await resolveWorkflowCredentials(
          auth.userId,
          effectiveAgentId,
          workflowDefinition as unknown as WorkflowDefinition
        );
        
        // Merge: client-provided credentials override server-resolved ones
        resolvedCredentials = {
          ...serverCredentials,
          ...resolvedCredentials,
        };
        
        console.log(`[API] Resolved ${Object.keys(serverCredentials).length} credentials from server`);
      } catch (error) {
        console.warn("[API] Failed to resolve credentials from server:", error);
        // Continue with client-provided credentials
      }
    }
    
    // ==========================================================================
    // EXECUTION MODE DETERMINATION (CRITICAL)
    // ==========================================================================
    // Determine execution mode based on credentials
    const hasCredentials = Object.keys(resolvedCredentials).length > 0;
    const executionMode = determineExecutionMode(hasCredentials);
    
    // Block LIVE execution without credentials
    if (executionMode === ExecutionMode.LIVE && !hasCredentials) {
      log.error("LIVE execution attempted without credentials", {
        executionId,
        workflowId: workflowDefinition.id,
      });
      
      return NextResponse.json(
        {
          success: false,
          workflowId: "",
          executionId,
          status: "missing_credentials",
          message: "LIVE execution requires credentials",
          error: "Cannot execute in LIVE mode without credentials. Provide credentials or use SIMULATION mode.",
        },
        { status: 400 }
      );
    }
    
    // Create execution metadata
    const executionMetadata = createExecutionMetadata(
      executionMode,
      executionId,
      parseResult.data.agentId || workflowDefinition.id,
      auth.userId || undefined
    );
    
    log.info("Execution mode determined", {
      mode: executionMode,
      isLive: executionMetadata.isLive,
      isSimulation: executionMetadata.isSimulation,
      hasCredentials,
    });
    
    // Prepare workflow input
    const workflowInput: WorkflowExecutionInput = {
      manifest,
      workflowDefinition: workflowDefinition as unknown as WorkflowDefinition,
      credentials: resolvedCredentials,
      initialInput: initialInput || {},
      executionId,
      executionMode, // Include execution mode in workflow input
      userId: auth.userId || undefined,
    };
    
    // Start the Temporal workflow
    const { workflowId, runId } = await startWorkflowExecution(workflowInput);
    
    console.log(`[API] Workflow started: ${workflowId} (run: ${runId})`);
    
    if (isAsync) {
      // Return immediately for async execution
      return NextResponse.json({
        success: true,
        workflowId,
        runId,
        executionId,
        status: "started",
        message: `Workflow started successfully. Use GET /api/agent/run?workflowId=${workflowId} to check status.`,
      });
    }
    
    // Synchronous mode - wait for completion
    console.log("[API] Waiting for workflow completion (sync mode)...");
    
    const result = await getWorkflowResult(workflowId);
    const duration = Date.now() - startTime;
    
    console.log(`[API] Workflow completed in ${duration}ms`);
    
    return NextResponse.json({
      success: result.success,
      workflowId,
      runId,
      executionId: result.executionId,
      status: result.state.status,
      message: result.success ? "Workflow completed successfully" : "Workflow failed",
      result: result.finalOutput,
      error: result.error,
    });
    
  } catch (error) {
    console.error("[API] Error starting workflow:", error);
    
    // Handle specific Temporal connection errors
    if (error instanceof Error && error.message.includes("connect")) {
      return NextResponse.json(
        {
          success: false,
          workflowId: "",
          executionId: "",
          status: "connection_failed",
          message: "Failed to connect to Temporal server",
          error: "Temporal server is not available. Ensure the server is running.",
        },
        { status: 503 }
      );
    }
    
    return NextResponse.json(
      {
        success: false,
        workflowId: "",
        executionId: "",
        status: "error",
        message: "Failed to start workflow",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// =============================================================================
// GET HANDLER - Check Workflow Status
// =============================================================================

const GetStatusRequestSchema = z.object({
  workflowId: z.string().min(1, "workflowId is required"),
  includeResult: z.string().optional().transform(val => val === "true"),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    const parseResult = GetStatusRequestSchema.safeParse({
      workflowId: searchParams.get("workflowId"),
      includeResult: searchParams.get("includeResult"),
    });
    
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.errors.map(e => e.message).join("; "),
        },
        { status: 400 }
      );
    }
    
    const { workflowId, includeResult } = parseResult.data;
    
    console.log(`[API] Checking workflow status: ${workflowId}`);
    
    // Get workflow status
    const status = await getWorkflowStatus(workflowId);
    
    const response: Record<string, unknown> = {
      success: true,
      workflowId,
      status: status.status,
      startTime: status.startTime?.toISOString(),
      closeTime: status.closeTime?.toISOString(),
      isComplete: status.closeTime !== null,
    };
    
    // Include result if requested and workflow is complete
    if (includeResult && status.closeTime) {
      try {
        const result = await getWorkflowResult(workflowId);
        response.result = result;
      } catch (resultError) {
        response.resultError = resultError instanceof Error 
          ? resultError.message 
          : "Failed to retrieve result";
      }
    }
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error("[API] Error checking workflow status:", error);
    
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
