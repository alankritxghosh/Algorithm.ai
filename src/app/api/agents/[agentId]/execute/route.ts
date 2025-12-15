import { NextRequest, NextResponse } from "next/server";
import { IntegrationExecutor } from "@/lib/integrations/executor";
import { matchIntegrationType } from "@/lib/integrations/registry";
import type { CredentialData, IntegrationType, NodeCredentialBinding } from "@/lib/types/agent-schema";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("execute-api");

/**
 * Agent Execution API
 * POST /api/agents/[agentId]/execute
 * 
 * Executes the agent with provided input and returns the result.
 * Supports real integration execution when credentials are provided.
 * Includes usage tracking for LLM integrations.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const startTime = Date.now();
  let userId: string | null = null;
  
  // Check authentication if required
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    userId = auth.userId;
  }

  try {
    const { agentId } = await params;
    const body = await request.json();
    const { input, credentials, bindings, integrationAction } = body;

    // Log execution start (without sensitive data)
    log.info("Execution started", {
      agentId,
      hasInput: !!input,
      hasCredentials: !!credentials,
      hasBindings: !!bindings,
      integrationType: integrationAction?.type,
      userId,
    });

    // Check if this is a real integration execution
    if (credentials && integrationAction) {
      const result = await executeWithIntegration(
        integrationAction.type as IntegrationType,
        credentials,
        integrationAction.action,
        integrationAction.params || input,
        userId // Pass userId for usage tracking
      );

      const duration = Date.now() - startTime;
      log.info("Integration execution completed", { agentId, duration });

      // Check if budget was exceeded
      if (!result.success && result.metadata?.budgetExceeded) {
        return NextResponse.json({
          success: false,
          error: result.error,
          budgetExceeded: true,
          duration,
        }, { status: 402 }); // 402 Payment Required
      }

      return NextResponse.json({
        success: result.success,
        output: result.data,
        error: result.error,
        executionId: `exec-${Date.now()}`,
        duration,
        mode: "integration",
      });
    }

    // Fallback: Simulate processing delay (1-3 seconds)
    await new Promise((resolve) => 
      setTimeout(resolve, 1000 + Math.random() * 2000)
    );

    // Simulate agent response based on input
    const output = simulateAgentExecution(agentId, input);

    const duration = Date.now() - startTime;

    // Log execution complete
    console.log(`[Agent ${agentId}] Execution completed in ${duration}ms`);

    return NextResponse.json({
      success: true,
      output,
      executionId: `exec-${Date.now()}`,
      duration,
      mode: "simulation",
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`[Agent] Execution failed:`, error);

    return NextResponse.json({
      success: false,
      output: null,
      error: error instanceof Error ? error.message : "Execution failed",
      duration,
    }, { status: 500 });
  }
}

/**
 * Execute an action using real integration credentials
 * Includes usage tracking for LLM integrations when userId is provided
 */
async function executeWithIntegration(
  type: IntegrationType,
  credentials: CredentialData,
  action: string,
  params: Record<string, any>,
  userId: string | null
) {
  const executor = new IntegrationExecutor();
  return executor.execute(type, credentials, action, params, {
    userId: userId || undefined,
    metadata: {
      source: 'agent-execution',
    },
  });
}

/**
 * Simulate agent execution for MVP
 * In production, this would dynamically execute the generated TypeScript code
 */
function simulateAgentExecution(
  agentId: string, 
  input: Record<string, any>
): Record<string, any> {
  // Handle chat-style input
  if (input.message) {
    const message = input.message.toLowerCase();
    
    // Simple response patterns
    if (message.includes("hello") || message.includes("hi")) {
      return {
        response: "Hello! I'm your AI agent. How can I help you today?",
        timestamp: new Date().toISOString(),
      };
    }
    
    if (message.includes("help")) {
      return {
        response: "I can help you with various tasks. Just describe what you need and I'll do my best to assist.",
        timestamp: new Date().toISOString(),
      };
    }
    
    if (message.includes("status")) {
      return {
        response: "All systems operational. I'm ready to process your requests.",
        status: "active",
        timestamp: new Date().toISOString(),
      };
    }
    
    // Default response
    return {
      response: `I received your message: "${input.message}". Processing complete.`,
      processed: true,
      timestamp: new Date().toISOString(),
    };
  }

  // Handle automation-style input
  return {
    status: "success",
    input: input,
    result: {
      processed: true,
      items: Object.keys(input).length,
      timestamp: new Date().toISOString(),
    },
    metadata: {
      agentId,
      executedAt: new Date().toISOString(),
      version: "1.0.0",
    },
  };
}

/**
 * GET handler for execution status/history
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  
  // Return mock execution history
  return NextResponse.json({
    agentId,
    executions: [
      {
        id: "exec-1",
        status: "success",
        startedAt: new Date(Date.now() - 3600000).toISOString(),
        duration: 1234,
      },
      {
        id: "exec-2",
        status: "success",
        startedAt: new Date(Date.now() - 1800000).toISOString(),
        duration: 2345,
      },
    ],
    total: 2,
  });
}
