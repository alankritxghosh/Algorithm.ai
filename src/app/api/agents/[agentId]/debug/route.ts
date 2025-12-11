import { NextRequest, NextResponse } from "next/server";
import { getGemini3Pro } from "@/lib/ai/gemini-client";

/**
 * Agent Debug API
 * POST /api/agents/[agentId]/debug
 * 
 * Analyzes user feedback about agent issues and suggests fixes.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const body = await request.json();
    const { feedback, code, manifest } = body;

    console.log(`[Agent ${agentId}] Debug request:`, feedback);

    const model = getGemini3Pro();

    const prompt = `You are an expert debugging assistant. A user is reporting an issue with their AI agent.

AGENT SPECIFICATION:
- Goal: ${manifest?.goal || "Unknown"}
- Type: ${manifest?.type || "automation"}
- Integrations: ${manifest?.integrations?.join(", ") || "None"}
- Capabilities: ${manifest?.required_capabilities?.join(", ") || "Basic"}

CURRENT CODE:
\`\`\`typescript
${code?.slice(0, 2000) || "No code available"}
${code?.length > 2000 ? "\n... (truncated)" : ""}
\`\`\`

USER FEEDBACK:
"${feedback}"

Analyze the issue and provide:
1. A clear explanation of what might be wrong
2. The likely root cause
3. A suggested fix

Format your response as:
ANALYSIS:
[Your analysis here]

ROOT CAUSE:
[The likely cause]

SUGGESTED FIX:
[Description of the fix]

Be concise and focus on actionable insights.`;

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    // Parse the response
    const analysisMatch = response.match(/ANALYSIS:\s*([\s\S]*?)(?=ROOT CAUSE:|$)/i);
    const causeMatch = response.match(/ROOT CAUSE:\s*([\s\S]*?)(?=SUGGESTED FIX:|$)/i);
    const fixMatch = response.match(/SUGGESTED FIX:\s*([\s\S]*?)$/i);

    const analysis = [
      analysisMatch?.[1]?.trim() || "",
      causeMatch?.[1]?.trim() ? `\n\n**Root Cause:** ${causeMatch[1].trim()}` : "",
    ].join("");

    return NextResponse.json({
      success: true,
      analysis: analysis || response,
      suggestedFix: fixMatch?.[1]?.trim() ? {
        description: fixMatch[1].trim(),
        available: true,
      } : null,
    });

  } catch (error) {
    console.error("[Debug API] Error:", error);

    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Analysis failed",
    }, { status: 500 });
  }
}
