"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import { ARCHITECT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import type { ProjectManifest } from "@/lib/types/agent-schema";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";

export interface ArchitectSummary {
  problemStatement: string;
  proposedSolution: string;
  workflowSteps: string[];
  mermaidDiagram: string;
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

