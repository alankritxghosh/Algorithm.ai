"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import type { ProjectManifest } from "@/lib/types/agent-schema";
import { getAuthUser } from "@/lib/auth/middleware";
import { trackUsage } from "@/lib/billing";

/**
 * Analyze an error and provide insights
 */
export async function analyzeError(
  code: string,
  errorMessage: string,
  manifest: ProjectManifest
): Promise<{ analysis: string; suggestedFix?: string }> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  const model = getGemini3Pro();

  const prompt = `Analyze this error in an AI agent and provide debugging insights.

AGENT GOAL: ${manifest.goal}
AGENT TYPE: ${manifest.type}

ERROR:
${errorMessage}

CODE SNIPPET (relevant portion):
\`\`\`typescript
${code.slice(0, 1500)}
\`\`\`

Provide:
1. What likely caused this error
2. How to fix it
3. Any preventive measures

Be concise and actionable.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'error_analysis',
        manifestGoal: manifest.goal?.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }

    return {
      analysis: response,
    };
  } catch (error) {
    return {
      analysis: `Error analyzing code: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

/**
 * Apply a hotfix based on user feedback
 */
export async function applyHotfix(
  agentId: string,
  currentCode: string,
  userFeedback: string,
  manifest: ProjectManifest
): Promise<{ success: boolean; newCode?: string; version?: string; error?: string }> {
  // Get authenticated user for usage tracking
  const auth = await getAuthUser();
  const userId = auth.userId;

  const model = getGemini3Pro();

  const prompt = `You are an expert TypeScript developer. The user reported an issue with their AI agent and you need to fix it.

AGENT SPECIFICATION:
- Goal: ${manifest.goal}
- Type: ${manifest.type}
- Integrations: ${manifest.integrations.join(", ") || "None"}

CURRENT CODE:
\`\`\`typescript
${currentCode}
\`\`\`

USER FEEDBACK (what's wrong):
"${userFeedback}"

Fix the code to address the user's feedback. Return ONLY the corrected TypeScript code. No markdown, no explanations.`;

  try {
    const result = await model.generateContent(prompt);
    let newCode = result.response.text();

    // Track usage for billing (non-blocking)
    if (userId) {
      trackUsage(userId, 'gemini-2.0-flash-exp', result.response, undefined, {
        action: 'hotfix_application',
        manifestGoal: manifest.goal?.slice(0, 100),
        userFeedback: userFeedback.slice(0, 100),
      }).catch(err => console.error('Usage tracking failed:', err));
    }

    // Clean up markdown if present
    newCode = newCode
      .replace(/```typescript\n?/g, "")
      .replace(/```ts\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    // Validate
    if (!newCode.includes("export") && !newCode.includes("class") && !newCode.includes("function")) {
      throw new Error("Generated code doesn't appear valid");
    }

    return {
      success: true,
      newCode,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to generate fix",
    };
  }
}

/**
 * Generate test suggestions for debugging
 */
export async function generateTestSuggestions(
  code: string,
  manifest: ProjectManifest
): Promise<string[]> {
  const model = getGemini3Pro();

  const prompt = `Suggest 3-5 test cases to debug this AI agent code.

AGENT GOAL: ${manifest.goal}

CODE:
\`\`\`typescript
${code.slice(0, 2000)}
\`\`\`

Return a JSON array of test descriptions:
["test 1 description", "test 2 description", ...]`;

  try {
    const result = await model.generateContent(prompt);
    let response = result.response.text();

    // Extract JSON array
    const match = response.match(/\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]);
    }

    return ["Run with empty input", "Run with sample data", "Test error handling"];
  } catch (error) {
    return ["Run with empty input", "Run with sample data", "Test error handling"];
  }
}
