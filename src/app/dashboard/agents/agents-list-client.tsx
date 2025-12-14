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
} from "lucide-react";
import type { BuildState, AgentType } from "@/lib/types/agent-schema";

type FilterState = "all" | BuildState;
type FilterType = "all" | AgentType;

const stateColors: Record<BuildState, { bg: string; text: string; border: string }> = {
  COMPLETED: { bg: "bg-green-950/50", text: "text-green-500", border: "border-green-600" },
  FAILED: { bg: "bg-red-950/50", text: "text-red-500", border: "border-red-600" },
  PENDING: { bg: "bg-yellow-950/50", text: "text-yellow-500", border: "border-yellow-600" },
  BUILDING: { bg: "bg-yellow-950/50", text: "text-yellow-500", border: "border-yellow-600" },
  GENERATING_CODE: { bg: "bg-blue-950/50", text: "text-blue-500", border: "border-blue-600" },
  CREATING_WORKFLOW: { bg: "bg-blue-950/50", text: "text-blue-500", border: "border-blue-600" },
  DEPLOYING: { bg: "bg-purple-950/50", text: "text-purple-500", border: "border-purple-600" },
  STRESS_TESTING: { bg: "bg-orange-950/50", text: "text-orange-500", border: "border-orange-600" },
};

const stateIcons: Record<BuildState, React.ReactNode> = {
  COMPLETED: <CheckCircle className="h-3 w-3" />,
  FAILED: <XCircle className="h-3 w-3" />,
  PENDING: <Clock className="h-3 w-3" />,
  BUILDING: <Activity className="h-3 w-3" />,
  GENERATING_CODE: <Activity className="h-3 w-3" />,
  CREATING_WORKFLOW: <Activity className="h-3 w-3" />,
  DEPLOYING: <Activity className="h-3 w-3" />,
  STRESS_TESTING: <Activity className="h-3 w-3" />,
};

export function AgentsListClient() {
  const mounted = useMounted();
  const router = useRouter();
  const builds = useBuildStore((state) => state.builds);
  const deleteBuild = useBuildStore((state) => state.deleteBuild);

  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<FilterState>("all");
  const [typeFilter, setTypeFilter] = useState<FilterType>("all");

  // Filter and search builds
  const filteredBuilds = useMemo(() => {
    let result = [...builds].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    // Filter by state
    if (stateFilter !== "all") {
      result = result.filter((b) => b.state === stateFilter);
    }

    // Filter by type
    if (typeFilter !== "all") {
      result = result.filter((b) => (b.manifest?.type || "automation") === typeFilter);
    }

    // Search by goal or ID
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
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Your Agents</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Manage and edit all your previously built AI agents
            </p>
          </div>
          <Button onClick={() => router.push("/dashboard/new-agent")}>
            <Plus className="h-4 w-4 mr-2" />
            New Agent
          </Button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Search by goal or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-zinc-900 border-zinc-800 text-zinc-100"
            />
          </div>

          {/* State Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-zinc-400" />
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as FilterState)}
              className="bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-700"
            >
              <option value="all">All States</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="PENDING">Pending</option>
              <option value="BUILDING">Building</option>
            </select>
          </div>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as FilterType)}
            className="bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-700"
          >
            <option value="all">All Types</option>
            <option value="chat">Chat Agent</option>
            <option value="automation">Automation Agent</option>
          </select>

          {/* Results Count */}
          <span className="text-sm text-zinc-400">
            {filteredBuilds.length} agent{filteredBuilds.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* Agent List */}
      <ScrollArea className="flex-1 px-6 py-4">
        {filteredBuilds.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Bot className="h-16 w-16 text-zinc-700 mb-4" />
            {builds.length === 0 ? (
              <>
                <h3 className="text-lg font-medium text-zinc-300 mb-2">No agents yet</h3>
                <p className="text-sm text-zinc-500 mb-4">
                  Create your first AI agent to get started
                </p>
                <Button onClick={() => router.push("/dashboard/new-agent")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Agent
                </Button>
              </>
            ) : (
              <>
                <h3 className="text-lg font-medium text-zinc-300 mb-2">No matching agents</h3>
                <p className="text-sm text-zinc-500">
                  Try adjusting your search or filters
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBuilds.map((build) => {
              const agentType = build.manifest?.type || "automation";
              const stateStyle = stateColors[build.state];

              return (
                <Card
                  key={build.id}
                  className="bg-zinc-900 border-zinc-800 p-4 hover:border-zinc-700 transition-colors cursor-pointer group"
                  onClick={() => handleView(build.id)}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {agentType === "chat" ? (
                        <MessageSquare className="h-5 w-5 text-blue-500" />
                      ) : (
                        <Zap className="h-5 w-5 text-yellow-500" />
                      )}
                      <Badge
                        variant="outline"
                        className={`${stateStyle.bg} ${stateStyle.text} ${stateStyle.border}`}
                      >
                        {stateIcons[build.state]}
                        <span className="ml-1">{build.state}</span>
                      </Badge>
                    </div>
                    <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                      v{build.version}
                    </Badge>
                  </div>

                  {/* Goal */}
                  <h3 className="text-lg font-medium text-zinc-100 mb-2 line-clamp-2">
                    {build.manifest?.goal || "Untitled Agent"}
                  </h3>

                  {/* Meta Info */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 mb-4">
                    <span className="flex items-center gap-1">
                      <GitBranch className="h-3 w-3" />
                      {build.nodes?.length || 0} nodes
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(build.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Integrations */}
                  {build.manifest?.integrations && build.manifest.integrations.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {build.manifest.integrations.slice(0, 3).map((integration) => (
                        <Badge
                          key={integration}
                          variant="secondary"
                          className="bg-zinc-800 text-zinc-400 text-xs"
                        >
                          {integration}
                        </Badge>
                      ))}
                      {build.manifest.integrations.length > 3 && (
                        <Badge
                          variant="secondary"
                          className="bg-zinc-800 text-zinc-400 text-xs"
                        >
                          +{build.manifest.integrations.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-3 border-t border-zinc-800">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1 text-zinc-400 hover:text-zinc-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleView(build.id);
                      }}
                    >
                      <Play className="h-4 w-4 mr-1" />
                      Open
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-zinc-400 hover:text-red-500"
                      onClick={(e) => handleDelete(build.id, e)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
