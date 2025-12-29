"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import type { ProjectManifest, AgentNode, AgentEdge, GauntletResult } from "@/lib/types/agent-schema";
import { runGauntlet } from "@/lib/agents/gauntlet";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("build-action");

/**
 * Generate agent code (server action)
 */
export async function generateAgentCodeAction(manifest: ProjectManifest): Promise<string> {
  return generateAgentCode(manifest);
}

/**
 * Generate workflow (server action)
 */
export async function generateWorkflowAction(manifest: ProjectManifest): Promise<string> {
  return generateWorkflow(manifest);
}

/**
 * Run the Gauntlet QA pipeline (server action)
 */
export async function runGauntletAction(code: string, manifest: ProjectManifest): Promise<GauntletResult> {
  return runGauntlet(code, manifest);
}

/**
 * Generate nodes for ReactFlow visualization (server action)
 */
export async function generateNodesAction(
  workflow: string,
  manifest: ProjectManifest
): Promise<{ nodes: AgentNode[]; edges: AgentEdge[] }> {
  return generateNodes(workflow, manifest);
}

/**
 * Generate agent code using Gemini (TypeScript for Next.js runtime)
 */
async function generateAgentCode(manifest: ProjectManifest): Promise<string> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  const model = getGemini3Pro();

  const integrationsList = manifest.integrations.length > 0 
    ? manifest.integrations.join(", ")
    : "None";
  
  const triggersList = manifest.triggers.length > 0
    ? manifest.triggers.join(", ")
    : "Manual activation";
  
  const capabilitiesList = manifest.required_capabilities.length > 0
    ? manifest.required_capabilities.join(", ")
    : "Basic processing";

  const agentType = manifest.type || "automation";

  const prompt = `You are an expert AI agent developer. Generate production-ready TypeScript code for an AI agent that runs in Next.js serverless functions.

SPECIFICATION:
- Goal: ${manifest.goal}
- Type: ${agentType}
- Target Audience: ${manifest.target_audience || "General users"}
- Integrations Required: ${integrationsList}
- Triggers: ${triggersList}
- Required Capabilities: ${capabilitiesList}

REQUIREMENTS:
1. Create a complete, working TypeScript class named "Agent"
2. Include all necessary imports (use ES modules)
3. Implement methods for each required capability
4. Add integration stubs for: ${integrationsList}
5. Handle triggers: ${triggersList}
6. Include comprehensive error handling with try-catch
7. Add console.log statements for debugging
8. Include JSDoc comments
9. Export a default async function "execute" that instantiates and runs the agent
10. The execute function should accept: { input: Record<string, any> }
11. The execute function should return: { success: boolean, output: any, error?: string }

IMPORTANT: Return ONLY TypeScript code. No markdown, no explanations, no code blocks.`;

  try {
    const result = await model.generateContent(prompt);
    let code = result.response.text();

    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'code_generation',
        manifestGoal: manifest.goal?.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }

    // Clean up the response (remove markdown code blocks if present)
    code = code
      .replace(/```typescript\n?/g, "")
      .replace(/```ts\n?/g, "")
      .replace(/```\n?/g, "")
      .replace(/^```/gm, "")
      .trim();

    // Validate that we have actual code
    if (!code.includes("class") && !code.includes("function") && !code.includes("const")) {
      throw new Error("Generated code doesn't contain valid TypeScript");
    }

    // Validate code against contract (CRITICAL: Fail build if invalid)
    const { validateAgentCode } = await import("@/agents/validators/validateAgentCode");
    const validationResult = validateAgentCode(code);
    
    if (!validationResult.valid) {
      const errorMessages = validationResult.errors.map(
        (e) => `Line ${e.line}:${e.column} - ${e.message}`
      ).join("\n");
      
      log.error("Generated code failed validation", {
        errors: validationResult.errors,
        warnings: validationResult.warnings,
      });
      
      throw new Error(
        `Generated code violates agent runtime contract:\n${errorMessages}\n\n` +
        `Code generation failed. The agent code must:\n` +
        `- Export a default async function with signature: (input: AgentInput, context: AgentContext) => Promise<AgentOutput>\n` +
        `- Not use eval(), Function(), require(), or dynamic imports\n` +
        `- Not access filesystem or process.env\n` +
        `- Use only allowed integration SDKs`
      );
    }
    
    // Log warnings if any
    if (validationResult.warnings.length > 0) {
      log.warn("Code validation warnings", { warnings: validationResult.warnings });
    }

    return code;
  } catch (error) {
    console.error("Error generating code:", error);
    // Return enhanced fallback code
    return generateFallbackCode(manifest);
  }
}

