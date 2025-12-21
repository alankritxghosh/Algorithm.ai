/**
 * Google Models Gateway
 * 
 * Defines Gemini 2.5 Series models.
 * This is the gateway for all Google AI model interactions.
 * 
 * Note: Safety settings should be applied at the generateText level,
 * not at model creation time, as the google() function only accepts
 * the model name as a parameter.
 */

import { google } from "@ai-sdk/google";

/**
 * Google Models Configuration
 * 
 * The Brain: gemini-2.5-pro - Best for complex reasoning and analysis
 * The Speed: gemini-2.5-flash - Fast responses for real-time applications
 */
export const GOOGLE_MODELS = {
  pro: google("gemini-2.5-pro"),
  flash: google("gemini-2.5-flash"),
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
