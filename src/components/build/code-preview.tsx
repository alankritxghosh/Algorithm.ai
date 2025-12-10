"use client";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Code2, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

interface CodePreviewProps {
  code?: string;
  isBuilding: boolean;
}

export function CodePreview({ code, isBuilding }: CodePreviewProps) {
  return (
    <div className="border-b border-zinc-800 overflow-hidden flex flex-col">
      <div className="border-b border-zinc-800 px-4 py-3 bg-zinc-900 flex items-center gap-2">
        <Code2 className="h-4 w-4 text-zinc-400" />
        <h3 className="text-sm font-medium text-zinc-100">Generated Code</h3>
        {isBuilding && (
          <Loader2 className="h-3 w-3 text-zinc-500 animate-spin ml-auto" />
        )}
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4">
          {code ? (
            <motion.pre
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xs font-mono text-zinc-300 bg-zinc-950 p-4 rounded border border-zinc-800 overflow-x-auto"
            >
              <code>{code}</code>
            </motion.pre>
          ) : (
            <div className="flex items-center justify-center h-full min-h-[200px]">
              <div className="text-center">
                <Code2 className="h-12 w-12 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm text-zinc-500">
                  {isBuilding ? "Generating code..." : "No code generated yet"}
                </p>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

