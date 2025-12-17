"use server";

import { ProjectManifestSchema, type PartialManifest } from "@/lib/types/agent-schema";
import { getGemini25Pro } from "@/lib/ai/gemini-client";
import { INTERVIEWER_SYSTEM_PROMPT, MAX_INTERVIEW_QUESTIONS } from "@/lib/ai/prompts";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";

/**
 * Server Action: Process Interview Message
 * 
 * This action:
 * 1. Takes user message + current manifest + question count
 * 2. Calls Gemini 2.0 Flash (Interview Agent)
 * 3. Extracts structured manifest updates
 * 4. Generates next question
 * 5. Determines if ready for sign-off (forced after 5 questions)
 * 6. Tracks usage for billing
 */
export async function processInterviewMessage(
  userMessage: string,
  currentManifest: PartialManifest,
  questionCount: number = 0
): Promise<{
  manifestUpdate: PartialManifest;
  response: string;
  nextPhase: "PROBING" | "READY_FOR_SIGNOFF";
}> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  try {
    const model = getGemini25Pro();
    
    // Calculate remaining questions (this will be the next question if we continue probing)
    const nextQuestionNumber = questionCount + 1;
    const isLastQuestion = nextQuestionNumber === MAX_INTERVIEW_QUESTIONS;
    
    // Build conversation context with question tracking
    const conversationContext = `
Current Manifest State:
${JSON.stringify(currentManifest, null, 2)}

User Message: ${userMessage}

QUESTION TRACKING:
- Questions asked so far: ${questionCount}
- This will be question #${nextQuestionNumber} of ${MAX_INTERVIEW_QUESTIONS} maximum
- ${isLastQuestion ? "THIS IS YOUR LAST QUESTION - After this, you MUST set nextPhase to READY_FOR_SIGNOFF" : `Remaining questions after this: ${MAX_INTERVIEW_QUESTIONS - nextQuestionNumber}`}
`;

    const prompt = `${INTERVIEWER_SYSTEM_PROMPT}

${conversationContext}

Analyze the user's message and respond with the JSON format specified above.${isLastQuestion ? " Remember: This is your FINAL question - make it count and set nextPhase to READY_FOR_SIGNOFF." : ""}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'interview',
        userMessage: userMessage.slice(0, 100), // First 100 chars for context
      }).catch(err => console.error('Usage tracking failed:', err));
    }
    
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
    
    // Force READY_FOR_SIGNOFF after MAX_INTERVIEW_QUESTIONS, regardless of AI response
    const forceSignoff = nextQuestionNumber > MAX_INTERVIEW_QUESTIONS;
    
    const nextPhase: "PROBING" | "READY_FOR_SIGNOFF" = 
      forceSignoff 
        ? "READY_FOR_SIGNOFF" 
        : (parsed.nextPhase || (hasGoal && (hasIntegrations || hasTriggers) ? "READY_FOR_SIGNOFF" : "PROBING"));
    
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

