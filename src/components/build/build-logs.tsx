"use client";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { type BuildLog } from "@/lib/types/agent-schema";
import { Terminal, CheckCircle2, AlertCircle, Info, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";

interface BuildLogsProps {
  logs: BuildLog[];
}

const logIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  error: XCircle,
};

const logColors = {
  info: "text-blue-400",
  success: "text-green-400",
  warning: "text-yellow-400",
  error: "text-red-400",
};

export function BuildLogs({ logs }: BuildLogsProps) {
  return (
    <div className="overflow-hidden flex flex-col">
      <div className="border-b border-zinc-800 px-4 py-3 bg-zinc-900 flex items-center gap-2">
        <Terminal className="h-4 w-4 text-zinc-400" />
        <h3 className="text-sm font-medium text-zinc-100">Build Logs</h3>
        <span className="text-xs text-zinc-500 ml-auto">{logs.length} entries</span>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          <AnimatePresence>
            {logs.length === 0 ? (
              <div className="text-center py-8">
                <Terminal className="h-12 w-12 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm text-zinc-500">No logs yet</p>
              </div>
            ) : (
              logs.map((log) => {
                const Icon = logIcons[log.level];
                const color = logColors[log.level];

                return (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-3 text-xs"
                  >
                    <Icon className={`h-3 w-3 mt-0.5 flex-shrink-0 ${color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-zinc-500">
                          {format(log.timestamp, "HH:mm:ss")}
                        </span>
                        <span className={`font-medium ${color}`}>
                          {log.level.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-zinc-300">{log.message}</p>
                    </div>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
}

