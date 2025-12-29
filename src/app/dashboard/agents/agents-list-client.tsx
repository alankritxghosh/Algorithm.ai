"use client";

import { useState, useMemo } from "react";
import { useBuildStore } from "@/lib/store/build-store";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMounted } from "@/lib/hooks/use-mounted";
import {
  Plus,
  Search,
  Bot,
  Calendar,
  GitBranch,
  Play,
  Trash2,
  Loader2,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Activity,
  MessageSquare,
  Zap,
  MoreVertical,
  Eye,
  Settings,
  Copy,
  Sparkles,
} from "lucide-react";
import type { BuildState, AgentType } from "@/lib/types/agent-schema";

type FilterState = "all" | BuildState;
type FilterType = "all" | AgentType;

const stateConfig: Record<BuildState, { 
  bg: string; 
  text: string; 
  border: string;
  icon: React.ReactNode;
  label: string;
}> = {
  COMPLETED: { 
    bg: "bg-green-500/10", 
    text: "text-green-400", 
    border: "border-green-500/30",
    icon: <CheckCircle className="h-3 w-3" />,
    label: "Live"
  },
  FAILED: { 
    bg: "bg-red-500/10", 
    text: "text-red-400", 
    border: "border-red-500/30",
    icon: <XCircle className="h-3 w-3" />,
    label: "Failed"
  },
  PENDING: { 
    bg: "bg-yellow-500/10", 
    text: "text-yellow-400", 
    border: "border-yellow-500/30",
    icon: <Clock className="h-3 w-3" />,
    label: "Pending"
  },
  BUILDING: { 
    bg: "bg-blue-500/10", 
    text: "text-blue-400", 
    border: "border-blue-500/30",
    icon: <Activity className="h-3 w-3 animate-pulse" />,
    label: "Building"
  },
  GENERATING_CODE: { 
    bg: "bg-violet-500/10", 
    text: "text-violet-400", 
    border: "border-violet-500/30",
    icon: <Sparkles className="h-3 w-3 animate-pulse" />,
    label: "Generating"
  },
  CREATING_WORKFLOW: { 
    bg: "bg-purple-500/10", 
    text: "text-purple-400", 
    border: "border-purple-500/30",
    icon: <GitBranch className="h-3 w-3 animate-pulse" />,
    label: "Creating"
  },
  DEPLOYING: { 
    bg: "bg-cyan-500/10", 
    text: "text-cyan-400", 
    border: "border-cyan-500/30",
    icon: <Activity className="h-3 w-3 animate-pulse" />,
    label: "Deploying"
  },
  STRESS_TESTING: { 
    bg: "bg-orange-500/10", 
    text: "text-orange-400", 
    border: "border-orange-500/30",
    icon: <Activity className="h-3 w-3 animate-pulse" />,
    label: "Testing"
  },
  CANCELLED: { 
    bg: "bg-yellow-500/10", 
    text: "text-yellow-400", 
    border: "border-yellow-500/30",
    icon: <XCircle className="h-3 w-3" />,
    label: "Cancelled"
  },
};

