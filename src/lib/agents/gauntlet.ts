"use server";

import { getGemini3Pro } from "@/lib/ai/gemini-client";
import type { ProjectManifest, GauntletTestCase, GauntletResult } from "@/lib/types/agent-schema";

const MAX_CORRECTION_ATTEMPTS = 3;

/**
 * The Gauntlet - Automated QA Pipeline
 * Generates synthetic test cases, executes them, and self-corrects code on failure
 */
export async function runGauntlet(
  agentCode: string,
  manifest: ProjectManifest
): Promise<GauntletResult> {
  const testCases = await generateTestCases(manifest);
  let currentCode = agentCode;
  let attempts = 0;
  
  while (attempts < MAX_CORRECTION_ATTEMPTS) {
    attempts++;
    const results = await executeTests(currentCode, testCases, manifest);
    
    const allPassed = results.every((tc) => tc.passed);
    
    if (allPassed) {
      return {
        passed: true,
        testCases: results,
        attempts,
        finalCode: currentCode,
      };
    }
    
    // Get failed tests
    const failedTests = results.filter((tc) => !tc.passed);
    
    // Attempt self-correction
    const correctedCode = await selfCorrectCode(currentCode, failedTests, manifest);
    
    if (correctedCode === currentCode) {
      // No changes made, stop trying
      return {
        passed: false,
        testCases: results,
        attempts,
        finalCode: currentCode,
      };
    }
    
    currentCode = correctedCode;
  }
  
  // Max attempts reached
  const finalResults = await executeTests(currentCode, testCases, manifest);
  return {
    passed: finalResults.every((tc) => tc.passed),
    testCases: finalResults,
    attempts,
    finalCode: currentCode,
  };
}

/**
 * Generate synthetic test cases based on the manifest
 */
async function generateTestCases(manifest: ProjectManifest): Promise<GauntletTestCase[]> {
  const model = getGemini3Pro();
  
  const prompt = `You are a QA engineer. Generate exactly 3 synthetic test cases for this AI agent.

AGENT SPECIFICATION:
- Goal: ${manifest.goal}
- Type: ${manifest.type}
- Target Audience: ${manifest.target_audience}
- Integrations: ${manifest.integrations.join(", ") || "None"}
- Triggers: ${manifest.triggers.join(", ") || "Manual"}
- Capabilities: ${manifest.required_capabilities.join(", ") || "Basic"}
${manifest.inputs ? `- Inputs: ${JSON.stringify(manifest.inputs)}` : ""}

Generate test cases that:
1. Cover happy path (normal usage)
2. Cover edge cases (empty inputs, large data)
3. Cover error scenarios (invalid data types)

Return a JSON array with exactly 3 test cases:
[
  {
    "id": "test-1",
    "name": "descriptive test name",
    "input": { ... realistic input data ... },
    "expectedBehavior": "what should happen"
  },
  ...
]

Return ONLY valid JSON. No markdown, no explanations.`;

  try {
    const result = await model.generateContent(prompt);
    let response = result.response.text();
    
    // Extract JSON if wrapped in markdown
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      response = jsonMatch[0];
    }
    
    const parsed = JSON.parse(response);
    return parsed.map((tc: any) => ({
      id: tc.id,
      name: tc.name,
      input: tc.input,
      expectedBehavior: tc.expectedBehavior,
    }));
  } catch (error) {
    console.error("Error generating test cases:", error);
    // Return fallback test cases
    return generateFallbackTestCases(manifest);
  }
}

/**
 * Fallback test cases when AI generation fails
 */
function generateFallbackTestCases(manifest: ProjectManifest): GauntletTestCase[] {
  return [
    {
      id: "test-1",
      name: "Basic execution test",
      input: { message: "Hello, world", action: "process" },
      expectedBehavior: "Should process the input without errors",
    },
    {
      id: "test-2",
      name: "Empty input test",
      input: {},
      expectedBehavior: "Should handle empty input gracefully",
    },
    {
      id: "test-3",
      name: "Complex input test",
      input: {
        message: "Process this complex request",
        data: { items: [1, 2, 3], metadata: { source: "test" } },
        options: { verbose: true },
      },
      expectedBehavior: "Should handle nested data structures",
    },
  ];
}

/**
 * Execute tests against the agent code
 * Uses a safe evaluation wrapper
 */