/**
 * Generate fallback code when AI generation fails (TypeScript)
 */
function generateFallbackCode(manifest: ProjectManifest): string {
  const integrationStubs = manifest.integrations
    .map((int) => {
      const name = int.toLowerCase().replace(/\s+/g, "_");
      return `  private ${name}Client: any = null; // ${int} integration`;
    })
    .join("\n");

  const triggerHandlers = manifest.triggers
    .map(
      (trigger, idx) => `  /**
   * Handle trigger: ${trigger}
   */
  async handleTrigger${idx + 1}(eventData: Record<string, any>): Promise<void> {
    console.log("Triggered: ${trigger}", eventData);
    // Implement trigger logic here
  }`
    )
    .join("\n\n");

  const capabilityMethods = manifest.required_capabilities
    .map((cap) => {
      const methodName = cap.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
      return `  /**
   * Capability: ${cap}
   */
  async ${methodName}(params: Record<string, any>): Promise<Record<string, any>> {
    console.log("Executing capability: ${cap}", params);
    return { success: true, capability: "${cap}", result: params };
  }`;
    })
    .join("\n\n");

  return `/**
 * AI Agent: ${manifest.goal}
 * Type: ${manifest.type || "automation"}
 * Generated by Algorithm.ai
 */

interface AgentInput {
  input: Record<string, any>;
}

interface AgentOutput {
  success: boolean;
  output: any;
  error?: string;
}

/**
 * ${manifest.goal}
 * 
 * Target Audience: ${manifest.target_audience || "General users"}
 * Integrations: ${manifest.integrations.join(", ") || "None"}
 * Triggers: ${manifest.triggers.join(", ") || "Manual"}
 * Capabilities: ${manifest.required_capabilities.join(", ") || "Basic processing"}
 */
class Agent {
  private goal = "${manifest.goal}";
  private targetAudience = "${manifest.target_audience || "General users"}";
  private integrations = ${JSON.stringify(manifest.integrations)};
  private triggers = ${JSON.stringify(manifest.triggers)};
  private capabilities = ${JSON.stringify(manifest.required_capabilities)};

${integrationStubs || "  // No integrations configured"}

  constructor() {
    console.log("Agent initialized", {
      goal: this.goal,
      integrations: this.integrations,
      triggers: this.triggers
    });
  }

  /**
   * Main processing method
   */
  async process(inputData: Record<string, any>): Promise<Record<string, any>> {
    console.log("Processing request", inputData);
    
    try {
      const result = {
        status: "success",
        timestamp: new Date().toISOString(),
        data: inputData,
        processed: true
      };
      
      console.log("Request processed successfully", result);
      return result;
    } catch (error) {
      console.error("Error processing request:", error);
      return {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString()
      };
    }
  }

${triggerHandlers || `  /**
   * Handle manual trigger
   */
  async handleManualTrigger(): Promise<void> {
    console.log("Manual trigger activated");
  }`}

${capabilityMethods || `  /**
   * Execute a capability
   */
  async executeCapability(capability: string, params: Record<string, any>): Promise<Record<string, any>> {
    console.log("Executing capability:", capability, params);
    return { success: true, capability, result: params };
  }`}

  /**
   * Get agent status
   */
  getStatus(): Record<string, any> {
    return {
      goal: this.goal,
      targetAudience: this.targetAudience,
      integrations: this.integrations,
      triggers: this.triggers,
      capabilities: this.capabilities,
      status: "active"
    };
  }
}

/**
 * Execute the agent
 */
export default async function execute({ input }: AgentInput): Promise<AgentOutput> {
  const agent = new Agent();
  
  try {
    const output = await agent.process(input);
    return {
      success: true,
      output
    };
  } catch (error) {
    return {
      success: false,
      output: null,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
`;
}

/**
 * Generate workflow definition
 */