export function AgentsListClient() {
  const mounted = useMounted();
  const router = useRouter();
  const builds = useBuildStore((state) => state.builds);
  const deleteBuild = useBuildStore((state) => state.deleteBuild);

  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<FilterState>("all");
  const [typeFilter, setTypeFilter] = useState<FilterType>("all");
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  const filteredBuilds = useMemo(() => {
    let result = [...builds].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    if (stateFilter !== "all") {
      result = result.filter((b) => b.state === stateFilter);
    }

    if (typeFilter !== "all") {
      result = result.filter((b) => (b.manifest?.type || "automation") === typeFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.manifest?.goal?.toLowerCase().includes(query) ||
          b.id.toLowerCase().includes(query)
      );
    }

    return result;
  }, [builds, stateFilter, typeFilter, searchQuery]);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this agent?")) {
      deleteBuild(id);
    }
  };

  const handleView = (id: string) => {
    router.push(`/dashboard/agent/${id}`);
  };

  if (!mounted) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  // Stats
  const liveCount = builds.filter(b => b.state === "COMPLETED").length;
  const buildingCount = builds.filter(b => ["BUILDING", "GENERATING_CODE", "CREATING_WORKFLOW", "DEPLOYING"].includes(b.state)).length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-zinc-800/60 bg-zinc-950">
        <div className="px-8 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <Bot className="h-5 w-5 text-white" />
                </div>
                <h1 className="text-2xl font-bold text-zinc-100">My Agents</h1>
              </div>
              <p className="text-zinc-400">
                View and manage all your AI agents in one place
              </p>
            </div>
            <Button 
              onClick={() => router.push("/dashboard/new-agent")}
              className="bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Agent
            </Button>
          </div>

          {/* Stats Row */}
          <div className="flex items-center gap-6 mb-6">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                <Zap className="h-4 w-4 text-green-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-zinc-100">{liveCount}</p>
                <p className="text-xs text-zinc-500">Live</p>
              </div>
            </div>
            <div className="h-8 w-px bg-zinc-800" />
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Activity className="h-4 w-4 text-blue-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-zinc-100">{buildingCount}</p>
                <p className="text-xs text-zinc-500">Building</p>
              </div>
            </div>
            <div className="h-8 w-px bg-zinc-800" />
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-zinc-800 flex items-center justify-center">
                <Bot className="h-4 w-4 text-zinc-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-zinc-100">{builds.length}</p>
                <p className="text-xs text-zinc-500">Total</p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <Input
                placeholder="Search agents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-zinc-900/50 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-violet-500/50"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-zinc-500" />
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value as FilterState)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              >
                <option value="all">All States</option>
                <option value="COMPLETED">Live</option>
                <option value="BUILDING">Building</option>
                <option value="FAILED">Failed</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as FilterType)}
              className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            >
              <option value="all">All Types</option>
              <option value="chat">Chat Agent</option>
              <option value="automation">Automation</option>
            </select>
          </div>
        </div>
      </div>

      {/* Agent Grid */}
      <ScrollArea className="flex-1">
        <div className="px-8 py-6">
          {filteredBuilds.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="h-20 w-20 rounded-2xl bg-zinc-900 flex items-center justify-center mb-6">
                <Bot className="h-10 w-10 text-zinc-700" />
              </div>
              {builds.length === 0 ? (
                <>
                  <h3 className="text-xl font-semibold text-zinc-200 mb-2">No agents yet</h3>
                  <p className="text-zinc-500 mb-6 text-center max-w-sm">
                    Create your first AI agent to automate tasks and streamline your workflow
                  </p>
                  <Button 
                    onClick={() => router.push("/dashboard/new-agent")}
                    className="bg-gradient-to-r from-violet-600 to-purple-600 text-white"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Agent
                  </Button>
                </>
              ) : (
                <>
                  <h3 className="text-xl font-semibold text-zinc-200 mb-2">No matching agents</h3>
                  <p className="text-zinc-500">Try adjusting your search or filters</p>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredBuilds.map((build) => {
                const agentType = build.manifest?.type || "automation";
                const state = stateConfig[build.state];

                return (
                  <Card
                    key={build.id}
                    className="group bg-gradient-to-br from-zinc-900 to-zinc-900/50 border-zinc-800/80 hover:border-zinc-700 transition-all cursor-pointer hover-lift"
                    onClick={() => handleView(build.id)}
                    onMouseEnter={() => setHoveredCard(build.id)}
                    onMouseLeave={() => setHoveredCard(null)}
                  >
                    <div className="p-5">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                            agentType === "chat" 
                              ? "bg-blue-500/10 text-blue-400" 
                              : "bg-amber-500/10 text-amber-400"
                          }`}>
                            {agentType === "chat" ? (
                              <MessageSquare className="h-5 w-5" />
                            ) : (
                              <Zap className="h-5 w-5" />
                            )}
                          </div>
                          <Badge className={`${state.bg} ${state.text} ${state.border}`}>
                            {state.icon}
                            <span className="ml-1">{state.label}</span>
                          </Badge>
                        </div>
                        <Badge className="bg-zinc-800 text-zinc-400 border-zinc-700">
                          v{build.version}
                        </Badge>
                      </div>

                      {/* Title */}
                      <h3 className="text-lg font-semibold text-zinc-100 mb-2 line-clamp-2 group-hover:text-white transition-colors">
                        {build.manifest?.goal || "Untitled Agent"}
                      </h3>

                      {/* Meta */}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 mb-4">
                        <span className="flex items-center gap-1.5">
                          <GitBranch className="h-3.5 w-3.5" />
                          {build.nodes?.length || 0} nodes
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(build.updatedAt).toLocaleDateString()}
                        </span>
                      </div>

                      {/* Integrations */}
                      {build.manifest?.integrations && build.manifest.integrations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {build.manifest.integrations.slice(0, 3).map((integration) => (
                            <Badge
                              key={integration}
                              className="bg-zinc-800/50 text-zinc-400 border-zinc-700/50 text-xs"
                            >
                              {integration}
                            </Badge>
                          ))}
                          {build.manifest.integrations.length > 3 && (
                            <Badge className="bg-zinc-800/50 text-zinc-400 border-zinc-700/50 text-xs">
                              +{build.manifest.integrations.length - 3}
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-4 border-t border-zinc-800/60">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="flex-1 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(build.id);
                          }}
                        >
                          <Eye className="h-4 w-4 mr-1.5" />
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-zinc-400 hover:text-red-400 hover:bg-red-400/10"
                          onClick={(e) => handleDelete(build.id, e)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
