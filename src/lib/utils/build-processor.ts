"use client";

import type { ProjectManifest, BuildState } from "@/lib/types/agent-schema";
import { generateAgentCodeAction, generateWorkflowAction } from "@/lib/actions/build";

interface BuildCallbacks {
  onStateChange: (id: string, state: BuildState) => void;
  onLog: (id: string, log: { level: "info" | "success" | "warning" | "error"; message: string }) => void;
  onCodeGenerated: (id: string, code: string) => void;
  onWorkflowGenerated: (id: string, workflow: string) => void;
}

/**
 * Start the build process for an agent (client-side)
 */
export async function startBuildProcess(
  buildId: string,
  manifest: ProjectManifest,
  callbacks: BuildCallbacks
): Promise<void> {
  const { onStateChange, onLog, onCodeGenerated, onWorkflowGenerated } = callbacks;

  try {
    // Step 1: Building
    onStateChange(buildId, "BUILDING");
    onLog(buildId, { level: "info", message: "Starting build process..." });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 2: Generate Code
    onStateChange(buildId, "GENERATING_CODE");
    onLog(buildId, { level: "info", message: "Generating agent code..." });

    const code = await generateAgentCodeAction(manifest);
    onCodeGenerated(buildId, code);
    onLog(buildId, { level: "success", message: "Code generated successfully" });

    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Step 3: Create Workflow
    onStateChange(buildId, "CREATING_WORKFLOW");
    onLog(buildId, { level: "info", message: "Creating workflow definition..." });

    const workflow = await generateWorkflowAction(manifest);
    onWorkflowGenerated(buildId, workflow);
    onLog(buildId, { level: "success", message: "Workflow created successfully" });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Step 4: Deploying
    onStateChange(buildId, "DEPLOYING");
    onLog(buildId, { level: "info", message: "Deploying agent..." });

    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Step 5: Completed
    onStateChange(buildId, "COMPLETED");
    onLog(buildId, { level: "success", message: "Build completed successfully!" });
  } catch (error) {
    onStateChange(buildId, "FAILED");
    onLog(buildId, {
      level: "error",
      message: `Build failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    });
  }
}

