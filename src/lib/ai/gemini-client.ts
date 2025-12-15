import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("gemini-client");

/**
 * Lazy-initialized Gemini client
 * This prevents the app from crashing at import time if the API key is not set
 */
let geminiClient: GoogleGenerativeAI | null = null;

/**
 * Get the Gemini client, initializing it if necessary
 * @throws Error if GOOGLE_GENERATIVE_AI_API_KEY is not set
 */
function getClient(): GoogleGenerativeAI {
  if (!geminiClient) {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "GOOGLE_GENERATIVE_AI_API_KEY is not set in environment variables. " +
        "Please add it to your .env.local file."
      );
    }
    geminiClient = new GoogleGenerativeAI(apiKey);
    log.info("Gemini client initialized");
  }
  return geminiClient;
}

/**
 * Check if Gemini is configured
 */
export function isGeminiConfigured(): boolean {
  return !!process.env.GOOGLE_GENERATIVE_AI_API_KEY;
}

/**
 * Get Gemini 2.0 Flash (Experimental) model for interview agent
 * This is the latest available model for conversational tasks
 */
export function getGemini25Pro(): GenerativeModel {
  return getClient().getGenerativeModel({ 
    model: "gemini-2.0-flash-exp",
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      topK: 40,
    },
  });
}

/**
 * Get Gemini 3 Pro model for architect agent
 * Falls back to Gemini 2.0 Flash if Gemini 3 is not available
 */
export function getGemini3Pro(): GenerativeModel {
  // Gemini 3 Pro is not yet available via API
  // Using Gemini 2.0 Flash with enhanced settings for architect tasks
  return getClient().getGenerativeModel({ 
    model: "gemini-2.0-flash-exp",
    generationConfig: {
      temperature: 0.3, // Lower temperature for more focused, analytical responses
      topP: 0.9,
      topK: 40,
    },
  });
}

/**
 * Check available models
 */
export async function checkAvailableModels(): Promise<string[]> {
  if (!isGeminiConfigured()) {
    log.warn("Gemini API key not configured, skipping model check");
    return [];
  }

  try {
    const client = getClient();
    // List available models (this is a helper function)
    // Note: The SDK doesn't have a direct listModels method, so we'll test common ones
    const modelsToTest = [
      "gemini-3.0-pro",
      "gemini-2.0-flash-exp",
      "gemini-1.5-pro",
      "gemini-1.5-flash",
    ];
    
    const available: string[] = [];
    
    for (const modelName of modelsToTest) {
      try {
        const model = client.getGenerativeModel({ model: modelName });
        // Test with a simple prompt
        await model.generateContent("test");
        available.push(modelName);
      } catch {
        // Model not available, skip
      }
    }
    
    return available;
  } catch (error) {
    log.error("Error checking models", { error: error instanceof Error ? error.message : error });
    return ["gemini-1.5-pro"]; // Default fallback
  }
}

// Legacy export for backward compatibility
export { getClient as geminiClient };
