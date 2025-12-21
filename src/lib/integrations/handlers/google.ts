/**
 * Google Gemini Integration Handler
 * 
 * Handles API calls to Google's Gemini 2.5 Series models using Vercel AI SDK.
 * Supports text generation and vision capabilities.
 */

import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

export interface GoogleAction {
  action: "generate" | "analyze_image";
  params: {
    prompt: string;
    model: "gemini-2.5-pro" | "gemini-2.5-flash";
    system?: string; // Critical for Agent Persona
    image_url?: string;
    maxTokens?: number;
    temperature?: number;
  };
}

/**
 * Safety settings for Google models
 */
const SAFETY_SETTINGS = [
  {
    category: "HARM_CATEGORY_DANGEROUS_CONTENT" as const,
    threshold: "BLOCK_ONLY_HIGH" as const,
  },
];

/**
 * Execute a Google Gemini API call
 */
export async function executeGoogle(
  credentials: CredentialData,
  actionConfig: GoogleAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  if (!credentials.apiKey) {
    return {
      success: false,
      error: "Google API key is required",
    };
  }

  // Validate action parameter
  if (action !== "generate" && action !== "analyze_image") {
    return {
      success: false,
      error: `Unknown Google action: ${action}. Allowed values are "generate" or "analyze_image".`,
      metadata: {
        duration: 0,
        timestamp: new Date(),
      },
    };
  }

  try {
    const { prompt, model, system, image_url, maxTokens, temperature } = params;

    // Create Google provider with API key
    const googleAI = createGoogleGenerativeAI({
      apiKey: credentials.apiKey,
    });

    // Get the model instance
    // Note: Safety settings may need to be passed via generateText options
    const modelInstance = googleAI(model);

    // Prepare User Content (Standard Vercel AI SDK Format)
    let userContent: Array<{ type: "text"; text: string } | { type: "image"; image: string | URL }>;

    if (image_url && action === "analyze_image") {
      userContent = [
        { type: "text", text: prompt },
        { 
          type: "image", // Vercel SDK uses 'image', NOT 'image_url'
          image: image_url 
        },
      ];
    } else {
      userContent = [{ type: "text", text: prompt }];
    }

    // Call generateText from Vercel AI SDK
    const result = await generateText({
      model: modelInstance as any, // Type compatibility workaround for LanguageModelV2
      system: system, // Pass the persona instructions
      messages: [
        {
          role: "user",
          content: userContent,
        },
      ],
      maxTokens: maxTokens || 1024,
      temperature: temperature ?? 0.7,
    });

    // Extract usage information
    const usage = {
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
    };

    return {
      success: true,
      data: {
        result: result.text,
        usage,
      },
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  } catch (error: unknown) {
    // Handle 404 errors specifically (model not available)
    if (error instanceof Error) {
      if (
        error.message.includes("404") ||
        error.message.includes("not found")
      ) {
        return {
          success: false,
          error:
            "Model not available. Please check your API key permissions. Ensure you have access to Gemini 2.5.",
          metadata: {
            duration: Date.now() - startTime,
            timestamp: new Date(),
          },
        };
      }
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Google API request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test Google connection with a minimal API call
 */
export async function testGoogleConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  return executeGoogle(credentials, {
    action: "generate",
    params: {
      prompt: "Say 'connected' in one word.",
      model: "gemini-2.5-flash",
      maxTokens: 10,
    },
  });
}
