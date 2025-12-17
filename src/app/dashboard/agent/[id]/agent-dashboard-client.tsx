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
  Zap,
  MessageSquare,
  Settings,
  BarChart3,
  CheckCircle,
} from "lucide-react";
import { Playground } from "@/components/agent/playground";
import { WorkflowVisualizer } from "@/components/agent/workflow-visualizer";
import { DebugTerminal } from "@/components/agent/debug-terminal";
import { CredentialManager } from "@/components/agent/credential-manager";
import { AgentEditor } from "@/components/agent/agent-editor";
import { useMounted } from "@/lib/hooks/use-mounted";

type TabType = "playground" | "workflow" | "integrations" | "edit" | "debug";

const tabs: { id: TabType; label: string; icon: React.ReactNode; description: string }[] = [
  { id: "playground", label: "Playground", icon: <Play className="h-4 w-4" />, description: "Test your agent" },
  { id: "workflow", label: "Workflow", icon: <GitBranch className="h-4 w-4" />, description: "View flow" },
  { id: "integrations", label: "Integrations", icon: <Key className="h-4 w-4" />, description: "API keys" },
  { id: "edit", label: "Edit", icon: <Edit className="h-4 w-4" />, description: "Modify agent" },
  { id: "debug", label: "Debug", icon: <Bug className="h-4 w-4" />, description: "Fix issues" },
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

  if (!mounted) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-950 bg-grid">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-2xl shadow-violet-500/30 animate-pulse-glow">
              <Zap className="h-8 w-8 text-white" />
            </div>
          </div>
          <Loader2 className="h-5 w-5 text-zinc-400 animate-spin" />
        </div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-950 bg-grid">
        <Card className="bg-zinc-900/80 border-zinc-800/80 p-8 text-center max-w-md backdrop-blur-xl">
          <div className="h-16 w-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <XCircle className="h-8 w-8 text-red-400" />
          </div>
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Agent Not Found</h2>
          <p className="text-zinc-400 mb-6">
            This agent doesn't exist or hasn't been deployed yet.
          </p>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => router.push("/dashboard/agents")} className="border-zinc-700">
              View All Agents
            </Button>
            <Button 
              onClick={() => router.push("/dashboard/new-agent")}
              className="bg-gradient-to-r from-violet-600 to-purple-600"
            >
              Create New
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (agent.state !== "COMPLETED") {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-950 bg-grid">
        <Card className="bg-zinc-900/80 border-zinc-800/80 p-8 text-center max-w-md backdrop-blur-xl">
          <div className="h-16 w-16 rounded-2xl bg-yellow-500/10 flex items-center justify-center mx-auto mb-4">
            <Clock className="h-8 w-8 text-yellow-400 animate-pulse" />
          </div>
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Agent Building</h2>
          <p className="text-zinc-400 mb-2">
            Your agent is still being built.
          </p>
          <Badge className="bg-yellow-500/10 text-yellow-400 border-yellow-500/30 mb-6">
            {agent.state}
          </Badge>
          <Button 
            onClick={() => router.push(`/dashboard/build/${agentId}`)}
            className="bg-gradient-to-r from-violet-600 to-purple-600"
          >
            View Build Progress
          </Button>
        </Card>
      </div>
    );
  }
  
  const agentWithDefaults = {
    ...agent,
    manifest: {
      ...agent.manifest,
      type: agent.manifest?.type || "automation",
    },
  };

  const isChat = agentWithDefaults.manifest.type === "chat";

  return (
    <div className="h-full flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-zinc-800/60 bg-zinc-950">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Left section */}
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/dashboard/agents")}
                className="text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              
              <div className="flex items-center gap-3">
                <div className={`h-11 w-11 rounded-xl flex items-center justify-center shadow-lg ${
                  isChat 
                    ? "bg-gradient-to-br from-blue-500 to-cyan-500 shadow-blue-500/25" 
                    : "bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/25"
                }`}>
                  {isChat ? (
                    <MessageSquare className="h-5 w-5 text-white" />
                  ) : (
                    <Zap className="h-5 w-5 text-white" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold text-zinc-100">
                      {agent.manifest.goal || "AI Agent"}
                    </h1>
                    <Badge className="bg-green-500/10 text-green-400 border-green-500/30">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Live
                    </Badge>
                    <Badge className="bg-zinc-800 text-zinc-400 border-zinc-700">
                      v{agent.version}
                    </Badge>
                  </div>
                  <p className="text-sm text-zinc-500 mt-0.5">
                    {isChat ? "Chat Agent" : "Automation"} • {agent.nodes?.length || 0} nodes
                    {agent.deployedAt && ` • Deployed ${new Date(agent.deployedAt).toLocaleDateString()}`}
                  </p>
                </div>
              </div>
            </div>
            
            {/* Tab Navigation */}
            <div className="flex items-center gap-1 bg-zinc-900/50 rounded-xl p-1 border border-zinc-800/50">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                    ${activeTab === tab.id 
                      ? "bg-zinc-800 text-zinc-100 shadow-sm" 
                      : "text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/50"
                    }
                  `}
                  title={tab.description}
                >
                  {tab.icon}
                  <span className="hidden lg:inline">{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden relative">
        {/* Grid background */}
        <div className="absolute inset-0 bg-grid opacity-30 pointer-events-none" />
        
        {activeTab === "playground" && (
          <div className="h-full animate-fade-in">
            <Playground agent={agentWithDefaults} />
          </div>
        )}
        
        {activeTab === "workflow" && (
          <div className="h-full animate-fade-in">
            <WorkflowVisualizer agent={agentWithDefaults} />
          </div>
        )}

        {activeTab === "integrations" && (
          <div className="h-full animate-fade-in overflow-auto p-6">
            <CredentialManager agent={agentWithDefaults} />
          </div>
        )}

        {activeTab === "edit" && (
          <div className="h-full animate-fade-in">
            <AgentEditor agent={agentWithDefaults} />
          </div>
        )}
        
        {activeTab === "debug" && (
          <div className="h-full animate-fade-in">
            <DebugTerminal agent={agentWithDefaults} />
          </div>
        )}
      </div>
    </div>
  );
}
