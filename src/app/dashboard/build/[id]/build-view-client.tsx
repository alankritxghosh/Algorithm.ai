"use client";

import { useEffect, use } from "react";
import { useBuildStore } from "@/lib/store/build-store";
import { useRouter } from "next/navigation";
import { BuildProgress } from "@/components/build/build-progress";
import { CodePreview } from "@/components/build/code-preview";
import { BuildLogs } from "@/components/build/build-logs";
import { AgentConfig } from "@/components/build/agent-config";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, XCircle, Rocket, Loader2 } from "lucide-react";
import { startBuildProcess } from "@/lib/utils/build-processor";
import { useMounted } from "@/lib/hooks/use-mounted";

export function BuildViewClient({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const buildId = resolvedParams.id;
  const router = useRouter();
  const mounted = useMounted();
  const build = useBuildStore((state) =>
    buildId ? state.getBuild(buildId) : null
  );
  const addBuildLog = useBuildStore((state) => state.addBuildLog);
  const updateBuildState = useBuildStore((state) => state.updateBuildState);
  const updateBuildCode = useBuildStore((state) => state.updateBuildCode);
  const updateBuildWorkflow = useBuildStore((state) => state.updateBuildWorkflow);
  const updateBuildNodes = useBuildStore((state) => state.updateBuildNodes);
  const markDeployed = useBuildStore((state) => state.markDeployed);

  useEffect(() => {
    if (buildId && build && build.state === "PENDING") {
      // Start build process
      startBuildProcess(buildId, build.manifest, {
        onStateChange: (id, state) => updateBuildState(id, state),
        onLog: (id, log) => addBuildLog(id, log),
        onCodeGenerated: (id, code) => updateBuildCode(id, code),
        onWorkflowGenerated: (id, workflow) => updateBuildWorkflow(id, workflow),
        onNodesGenerated: (id, nodes, edges) => updateBuildNodes(id, nodes, edges),
        onDeployed: (id) => markDeployed(id),
      });
    }
  }, [buildId, build, updateBuildState, addBuildLog, updateBuildCode, updateBuildWorkflow, updateBuildNodes, markDeployed]);

  // Show loading state during hydration to prevent mismatch
  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  if (!build) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Card className="bg-zinc-900 border-zinc-800 p-8">
          <p className="text-zinc-400">Build not found</p>
          <Button
            onClick={() => router.push("/dashboard/new-agent")}
            className="mt-4"
          >
            Go Back
          </Button>
        </Card>
      </div>
    );
  }

  const isComplete = build.state === "COMPLETED";
  const isFailed = build.state === "FAILED";
  const isBuilding = ["BUILDING", "GENERATING_CODE", "CREATING_WORKFLOW", "DEPLOYING", "STRESS_TESTING"].includes(build.state);

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/dashboard/new-agent")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-semibold text-zinc-100">
                Building Agent
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                {build.manifest.goal || "AI Agent"}
              </p>
            </div>
          </div>
          {isComplete && (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-green-500">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-medium">Build Complete</span>
              </div>
              <Button
                onClick={() => router.push(`/dashboard/agent/${buildId}`)}
                className="bg-green-600 hover:bg-green-700"
              >
                <Rocket className="h-4 w-4 mr-2" />
                View Agent
              </Button>
            </div>
          )}
          {isFailed && (
            <div className="flex items-center gap-2 text-red-500">
              <XCircle className="h-5 w-5" />
              <span className="text-sm font-medium">Build Failed</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[40%_60%] overflow-hidden">
        {/* Left Panel - Progress & Config */}
        <div className="border-r border-zinc-800 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto">
            <BuildProgress build={build} />
            <AgentConfig manifest={build.manifest} />
          </div>
        </div>

        {/* Right Panel - Code & Logs */}
        <div className="overflow-hidden flex flex-col">
          <div className="flex-1 grid grid-rows-2 overflow-hidden">
            <CodePreview code={build.code} isBuilding={isBuilding} />
            <BuildLogs logs={build.logs} />
          </div>
        </div>
      </div>
    </div>
  );
}

