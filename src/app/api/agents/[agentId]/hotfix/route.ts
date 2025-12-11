import { NextRequest, NextResponse } from "next/server";
import { getGemini3Pro } from "@/lib/ai/gemini-client";

/**
 * Agent Hotfix API
 * POST /api/agents/[agentId]/hotfix
 * 
 * Applies an AI-generated fix to the agent code and returns the updated version.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const body = await request.json();
    const { code, manifest, feedback } = body;

    console.log(`[Agent ${agentId}] Applying hotfix based on feedback:`, feedback);

    if (!code) {
      return NextResponse.json({
        success: false,
        error: "No code provided to fix",
      }, { status: 400 });
    }

    const model = getGemini3Pro();

    const prompt = `You are an expert TypeScript developer. Fix this agent code based on the user's feedback.

AGENT SPECIFICATION:
- Goal: ${manifest?.goal || "Unknown"}
- Type: ${manifest?.type || "automation"}
- Integrations: ${manifest?.integrations?.join(", ") || "None"}
- Capabilities: ${manifest?.required_capabilities?.join(", ") || "Basic"}

CURRENT CODE:
\`\`\`typescript
${code}
\`\`\`

USER FEEDBACK (what's wrong):
"${feedback}"

REQUIREMENTS:
1. Fix the issues described in the feedback
2. Maintain the same overall structure and functionality
3. Ensure proper error handling
4. Add comments explaining the fix
5. The code must remain valid TypeScript that can run in Next.js

Return ONLY the fixed TypeScript code. No markdown, no explanations, just the code.`;

    const result = await model.generateContent(prompt);
    let newCode = result.response.text();

    // Clean up markdown if present
    newCode = newCode
      .replace(/```typescript\n?/g, "")
      .replace(/```ts\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    // Validate that we got valid code
    if (!newCode.includes("class") && !newCode.includes("function") && !newCode.includes("export")) {
      throw new Error("Generated fix doesn't appear to be valid TypeScript");
    }

    console.log(`[Agent ${agentId}] Hotfix generated successfully`);

    return NextResponse.json({
      success: true,
      newCode,
      changesSummary: "Code updated based on user feedback",
    });

  } catch (error) {
    console.error("[Hotfix API] Error:", error);

    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Hotfix failed",
    }, { status: 500 });
  }
}
