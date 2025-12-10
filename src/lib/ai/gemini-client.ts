import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

if (!apiKey) {
  throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set in environment variables");
}

export const geminiClient = new GoogleGenerativeAI(apiKey);

/**
 * Get Gemini 2.0 Flash (Experimental) model for interview agent
 * This is the latest available model for conversational tasks
 */
export const getGemini25Pro = () => {
  return geminiClient.getGenerativeModel({ 
    model: "gemini-2.0-flash-exp",
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      topK: 40,
    },
  });
};

/**
 * Get Gemini 3 Pro model for architect agent
 * Falls back to Gemini 2.0 Flash if Gemini 3 is not available
 */
export const getGemini3Pro = () => {
  // Gemini 3 Pro is not yet available via API
  // Using Gemini 2.0 Flash with enhanced settings for architect tasks
  return geminiClient.getGenerativeModel({ 
    model: "gemini-2.0-flash-exp",
    generationConfig: {
      temperature: 0.3, // Lower temperature for more focused, analytical responses
      topP: 0.9,
      topK: 40,
    },
  });
};

/**
 * Check available models
 */
export async function checkAvailableModels(): Promise<string[]> {
  try {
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
        const model = geminiClient.getGenerativeModel({ model: modelName });
        // Test with a simple prompt
        await model.generateContent("test");
        available.push(modelName);
      } catch {
        // Model not available, skip
      }
    }
    
    return available;
  } catch (error) {
    console.error("Error checking models:", error);
    return ["gemini-1.5-pro"]; // Default fallback
  }
}

