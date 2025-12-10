"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import type { ProjectManifest } from "@/lib/types/agent-schema";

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
 * Generate agent code using Gemini
 */
async function generateAgentCode(manifest: ProjectManifest): Promise<string> {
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

  const prompt = `You are an expert AI agent developer. Generate production-ready Python code for an AI agent.

SPECIFICATION:
- Goal: ${manifest.goal}
- Target Audience: ${manifest.target_audience || "General users"}
- Integrations Required: ${integrationsList}
- Triggers: ${triggersList}
- Required Capabilities: ${capabilitiesList}

REQUIREMENTS:
1. Create a complete, working Python class named "AIAgent"
2. Include all necessary imports (logging, typing, etc.)
3. Implement methods for each required capability
4. Add integration stubs for: ${integrationsList}
5. Handle triggers: ${triggersList}
6. Include comprehensive error handling
7. Add logging throughout
8. Include detailed docstrings
9. Make it production-ready with proper structure

IMPORTANT: Return ONLY the Python code. No markdown, no explanations, no code blocks. Just pure Python code.`;

  try {
    const result = await model.generateContent(prompt);
    let code = result.response.text();

    // Clean up the response (remove markdown code blocks if present)
    code = code
      .replace(/```python\n?/g, "")
      .replace(/```\n?/g, "")
      .replace(/^```/gm, "")
      .trim();

    // Validate that we have actual code
    if (!code.includes("class") && !code.includes("def")) {
      throw new Error("Generated code doesn't contain class or function definitions");
    }

    return code;
  } catch (error) {
    console.error("Error generating code:", error);
    // Return enhanced fallback code
    return generateFallbackCode(manifest);
  }
}

/**
 * Generate fallback code when AI generation fails
 */
function generateFallbackCode(manifest: ProjectManifest): string {
  const integrationsCode = manifest.integrations
    .map((int) => `        self.${int.toLowerCase().replace(/\s+/g, "_")}_client = None  # ${int} integration`)
    .join("\n");

  const triggerHandlers = manifest.triggers
    .map(
      (trigger, idx) => `    def handle_trigger_${idx + 1}(self, event_data: Dict[str, Any]) -> None:
        """Handle trigger: ${trigger}"""
        self.logger.info(f"Triggered: {trigger}", extra={"event_data": event_data})
        # Implement trigger logic here
        pass`
    )
    .join("\n\n");

  return `# AI Agent: ${manifest.goal}
# Generated Agent Code

import logging
from typing import Dict, Any, List, Optional
from datetime import datetime

class AIAgent:
    """
    AI Agent: ${manifest.goal}
    
    Target Audience: ${manifest.target_audience || "General users"}
    Integrations: ${manifest.integrations.join(", ") || "None"}
    Triggers: ${manifest.triggers.join(", ") || "Manual"}
    Capabilities: ${manifest.required_capabilities.join(", ") || "Basic processing"}
    """
    
    def __init__(self):
        """Initialize the AI Agent"""
        self.logger = logging.getLogger(__name__)
        self.logger.setLevel(logging.INFO)
        
        # Configuration
        self.goal = "${manifest.goal}"
        self.target_audience = "${manifest.target_audience || "General users"}"
        self.integrations = ${JSON.stringify(manifest.integrations)}
        self.triggers = ${JSON.stringify(manifest.triggers)}
        self.capabilities = ${JSON.stringify(manifest.required_capabilities)}
        
        # Integration clients
${integrationsCode || "        # No integrations configured"}
        
        self.logger.info("AIAgent initialized", extra={
            "goal": self.goal,
            "integrations": self.integrations,
            "triggers": self.triggers
        })
    
    def process(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Main processing method
        
        Args:
            input_data: Input data dictionary
            
        Returns:
            Processed result dictionary
        """
        self.logger.info("Processing request", extra={"input": input_data})
        
        try:
            # Main processing logic
            result = {
                "status": "success",
                "timestamp": datetime.now().isoformat(),
                "data": input_data,
                "processed": True
            }
            
            self.logger.info("Request processed successfully", extra={"result": result})
            return result
            
        except Exception as e:
            self.logger.error(f"Error processing request: {e}", exc_info=True)
            return {
                "status": "error",
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }
    
${triggerHandlers || "    def handle_manual_trigger(self) -> None:\n        \"\"\"Handle manual activation\"\"\"\n        self.logger.info(\"Manual trigger activated\")\n        # Implement manual trigger logic\n        pass"}
    
    def execute_capability(self, capability: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """
        Execute a specific capability
        
        Args:
            capability: Name of the capability to execute
            params: Parameters for the capability
            
        Returns:
            Execution result
        """
        self.logger.info(f"Executing capability: {capability}", extra={"params": params})
        
        if capability not in self.capabilities:
            return {
                "status": "error",
                "message": f"Capability '{capability}' not available"
            }
        
        # Implement capability execution
        return {
            "status": "success",
            "capability": capability,
            "result": "Capability executed"
        }
    
    def get_status(self) -> Dict[str, Any]:
        """Get agent status"""
        return {
            "goal": self.goal,
            "target_audience": self.target_audience,
            "integrations": self.integrations,
            "triggers": self.triggers,
            "capabilities": self.capabilities,
            "status": "active"
        }
`;
}

/**
 * Generate workflow definition
 */
async function generateWorkflow(manifest: ProjectManifest): Promise<string> {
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

