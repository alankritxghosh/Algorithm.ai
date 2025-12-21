/**
 * Google Models Gateway
 * 
 * Defines Gemini 2.5 Series models with safety settings.
 * This is the gateway for all Google AI model interactions.
 */

import { google } from "@ai-sdk/google";

/**
 * Safety settings for Google models
 * Blocks only high-risk dangerous content
 */
const SAFETY_SETTINGS = [
  {
    category: "HARM_CATEGORY_DANGEROUS_CONTENT" as const,
    threshold: "BLOCK_ONLY_HIGH" as const,
  },
];

/**
 * Google Models Configuration
 * 
 * The Brain: gemini-2.5-pro - Best for complex reasoning and analysis
 * The Speed: gemini-2.5-flash - Fast responses for real-time applications
 */
export const GOOGLE_MODELS = {
  pro: google("gemini-2.5-pro", {
    safetySettings: SAFETY_SETTINGS,
  }),
  flash: google("gemini-2.5-flash", {
    safetySettings: SAFETY_SETTINGS,
  }),
} as const;

/**
 * Get a Google model by name
 */
export function getGoogleModel(model: "gemini-2.5-pro" | "gemini-2.5-flash") {
  switch (model) {
    case "gemini-2.5-pro":
      return GOOGLE_MODELS.pro;
    case "gemini-2.5-flash":
      return GOOGLE_MODELS.flash;
    default:
      throw new Error(`Unknown model: ${model}`);
  }
}