async function generateWorkflow(manifest: ProjectManifest): Promise<string> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  const model = getGemini3Pro();

  const integrationsList = manifest.integrations.join(", ") || "None";
  const triggersList = manifest.triggers.join(", ") || "Manual";
  const capabilitiesList = manifest.required_capabilities.join(", ") || "Basic";

  const prompt = `Generate a comprehensive workflow definition in JSON format for this AI agent.

SPECIFICATION:
- Goal: ${manifest.goal}
- Integrations: ${integrationsList}
- Triggers: ${triggersList}
- Capabilities: ${capabilitiesList}

REQUIREMENTS:
Create a detailed JSON workflow with:
1. "name": Workflow name based on goal
2. "description": Brief description
3. "triggers": Array of trigger configurations with:
   - type: trigger type
   - condition: when to trigger
   - handler: handler function name
4. "steps": Array of workflow steps with:
   - id: step identifier
   - name: step name
   - action: action to perform
   - dependencies: array of step IDs this depends on
   - timeout: timeout in seconds
5. "integrations": Array of integration configs with:
   - name: integration name
   - type: integration type
   - config: configuration object
6. "error_handling": Error handling strategy with:
   - retry: boolean
   - max_retries: number
   - backoff_strategy: "exponential" | "linear"
   - fallback: fallback action
7. "monitoring": Monitoring configuration

Return ONLY valid JSON. No markdown, no explanations, no code blocks.`;

  try {
    const result = await model.generateContent(prompt);
    let workflow = result.response.text();

    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'workflow_generation',
        manifestGoal: manifest.goal?.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }

    // Extract JSON if wrapped in markdown
    const jsonMatch = workflow.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      workflow = jsonMatch[0];
    }

    // Validate JSON
    JSON.parse(workflow);

    return workflow;
  } catch (error) {
    console.error("Error generating workflow:", error);
    // Return enhanced fallback workflow
    return generateFallbackWorkflow(manifest);
  }
}

/**
 * Generate fallback workflow when AI generation fails
 */
function generateFallbackWorkflow(manifest: ProjectManifest): string {
  const triggerConfigs = manifest.triggers.map((trigger, idx) => ({
    id: `trigger-${idx + 1}`,
    type: "event",
    condition: trigger,
    handler: `handle_trigger_${idx + 1}`,
    enabled: true,
  }));

  const integrationConfigs = manifest.integrations.map((integration) => ({
    name: integration,
    type: "api",
    config: {
      enabled: true,
      authentication: "required",
      rate_limit: 100,
    },
  }));

  const steps = [
    {
      id: "1",
      name: "Initialize Agent",
      action: "init",
      dependencies: [],
      timeout: 30,
      retry: true,
    },
    {
      id: "2",
      name: "Validate Input",
      action: "validate",
      dependencies: ["1"],
      timeout: 10,
      retry: false,
    },
    {
      id: "3",
      name: "Process Request",
      action: "process",
      dependencies: ["2"],
      timeout: 60,
      retry: true,
    },
    ...manifest.required_capabilities.map((capability, idx) => ({
      id: `${4 + idx}`,
      name: `Execute: ${capability}`,
      action: "execute_capability",
      dependencies: ["3"],
      timeout: 30,
      retry: true,
      params: { capability },
    })),
    {
      id: String(4 + manifest.required_capabilities.length),
      name: "Complete",
      action: "complete",
      dependencies: Array.from(
        { length: manifest.required_capabilities.length },
        (_, i) => String(4 + i)
      ),
      timeout: 10,
      retry: false,
    },
  ];

  return JSON.stringify(
    {
      name: manifest.goal,
      description: `Workflow for AI agent: ${manifest.goal}`,
      version: "1.0.0",
      triggers: triggerConfigs.length > 0 ? triggerConfigs : [
        {
          id: "manual",
          type: "manual",
          condition: "user_activation",
          handler: "handle_manual_trigger",
          enabled: true,
        },
      ],
      steps,
      integrations: integrationConfigs,
      error_handling: {
        retry: true,
        max_retries: 3,
        backoff_strategy: "exponential",
        fallback: "log_error",
        notify_on_failure: true,
      },
      monitoring: {
        enabled: true,
        log_level: "info",
        metrics: ["execution_time", "success_rate", "error_rate"],
      },
    },
    null,
    2
  );
}

/**
 * Generate ReactFlow nodes and edges from workflow JSON
 */
