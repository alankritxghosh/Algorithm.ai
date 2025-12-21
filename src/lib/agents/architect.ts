"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import { ARCHITECT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import type { ProjectManifest } from "@/lib/types/agent-schema";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";
import { generateText } from "ai";
import { GOOGLE_MODELS } from "@/lib/ai/models";
import { tool } from "ai";
import { z } from "zod";
import { ProjectManifestSchema } from "@/lib/types/agent-schema";

export interface ArchitectSummary {
  problemStatement: string;
  proposedSolution: string;
  workflowSteps: string[];
  mermaidDiagram: string;
}

/**
 * Execute the manifest generation tool logic
 * Extracted for use in both SDK tool execution and manual fallback
 */
async function executeManifestGeneration(params: unknown): Promise<ProjectManifest> {
  // Validate and return the manifest
  const validated = ProjectManifestSchema.parse(params);
  return validated;
}

/**
 * Generate Manifest Tool Schema
 * Used by AI SDK to define the generateManifest tool
 */
const generateManifestTool = tool({
  description: "Generate a complete Project Manifest from a user goal. Use this tool IMMEDIATELY when you receive a user goal.",
  parameters: z.object({
    goal: z.string().describe("The primary purpose/goal of the agent"),
    target_audience: z.string().default("General users").describe("Who will use this agent"),
    integrations: z.array(z.string()).default([]).describe("APIs/services needed (e.g., 'Slack', 'Gmail', 'OpenAI')"),
    triggers: z.array(z.string()).default(["manual"]).describe("Events that activate the agent (default: manual)"),
    required_capabilities: z.array(z.string()).default([]).describe("What the agent must be able to do"),
    type: z.enum(["chat", "automation"]).default("automation").describe("Agent type"),
    inputs: z.array(z.object({
      name: z.string(),
      type: z.enum(["string", "number", "boolean", "json"]),
      required: z.boolean(),
      description: z.string().optional(),
      default: z.unknown().optional(),
    })).optional().describe("Input fields for automation agents"),
  }),
  execute: executeManifestGeneration,
});

/**
 * Generate Manifest from User Goal
 * 
 * Uses AI SDK with tool calling to immediately generate a manifest without conversation.
 * The AI is instructed to call the generateManifest tool immediately upon receiving a goal.
 * 
 * @param userGoal - The user's goal/description for the agent
 * @returns A complete ProjectManifest
 */
export async function generateManifestFromGoal(
  userGoal: string
): Promise<ProjectManifest> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  const systemPrompt = `You are a specialized Architect Engine. You do NOT chat. You do NOT ask clarifying questions. You receive a user goal and IMMEDIATELY generate a Project Manifest using the \`generateManifest\` tool. Assume sensible defaults for any missing information (e.g., standard logging, manual triggers).

CRITICAL RULES:
1. When you receive a user goal, IMMEDIATELY call the generateManifest tool
2. Do NOT respond with text - only call the tool
3. Extract all mentioned integrations, triggers, and capabilities from the goal
4. If information is missing, use sensible defaults:
   - target_audience: "General users" if not specified
   - triggers: ["manual"] if not specified
   - type: "automation" unless explicitly a chat agent
   - required_capabilities: Infer from the goal description

The user goal is: ${userGoal}`;

  try {
    const result = await generateText({
      model: GOOGLE_MODELS.pro as any, // Type compatibility workaround for LanguageModelV2
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: userGoal,
        },
      ],
      tools: {
        generateManifest: generateManifestTool,
      },
      toolChoice: "auto", // Bias towards calling the tool
      maxSteps: 2, // Allow tool call (step 1) + execution (step 2)
    });

    // Track usage for billing (non-blocking)
    if (userId && result.usage) {
      // Note: AI SDK result.usage structure is different from Gemini SDK
      // We'll track usage information in metadata
      trackUsage(userId, 'gemini-2.5-pro', undefined, undefined, {
        action: 'manifest_generation',
        userGoal: userGoal.slice(0, 100),
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        totalTokens: result.usage.promptTokens + result.usage.completionTokens,
      }).catch(err => console.error('Usage tracking failed:', err));
    }

    // Extract tool result from toolResults array (populated when maxSteps >= 2)
    if (result.toolResults && result.toolResults.length > 0) {
      const manifestResult = result.toolResults.find(
        (result) => result.toolName === "generateManifest"
      );
      if (manifestResult && manifestResult.result) {
        const manifest = manifestResult.result as ProjectManifest;
        // Validate the manifest
        const validated = ProjectManifestSchema.parse(manifest);
        return validated;
      }
    }

    // Fallback: manually execute tool if toolResults not populated (safety net)
    // This should not happen with maxSteps: 2, but we handle it for robustness
    if (result.toolCalls && result.toolCalls.length > 0) {
      const manifestCall = result.toolCalls.find(
        (call) => call.toolName === "generateManifest"
      );
      if (manifestCall) {
        // Execute the tool manually as a fallback
        const toolResult = await executeManifestGeneration(manifestCall.args);
        return toolResult;
      }
    }

    // Fallback: if tool wasn't called, try to extract from text response
    // This shouldn't happen with toolChoice: "auto", but we handle it
    throw new Error("AI did not call generateManifest tool. This should not happen with toolChoice: auto.");
  } catch (error) {
    console.error("Error generating manifest from goal:", error);
    
    // Return a safe default manifest
    return {
      goal: userGoal || "Manual Execution",
      target_audience: "General users",
      integrations: [],
      triggers: ["manual"],
      required_capabilities: [],
      type: "automation",
    };
  }
}

