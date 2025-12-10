"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { type ProjectManifest } from "@/lib/types/agent-schema";
import { Target, Users, Plug, Zap, Sparkles } from "lucide-react";

interface AgentConfigProps {
  manifest: ProjectManifest;
}

export function AgentConfig({ manifest }: AgentConfigProps) {
  return (
    <Card className="bg-zinc-900 border-zinc-800 m-4 p-6">
      <h2 className="text-lg font-semibold text-zinc-100 mb-4">Agent Configuration</h2>
      <div className="space-y-4">
        {/* Goal */}
        <div>
          <div className="flex items-start gap-2 mb-2">
            <Target className="h-4 w-4 text-zinc-400 mt-0.5" />
            <h3 className="text-sm font-medium text-zinc-300">Goal</h3>
          </div>
          <p className="text-sm text-zinc-100 ml-6">{manifest.goal || "Not specified"}</p>
        </div>

        {/* Target Audience */}
        {manifest.target_audience && (
          <div>
            <div className="flex items-start gap-2 mb-2">
              <Users className="h-4 w-4 text-zinc-400 mt-0.5" />
              <h3 className="text-sm font-medium text-zinc-300">Target Audience</h3>
            </div>
            <p className="text-sm text-zinc-100 ml-6">{manifest.target_audience}</p>
          </div>
        )}

        {/* Integrations */}
        {manifest.integrations.length > 0 && (
          <div>
            <div className="flex items-start gap-2 mb-2">
              <Plug className="h-4 w-4 text-zinc-400 mt-0.5" />
              <h3 className="text-sm font-medium text-zinc-300">Integrations</h3>
            </div>
            <div className="flex flex-wrap gap-2 ml-6">
              {manifest.integrations.map((integration) => (
                <Badge
                  key={integration}
                  variant="secondary"
                  className="bg-blue-500/20 text-blue-300 border-blue-500/30"
                >
                  {integration}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Triggers */}
        {manifest.triggers.length > 0 && (
          <div>
            <div className="flex items-start gap-2 mb-2">
              <Zap className="h-4 w-4 text-zinc-400 mt-0.5" />
              <h3 className="text-sm font-medium text-zinc-300">Triggers</h3>
            </div>
            <div className="flex flex-wrap gap-2 ml-6">
              {manifest.triggers.map((trigger) => (
                <Badge
                  key={trigger}
                  variant="secondary"
                  className="bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                >
                  {trigger}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Capabilities */}
        {manifest.required_capabilities.length > 0 && (
          <div>
            <div className="flex items-start gap-2 mb-2">
              <Sparkles className="h-4 w-4 text-zinc-400 mt-0.5" />
              <h3 className="text-sm font-medium text-zinc-300">Capabilities</h3>
            </div>
            <div className="flex flex-wrap gap-2 ml-6">
              {manifest.required_capabilities.map((capability) => (
                <Badge
                  key={capability}
                  variant="secondary"
                  className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                >
                  {capability}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