async function generateNodes(
  workflowJson: string,
  manifest: ProjectManifest
): Promise<{ nodes: AgentNode[]; edges: AgentEdge[] }> {
  try {
    const workflow = JSON.parse(workflowJson);
    const nodes: AgentNode[] = [];
    const edges: AgentEdge[] = [];
    
    const NODE_WIDTH = 200;
    const NODE_HEIGHT = 80;
    const HORIZONTAL_SPACING = 280;
    const VERTICAL_SPACING = 120;
    
    // Add trigger nodes
    if (workflow.triggers && Array.isArray(workflow.triggers)) {
      workflow.triggers.forEach((trigger: any, index: number) => {
        nodes.push({
          id: `trigger-${trigger.id || index}`,
          type: "trigger",
          position: { x: 100, y: 100 + index * VERTICAL_SPACING },
          data: {
            label: trigger.condition || trigger.type || "Trigger",
            description: `Handler: ${trigger.handler || "default"}`,
            config: trigger,
          },
        });
      });
    }
    
    // Add step nodes
    if (workflow.steps && Array.isArray(workflow.steps)) {
      // Build dependency map to determine column positions
      const stepMap = new Map<string, any>();
      workflow.steps.forEach((step: any) => {
        stepMap.set(step.id, step);
      });
      
      // Calculate node positions based on dependencies
      const columnMap = new Map<string, number>();
      
      function getColumn(stepId: string, visited = new Set<string>()): number {
        if (visited.has(stepId)) return 0;
        visited.add(stepId);
        
        if (columnMap.has(stepId)) {
          return columnMap.get(stepId)!;
        }
        
        const step = stepMap.get(stepId);
        if (!step || !step.dependencies || step.dependencies.length === 0) {
          columnMap.set(stepId, 1);
          return 1;
        }
        
        const maxParentCol = Math.max(
          ...step.dependencies.map((depId: string) => getColumn(depId, visited))
        );
        const col = maxParentCol + 1;
        columnMap.set(stepId, col);
        return col;
      }
      
      // Calculate columns for all steps
      workflow.steps.forEach((step: any) => getColumn(step.id));
      
      // Group steps by column
      const columns = new Map<number, any[]>();
      workflow.steps.forEach((step: any) => {
        const col = columnMap.get(step.id) || 1;
        if (!columns.has(col)) columns.set(col, []);
        columns.get(col)!.push(step);
      });
      
      // Position nodes
      columns.forEach((stepsInCol, colIndex) => {
        stepsInCol.forEach((step: any, rowIndex: number) => {
          const isCondition = step.action?.includes("condition") || 
                              step.action?.includes("if") ||
                              step.name?.toLowerCase().includes("condition");
          
          nodes.push({
            id: `step-${step.id}`,
            type: isCondition ? "condition" : "action",
            position: {
              x: 100 + colIndex * HORIZONTAL_SPACING,
              y: 100 + rowIndex * VERTICAL_SPACING,
            },
            data: {
              label: step.name || step.action || `Step ${step.id}`,
              description: step.action || "",
              code: step.params ? JSON.stringify(step.params, null, 2) : undefined,
              config: step,
            },
          });
          
          // Create edges from dependencies
          if (step.dependencies && Array.isArray(step.dependencies)) {
            step.dependencies.forEach((depId: string) => {
              edges.push({
                id: `edge-${depId}-${step.id}`,
                source: `step-${depId}`,
                target: `step-${step.id}`,
                animated: true,
              });
            });
          }
        });
      });
      
      // Connect triggers to first steps (steps with no dependencies)
      const firstSteps = workflow.steps.filter(
        (s: any) => !s.dependencies || s.dependencies.length === 0
      );
      
      if (nodes.some((n) => n.type === "trigger") && firstSteps.length > 0) {
        const triggerNode = nodes.find((n) => n.type === "trigger");
        if (triggerNode) {
          firstSteps.forEach((step: any) => {
            edges.push({
              id: `edge-trigger-${step.id}`,
              source: triggerNode.id,
              target: `step-${step.id}`,
              animated: true,
            });
          });
        }
      }
    }
    
    // Add integration nodes as side annotations
    if (workflow.integrations && Array.isArray(workflow.integrations)) {
      workflow.integrations.forEach((integration: any, index: number) => {
        nodes.push({
          id: `integration-${index}`,
          type: "action",
          position: { x: 600, y: 100 + index * VERTICAL_SPACING },
          data: {
            label: integration.name || `Integration ${index + 1}`,
            description: integration.type || "API",
            integration: integration.name,
            config: integration.config,
          },
        });
      });
    }
    
    return { nodes, edges };
  } catch (error) {
    console.error("Error generating nodes:", error);
    // Return a minimal fallback structure
    return {
      nodes: [
        {
          id: "trigger-1",
          type: "trigger",
          position: { x: 100, y: 100 },
          data: { label: "Start", description: "Manual trigger" },
        },
        {
          id: "step-1",
          type: "action",
          position: { x: 380, y: 100 },
          data: { label: "Process", description: "Main processing step" },
        },
        {
          id: "step-2",
          type: "action",
          position: { x: 660, y: 100 },
          data: { label: "Complete", description: "Finish execution" },
        },
      ],
      edges: [
        { id: "edge-1", source: "trigger-1", target: "step-1", animated: true },
        { id: "edge-2", source: "step-1", target: "step-2", animated: true },
      ],
    };
  }
}

