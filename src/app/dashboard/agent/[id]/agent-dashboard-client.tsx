"use client";

import { use, useState } from "react";
import { useBuildStore } from "@/lib/store/build-store";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  Play, 
  GitBranch, 
  Bug, 
  Activity,
  XCircle,
  Clock,
  Loader2,
  Key,
  Edit,
} from "lucide-react";
import { Playground } from "@/components/agent/playground";
import { WorkflowVisualizer } from "@/components/agent/workflow-visualizer";
import { DebugTerminal } from "@/components/agent/debug-terminal";
import { CredentialManager } from "@/components/agent/credential-manager";
import { AgentEditor } from "@/components/agent/agent-editor";
import { useMounted } from "@/lib/hooks/use-mounted";

type TabType = "playground" | "workflow" | "integrations" | "edit" | "debug";

const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
  { id: "playground", label: "Playground", icon: <Play className="h-4 w-4" /> },
  { id: "workflow", label: "Workflow", icon: <GitBranch className="h-4 w-4" /> },
  { id: "integrations", label: "Integrations", icon: <Key className="h-4 w-4" /> },
  { id: "edit", label: "Edit", icon: <Edit className="h-4 w-4" /> },
  { id: "debug", label: "Debug & Fix", icon: <Bug className="h-4 w-4" /> },
];

export function AgentDashboardClient({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const agentId = resolvedParams.id;
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>("playground");
  const mounted = useMounted();
  
  const agent = useBuildStore((state) => state.getBuild(agentId));

  // Show loading state during hydration
  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Card className="bg-zinc-900 border-zinc-800 p-8 text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Agent Not Found</h2>
          <p className="text-zinc-400 mb-4">
            This agent doesn't exist or hasn't been deployed yet.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/dashboard/agents")}>
              View All Agents
            </Button>
            <Button onClick={() => router.push("/dashboard/new-agent")}>
              Create New Agent
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (agent.state !== "COMPLETED") {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Card className="bg-zinc-900 border-zinc-800 p-8 text-center">
          <Clock className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Agent Not Ready</h2>
          <p className="text-zinc-400 mb-4">
            This agent is still being built. Current state: {agent.state}
          </p>
          <Button onClick={() => router.push(`/dashboard/build/${agentId}`)}>
            View Build Progress
          </Button>
        </Card>
      </div>
    );
  }
  
  // Ensure manifest has type field (backwards compatibility)
  const agentWithDefaults = {
    ...agent,
    manifest: {
      ...agent.manifest,
      type: agent.manifest?.type || "automation",
    },
  };

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/dashboard/agents")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold text-zinc-100">
                  {agent.manifest.goal || "AI Agent"}
                </h1>
                <Badge 
                  variant="outline" 
                  className="border-green-600 text-green-500 bg-green-950/50"
                >
                  <Activity className="h-3 w-3 mr-1" />
                  Live
                </Badge>
                <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                  v{agent.version}
                </Badge>
              </div>
              <p className="text-sm text-zinc-400 mt-1">
                {agentWithDefaults.manifest.type === "chat" ? "Chat Agent" : "Automation Agent"} • 
                {agent.nodes?.length || 0} nodes • 
                Deployed {agent.deployedAt ? new Date(agent.deployedAt).toLocaleDateString() : "recently"}
              </p>
            </div>
          </div>
          
          {/* Tab Navigation */}
          <div className="flex items-center gap-1 bg-zinc-900 rounded-lg p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all
                  ${activeTab === tab.id 
                    ? "bg-zinc-800 text-zinc-100" 
                    : "text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/50"
                  }
                `}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === "playground" && (
          <div className="h-full transition-opacity duration-150">
            <Playground agent={agentWithDefaults} />
          </div>
        )}
        
        {activeTab === "workflow" && (
          <div className="h-full transition-opacity duration-150">
            <WorkflowVisualizer agent={agentWithDefaults} />
          </div>
        )}

        {activeTab === "integrations" && (
          <div className="h-full transition-opacity duration-150 p-6">
            <CredentialManager agent={agentWithDefaults} />
          </div>
        )}

        {activeTab === "edit" && (
          <div className="h-full transition-opacity duration-150">
            <AgentEditor agent={agentWithDefaults} />
          </div>
        )}
        
        {activeTab === "debug" && (
          <div className="h-full transition-opacity duration-150">
            <DebugTerminal agent={agentWithDefaults} />
          </div>
        )}
      </div>
    </div>
  );
}
