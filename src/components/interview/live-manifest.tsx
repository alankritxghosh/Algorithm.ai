"use client";

import { useInterviewStore } from "@/lib/store/interview-store";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  Users,
  Plug,
  Zap,
  Sparkles,
} from "lucide-react";

export function LiveManifest() {
  const manifest = useInterviewStore((state) => state.manifest);

  // Defensive: ensure arrays exist
  const integrations = manifest.integrations || [];
  const triggers = manifest.triggers || [];
  const capabilities = manifest.required_capabilities || [];

  return (
    <div className="h-full flex flex-col">
      {/* Sticky Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4 sticky top-0 z-10">
        <h2 className="text-lg font-semibold text-zinc-100">
          Live Context
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          Requirements extracted in real-time
        </p>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1 px-6 py-4">
        <div className="space-y-6">
          {/* Goal */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Target className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-1">
                  Goal
                </h3>
                {manifest.goal ? (
                  <p className="text-sm text-zinc-100">{manifest.goal}</p>
                ) : (
                  <p className="text-sm text-zinc-500 italic">
                    Not yet identified
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Target Audience */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Users className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-1">
                  Target Audience
                </h3>
                {manifest.target_audience ? (
                  <p className="text-sm text-zinc-100">
                    {manifest.target_audience}
                  </p>
                ) : (
                  <p className="text-sm text-zinc-500 italic">
                    Not yet identified
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Integrations */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Plug className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Integrations
                </h3>
                {integrations.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence>
                      {integrations.map((integration) => (
                        <motion.div
                          key={integration}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                        >
                          <Badge
                            variant="secondary"
                            className="bg-blue-500/20 text-blue-300 border-blue-500/30"
                          >
                            {integration}
                          </Badge>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500 italic">None detected</p>
                )}
              </div>
            </div>
          </Card>

          {/* Triggers */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Zap className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Triggers
                </h3>
                {triggers.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence>
                      {triggers.map((trigger) => (
                        <motion.div
                          key={trigger}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                        >
                          <Badge
                            variant="secondary"
                            className="bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                          >
                            {trigger}
                          </Badge>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500 italic">None detected</p>
                )}
              </div>
            </div>
          </Card>

          {/* Required Capabilities */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Required Capabilities
                </h3>
                {capabilities.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence>
                      {capabilities.map((capability) => (
                        <motion.div
                          key={capability}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                        >
                          <Badge
                            variant="secondary"
                            className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                          >
                            {capability}
                          </Badge>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500 italic">None detected</p>
                )}
              </div>
            </div>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}

