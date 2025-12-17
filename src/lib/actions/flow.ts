"use server";

import { AgentResponseSchema, type GraphChange } from "@/lib/types/agent-schema";
import { getGemini25Pro } from "@/lib/ai/gemini-client";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";

const FLOW_BUILDER_SYSTEM_PROMPT = `You are an AI workflow designer assistant. Your job is to help users build workflow graphs by suggesting nodes and connections.

When a user describes what they want, analyze their request and respond with:
1. A conversational response explaining what you're adding
2. Proposed graph changes (nodes, connections, configurations)

RESPONSE FORMAT (JSON):
{
  "chatResponse": "string - Natural language response to the user",
  "proposedGraphChanges": [
    {
      "action": "ADD_NODE" | "CONNECT_NODES" | "UPDATE_CONFIG",
      "nodeType": "trigger" | "action" | "logic",
      "nodeId": "string (for updates/connections)",
      "service": "string (e.g., 'gmail', 'slack', 'openai')",
      "label": "string - Node label",
      "position": { "x": number, "y": number },
      "config": { "key": "value" },
      "sourceNodeId": "string (for CONNECT_NODES)",
      "targetNodeId": "string (for CONNECT_NODES)",
      "rationale": "string - Why this change is needed"
    }
  ]
}

RULES:
- For ADD_NODE: Include nodeType, service, label, position, config, and rationale
- For CONNECT_NODES: Include sourceNodeId, targetNodeId, and rationale
- For UPDATE_CONFIG: Include nodeId, config, and rationale
- Position nodes horizontally with ~300px spacing
- Always explain your suggestions clearly in chatResponse
- Keep configs minimal and practical

Example:
User: "Add a Gmail trigger that watches for emails from customers"
Response:
{
  "chatResponse": "I'll add a Gmail trigger that monitors incoming emails. It will filter for messages from your customers.",
  "proposedGraphChanges": [
    {
      "action": "ADD_NODE",
      "nodeType": "trigger",
      "service": "gmail",
      "label": "Watch Customer Emails",
      "position": { "x": 100, "y": 200 },
      "config": {
        "filter": "from:customer@example.com",
        "labelIds": ["INBOX"]
      },
      "rationale": "Monitors Gmail inbox for new emails from customers to trigger the workflow"
    }
  ]
}`;

/**
 * Server Action: Process Flow Building Message
 * 
 * Takes user input about workflow design and returns:
 * 1. Chat response
 * 2. Proposed graph changes (ghost nodes)
 */
export async function processFlowMessage(
  userMessage: string,
  currentNodes: Array<{ id: string; type: string; label: string }>,
  currentEdges: Array<{ source: string; target: string }>
): Promise<{
  chatResponse: string;
  proposedChanges: GraphChange[];
}> {
  const auth = await getAuthUser();
  const userId = auth.userId;

  try {
    const model = getGemini25Pro();
    
    const context = `
Current Workflow State:
Nodes: ${JSON.stringify(currentNodes, null, 2)}
Edges: ${JSON.stringify(currentEdges, null, 2)}

User Message: ${userMessage}

Analyze the user's request and suggest appropriate graph changes.
`;

    const prompt = `${FLOW_BUILDER_SYSTEM_PROMPT}

${context}

Respond with the JSON format specified above.`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Track usage for billing
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'flow_builder',
        userMessage: userMessage.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }
    
    // Parse JSON response
    let parsed: { chatResponse?: string; proposedGraphChanges?: GraphChange[] };
    
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
        const validated = AgentResponseSchema.safeParse(parsed);
        
        if (validated.success) {
          return {
            chatResponse: validated.data.chatResponse,
            proposedChanges: validated.data.proposedGraphChanges || [],
          };
        }
      }
      throw new Error("No valid JSON found");
    } catch (parseError) {
      console.error("Failed to parse flow response:", parseError);
      console.error("Raw response:", responseText);
      
      return {
        chatResponse: responseText || "I understand. Let me help you build that workflow.",
        proposedChanges: [],
      };
    }
  } catch (error) {
    console.error("Error processing flow message:", error);
    
    return {
      chatResponse: "I encountered an issue. Could you try rephrasing that?",
      proposedChanges: [],
    };
  }
}