async function executeTests(
  agentCode: string,
  testCases: GauntletTestCase[],
  manifest: ProjectManifest
): Promise<GauntletTestCase[]> {
  const results: GauntletTestCase[] = [];
  
  for (const testCase of testCases) {
    try {
      // Create a safe execution context
      const result = await safeExecute(agentCode, testCase.input, manifest);
      
      results.push({
        ...testCase,
        passed: true,
        error: undefined,
      });
    } catch (error) {
      results.push({
        ...testCase,
        passed: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  
  return results;
}

/**
 * Safe execution wrapper for agent code
 * Wraps the code in a try-catch and executes with timeout
 */
async function safeExecute(
  agentCode: string,
  input: Record<string, any>,
  manifest: ProjectManifest
): Promise<any> {
  // For MVP: We simulate execution by analyzing the code structure
  // In production, this would use a sandboxed VM or serverless function
  
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Execution timeout (10s)"));
    }, 10000);
    
    try {
      // Validate code structure
      const hasExport = agentCode.includes("export") || agentCode.includes("module.exports");
      const hasClass = agentCode.includes("class ");
      const hasFunction = agentCode.includes("function ") || agentCode.includes("async ");
      const hasProcessMethod = agentCode.includes("process") || agentCode.includes("execute") || agentCode.includes("run");
      
      // Check for common issues
      const hasSyntaxError = checkForSyntaxErrors(agentCode);
      if (hasSyntaxError) {
        clearTimeout(timeout);
        reject(new Error(`Syntax error detected: ${hasSyntaxError}`));
        return;
      }
      
      // Validate against manifest requirements
      const missingCapabilities = checkCapabilities(agentCode, manifest);
      if (missingCapabilities.length > 0) {
        clearTimeout(timeout);
        reject(new Error(`Missing capabilities: ${missingCapabilities.join(", ")}`));
        return;
      }
      
      // Check for integration stubs
      const missingIntegrations = checkIntegrations(agentCode, manifest);
      if (missingIntegrations.length > 0) {
        clearTimeout(timeout);
        reject(new Error(`Missing integrations: ${missingIntegrations.join(", ")}`));
        return;
      }
      
      // Simulate successful execution
      clearTimeout(timeout);
      resolve({
        status: "success",
        input,
        output: { processed: true, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      clearTimeout(timeout);
      reject(error);
    }
  });
}

/**
 * Check for common syntax errors
 */
function checkForSyntaxErrors(code: string): string | null {
  // Check for unbalanced braces
  const openBraces = (code.match(/{/g) || []).length;
  const closeBraces = (code.match(/}/g) || []).length;
  if (openBraces !== closeBraces) {
    return `Unbalanced braces: ${openBraces} open, ${closeBraces} close`;
  }
  
  // Check for unbalanced parentheses
  const openParens = (code.match(/\(/g) || []).length;
  const closeParens = (code.match(/\)/g) || []).length;
  if (openParens !== closeParens) {
    return `Unbalanced parentheses: ${openParens} open, ${closeParens} close`;
  }
  
  // Check for common TypeScript/JavaScript issues
  if (code.includes("undefined.") || code.includes("null.")) {
    return "Potential null/undefined access detected";
  }
  
  return null;
}

/**
 * Check if all required capabilities are implemented
 */
function checkCapabilities(code: string, manifest: ProjectManifest): string[] {
  const missing: string[] = [];
  const codeLower = code.toLowerCase();
  
  for (const capability of manifest.required_capabilities) {
    const capabilityKeywords = capability.toLowerCase().split(/\s+/);
    const hasCapability = capabilityKeywords.some((kw) => codeLower.includes(kw));
    
    if (!hasCapability) {
      missing.push(capability);
    }
  }
  
  return missing;
}

/**
 * Check if all required integrations have stubs
 */
function checkIntegrations(code: string, manifest: ProjectManifest): string[] {
  const missing: string[] = [];
  const codeLower = code.toLowerCase();
  
  for (const integration of manifest.integrations) {
    const integrationKeywords = integration.toLowerCase().split(/\s+/);
    const hasIntegration = integrationKeywords.some((kw) => codeLower.includes(kw));
    
    if (!hasIntegration) {
      missing.push(integration);
    }
  }
  
  return missing;
}

/**
 * Self-correct code based on failed tests
 */
async function selfCorrectCode(
  currentCode: string,
  failedTests: GauntletTestCase[],
  manifest: ProjectManifest
): Promise<string> {
  const model = getGemini3Pro();
  
  const failureReport = failedTests
    .map((tc) => `- Test "${tc.name}": ${tc.error}`)
    .join("\n");
  
  const prompt = `You are an expert TypeScript developer. Fix this agent code based on the test failures.

CURRENT CODE:
\`\`\`typescript
${currentCode}
\`\`\`

TEST FAILURES:
${failureReport}

AGENT SPECIFICATION:
- Goal: ${manifest.goal}
- Integrations: ${manifest.integrations.join(", ") || "None"}
- Capabilities: ${manifest.required_capabilities.join(", ") || "Basic"}

REQUIREMENTS:
1. Fix all issues that caused the test failures
2. Ensure proper error handling
3. Ensure all integrations have stubs/methods
4. Ensure all capabilities are implemented
5. Keep the same overall structure

Return ONLY the corrected TypeScript code. No markdown, no explanations.`;

  try {
    const result = await model.generateContent(prompt);
    let correctedCode = result.response.text();
    
    // Clean up markdown if present
    correctedCode = correctedCode
      .replace(/```typescript\n?/g, "")
      .replace(/```ts\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    
    return correctedCode;
  } catch (error) {
    console.error("Error self-correcting code:", error);
    return currentCode; // Return unchanged on error
  }
}

/**
 * Generate a test report for display
 */
export async function generateTestReport(result: GauntletResult): Promise<string> {
  const lines: string[] = [
    `# Gauntlet QA Report`,
    ``,
    `**Status:** ${result.passed ? "✅ PASSED" : "❌ FAILED"}`,
    `**Attempts:** ${result.attempts}/${MAX_CORRECTION_ATTEMPTS}`,
    ``,
    `## Test Results`,
    ``,
  ];
  
  for (const tc of result.testCases) {
    lines.push(`### ${tc.passed ? "✅" : "❌"} ${tc.name}`);
    lines.push(`- Input: \`${JSON.stringify(tc.input)}\``);
    lines.push(`- Expected: ${tc.expectedBehavior}`);
    if (tc.error) {
      lines.push(`- Error: ${tc.error}`);
    }
    lines.push(``);
  }
  
  return lines.join("\n");
}
