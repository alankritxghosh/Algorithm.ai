"use server";

import { ProjectManifestSchema, type PartialManifest } from "@/lib/types/agent-schema";
import { getGemini25Pro } from "@/lib/ai/gemini-client";
import { INTERVIEWER_SYSTEM_PROMPT } from "@/lib/ai/prompts";

/**
 * Server Action: Process Interview Message
 * 
 * This action:
 * 1. Takes user message + current manifest
 * 2. Calls Gemini 2.0 Flash (Interview Agent)
 * 3. Extracts structured manifest updates
 * 4. Generates next question
 * 5. Determines if ready for sign-off
 */
export async function processInterviewMessage(
  userMessage: string,
  currentManifest: PartialManifest
): Promise<{
  manifestUpdate: PartialManifest;
  response: string;
  nextPhase: "PROBING" | "READY_FOR_SIGNOFF";
}> {
  try {
    const model = getGemini25Pro();
    
    // Build conversation context
    const conversationContext = `
Current Manifest State:
${JSON.stringify(currentManifest, null, 2)}

User Message: ${userMessage}
`;

    const prompt = `${INTERVIEWER_SYSTEM_PROMPT}

${conversationContext}

Analyze the user's message and respond with the JSON format specified above.`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Extract JSON from response
    let parsed: {
      manifestUpdate?: PartialManifest;
      response?: string;
      nextPhase?: "PROBING" | "READY_FOR_SIGNOFF";
    };
    
    try {
      // Try to find JSON in the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found in response");
      }
    } catch (parseError) {
      console.error("Failed to parse JSON from Gemini response:", parseError);
      console.error("Raw response:", responseText);
      
      // Fallback: use simple extraction
      return {
        manifestUpdate: {},
        response: responseText || "I understand. Can you tell me more about what you need?",
        nextPhase: "PROBING",
      };
    }
    
    // Validate manifest update
    const manifestUpdate = parsed.manifestUpdate || {};
    const validated = ProjectManifestSchema.partial().safeParse(manifestUpdate);
    
    if (!validated.success) {
      console.error("Manifest validation failed:", validated.error);
    }
    
    // Determine next phase
    const hasGoal = currentManifest.goal || manifestUpdate.goal;
    const hasIntegrations = 
      (manifestUpdate.integrations?.length ?? 0) > 0 || 
      (currentManifest.integrations?.length ?? 0) > 0;
    const hasTriggers = 
      (manifestUpdate.triggers?.length ?? 0) > 0 || 
      (currentManifest.triggers?.length ?? 0) > 0;
    
    const nextPhase: "PROBING" | "READY_FOR_SIGNOFF" = 
      parsed.nextPhase || (hasGoal && (hasIntegrations || hasTriggers) ? "READY_FOR_SIGNOFF" : "PROBING");
    
    return {
      manifestUpdate: validated.success ? validated.data : manifestUpdate,
      response: parsed.response || responseText || "I understand. Can you tell me more?",
      nextPhase,
    };
  } catch (error) {
    console.error("Error processing interview message:", error);
    
    // Return safe fallback
    return {
      manifestUpdate: {},
      response: "I encountered an issue processing that. Could you rephrase your request?",
      nextPhase: "PROBING",
    };
  }
}