/**
 * Sanitize Mermaid diagram to fix common syntax issues
 * - Escapes special characters in node labels
 * - Removes problematic characters that break parsing
 */
function sanitizeMermaidDiagram(diagram: string): string {
  // Replace problematic characters in node labels [...]
  let sanitized = diagram.replace(/\[([^\]]+)\]/g, (match, label) => {
    // Remove or replace special characters that break Mermaid
    let cleanLabel = label
      .replace(/[()]/g, '') // Remove parentheses
      .replace(/,/g, ' -') // Replace commas with dashes
      .replace(/"/g, "'") // Replace double quotes with single
      .replace(/\n/g, ' ') // Remove newlines
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
    
    // Truncate very long labels
    if (cleanLabel.length > 40) {
      cleanLabel = cleanLabel.substring(0, 37) + '...';
    }
    
    return `[${cleanLabel}]`;
  });
  
  // Also handle {diamond} nodes
  sanitized = sanitized.replace(/\{([^}]+)\}/g, (match, label) => {
    let cleanLabel = label
      .replace(/[()]/g, '')
      .replace(/,/g, ' -')
      .replace(/"/g, "'")
      .replace(/\n/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    if (cleanLabel.length > 30) {
      cleanLabel = cleanLabel.substring(0, 27) + '...';
    }
    
    return `{${cleanLabel}}`;
  });
  
  return sanitized;
}

/**
 * Architect Agent: Generates comprehensive summary using Gemini 3 Pro
 * Falls back to Gemini 2.0 Flash if Gemini 3 is not available
 */
export async function generateArchitectSummary(
  manifest: ProjectManifest
): Promise<ArchitectSummary> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  try {
    const model = getGemini3Pro();
    
    const prompt = `${ARCHITECT_SYSTEM_PROMPT}

Agent Manifest:
${JSON.stringify(manifest, null, 2)}

Analyze this specification and generate the summary in the JSON format specified above.`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'architect_summary',
        manifestGoal: manifest.goal?.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }
    
    // Extract JSON from response
    let parsed: ArchitectSummary;
    
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }
      
      parsed = JSON.parse(jsonMatch[0]);
      
      // Validate required fields
      if (!parsed.problemStatement || !parsed.proposedSolution) {
        throw new Error("Missing required fields in response");
      }
      
      // Ensure arrays exist
      parsed.workflowSteps = parsed.workflowSteps || [];
      parsed.mermaidDiagram = sanitizeMermaidDiagram(
        parsed.mermaidDiagram || "graph TD\n  A[Start] --> B[Agent Process]\n  B --> C[End]"
      );
      
    } catch (parseError) {
      console.error("Failed to parse architect response:", parseError);
      console.error("Raw response:", responseText);
      
      // Fallback summary
      return {
        problemStatement: manifest.goal || "Build an AI agent to solve a specific problem",
        proposedSolution: `An AI agent that will ${manifest.goal || "perform automated tasks"}. ${
          manifest.integrations.length > 0 
            ? `It will integrate with: ${manifest.integrations.join(", ")}.` 
            : ""
        } ${
          manifest.triggers.length > 0 
            ? `It will be triggered by: ${manifest.triggers.join(", ")}.` 
            : ""
        }`,
        workflowSteps: [
          "Agent receives trigger",
          "Agent processes request",
          "Agent executes required actions",
          "Agent returns result",
        ],
        mermaidDiagram: `graph TD
    A[Trigger Event] --> B[Agent Activated]
    B --> C[Process Request]
    C --> D[Execute Actions]
    D --> E[Return Result]
    E --> F[End]`,
      };
    }
    
    return parsed;
  } catch (error) {
    console.error("Error generating architect summary:", error);
    
    // Return fallback
    return {
      problemStatement: manifest.goal || "Build an AI agent",
      proposedSolution: `An AI agent that will ${manifest.goal || "perform tasks"}`,
      workflowSteps: ["Initialize", "Process", "Execute", "Complete"],
      mermaidDiagram: "graph TD\n  A[Start] --> B[End]",
    };
  }
}

