"use client";

import type { ProjectManifest, BuildState, AgentNode, AgentEdge } from "@/lib/types/agent-schema";
import { generateAgentCodeAction, generateWorkflowAction, runGauntletAction, generateNodesAction } from "@/lib/actions/build";

interface BuildCallbacks {
  onStateChange: (id: string, state: BuildState) => void;
  onLog: (id: string, log: { level: "info" | "success" | "warning" | "error"; message: string }) => void;
  onCodeGenerated: (id: string, code: string) => void;
  onWorkflowGenerated: (id: string, workflow: string) => void;
  onNodesGenerated: (id: string, nodes: AgentNode[], edges: AgentEdge[]) => void;
  onDeployed: (id: string) => void;
}

/**
 * Start the build process for an agent (client-side)
 */
export async function startBuildProcess(
  buildId: string,
  manifest: ProjectManifest,
  callbacks: BuildCallbacks
): Promise<void> {
  const { onStateChange, onLog, onCodeGenerated, onWorkflowGenerated, onNodesGenerated, onDeployed } = callbacks;

  let currentCode = "";

  try {
    // Step 1: Building
    onStateChange(buildId, "BUILDING");
    onLog(buildId, { level: "info", message: "Starting build process..." });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 2: Generate Code
    onStateChange(buildId, "GENERATING_CODE");
    onLog(buildId, { level: "info", message: "Generating TypeScript agent code..." });

    currentCode = await generateAgentCodeAction(manifest);
    onCodeGenerated(buildId, currentCode);
    onLog(buildId, { level: "success", message: "Code generated successfully" });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 3: Create Workflow
    onStateChange(buildId, "CREATING_WORKFLOW");
    onLog(buildId, { level: "info", message: "Creating workflow definition..." });

    const workflow = await generateWorkflowAction(manifest);
    onWorkflowGenerated(buildId, workflow);
    onLog(buildId, { level: "success", message: "Workflow created successfully" });

    // Generate nodes for ReactFlow visualization
    onLog(buildId, { level: "info", message: "Generating visual workflow nodes..." });
    const { nodes, edges } = await generateNodesAction(workflow, manifest);
    onNodesGenerated(buildId, nodes, edges);
    onLog(buildId, { level: "success", message: `Generated ${nodes.length} workflow nodes` });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 4: Deploying (preparing for stress test)
    onStateChange(buildId, "DEPLOYING");
    onLog(buildId, { level: "info", message: "Preparing deployment environment..." });

    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Step 5: Stress Testing (The Gauntlet)
    onStateChange(buildId, "STRESS_TESTING");
    onLog(buildId, { level: "info", message: "🏟️ Entering The Gauntlet - Automated QA..." });
    onLog(buildId, { level: "info", message: "Generating synthetic test cases..." });

    const gauntletResult = await runGauntletAction(currentCode, manifest);

    // Log test results
    for (const testCase of gauntletResult.testCases) {
      if (testCase.passed) {
        onLog(buildId, { level: "success", message: `✓ Test "${testCase.name}" passed` });
      } else {
        onLog(buildId, { level: "warning", message: `✗ Test "${testCase.name}" failed: ${testCase.error}` });
      }
    }

    if (!gauntletResult.passed) {
      onLog(buildId, { level: "error", message: `Gauntlet failed after ${gauntletResult.attempts} correction attempts` });
      onStateChange(buildId, "FAILED");
      return;
    }

    // Update code if it was corrected
    if (gauntletResult.finalCode && gauntletResult.finalCode !== currentCode) {
      onLog(buildId, { level: "info", message: `Code self-corrected in ${gauntletResult.attempts} attempt(s)` });
      onCodeGenerated(buildId, gauntletResult.finalCode);
    }

    onLog(buildId, { level: "success", message: `🏆 Gauntlet passed! All ${gauntletResult.testCases.length} tests succeeded` });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 6: Completed
    onStateChange(buildId, "COMPLETED");
    onDeployed(buildId);
    onLog(buildId, { level: "success", message: "✨ Agent deployed successfully!" });
  } catch (error) {
    onStateChange(buildId, "FAILED");
    onLog(buildId, {
      level: "error",
      message: `Build failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    });
  }
}

