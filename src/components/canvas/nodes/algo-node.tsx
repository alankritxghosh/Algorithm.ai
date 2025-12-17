"use client";

import { memo } from "react";
import { Handle, Position, NodeProps } from "reactflow";
import { motion } from "framer-motion";
import {
  Play,
  Zap,
  GitBranch,
  Mail,
  MessageSquare,
  Brain,
  Database,
  Globe,
  Code2,
  Calendar,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface AlgoNodeData {
  label: string;
  type: "trigger" | "action" | "logic";
  service?: string;
  config?: Record<string, unknown>;
  isGhost?: boolean;
  status?: "active" | "pending" | "error";
}

// Map service names to icons
const getServiceIcon = (service?: string) => {
  if (!service) return Code2;
  
  const iconMap: Record<string, typeof Code2> = {
    gmail: Mail,
    slack: MessageSquare,
    openai: Brain,
    database: Database,
    api: Globe,
    calendar: Calendar,
    notion: FileText,
  };
  
  return iconMap[service.toLowerCase()] || Code2;
};

// Map node types to icons
const getTypeIcon = (type: "trigger" | "action" | "logic") => {
  const iconMap = {
    trigger: Play,
    action: Zap,
    logic: GitBranch,
  };
  
  return iconMap[type];
};

// Status dot colors
const getStatusColor = (status?: "active" | "pending" | "error") => {
  const colorMap = {
    active: "bg-green-500",
    pending: "bg-amber-500",
    error: "bg-red-500",
  };
  
  return status ? colorMap[status] : "bg-zinc-600";
};

function AlgoNodeComponent({ data, selected }: NodeProps<AlgoNodeData>) {
  const { label, type, service, config, isGhost, status } = data;
  
  const ServiceIcon = service ? getServiceIcon(service) : getTypeIcon(type);
  const TypeIcon = getTypeIcon(type);
  
  // Determine handle configuration based on type
  const hasTargetHandle = type !== "trigger";
  const hasSourceHandle = true;

  return (
    <motion.div
      initial={!isGhost ? { scale: 0.8, opacity: 0 } : undefined}
      animate={!isGhost ? { scale: 1, opacity: 1 } : undefined}
      transition={{ duration: 0.3, type: "spring", stiffness: 200 }}
      className={cn(
        "min-w-[240px] rounded-lg backdrop-blur border transition-all",
        "bg-zinc-900/90",
        isGhost
          ? "opacity-50 border-dashed border-zinc-600"
          : "border-white/10",
        selected && "ring-2 ring-indigo-500/50 shadow-lg shadow-indigo-500/20"
      )}
    >
      {/* Handles */}
      {hasTargetHandle && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-zinc-900"
        />
      )}
      {hasSourceHandle && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-zinc-900"
        />
      )}

      {/* Header */}
      <div className="h-8 px-3 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2">
          <TypeIcon className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            {label}
          </span>
        </div>
        
        {/* Status Dot */}
        <div
          className={cn(
            "h-2 w-2 rounded-full transition-colors",
            getStatusColor(status)
          )}
          title={status || "idle"}
        />
      </div>

      {/* Body */}
      <div className="p-3 space-y-2">
        {/* Service Badge */}
        {service && (
          <div className="flex items-center gap-2">
            <ServiceIcon className="h-4 w-4 text-indigo-400" />
            <span className="text-xs font-mono text-zinc-300">{service}</span>
          </div>
        )}

        {/* Config Preview */}
        {config && Object.keys(config).length > 0 && (
          <div className="space-y-1">
            {Object.entries(config)
              .slice(0, 3) // Show max 3 config items
              .map(([key, value]) => (
                <div key={key} className="flex items-start gap-2 text-xs font-mono">
                  <span className="text-zinc-500 shrink-0">{key}:</span>
                  <span className="text-zinc-300 truncate" title={String(value)}>
                    {typeof value === "object"
                      ? JSON.stringify(value)
                      : String(value)}
                  </span>
                </div>
              ))}
            {Object.keys(config).length > 3 && (
              <div className="text-xs font-mono text-zinc-500">
                +{Object.keys(config).length - 3} more...
              </div>
            )}
          </div>
        )}

        {/* Type Badge */}
        <div className="pt-1">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider",
              type === "trigger" && "bg-green-500/10 text-green-400",
              type === "action" && "bg-indigo-500/10 text-indigo-400",
              type === "logic" && "bg-amber-500/10 text-amber-400"
            )}
          >
            {type}
          </span>
        </div>
      </div>

      {/* Ghost State Overlay Indicator */}
      {isGhost && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="px-2 py-1 bg-zinc-800/90 border border-zinc-600 rounded text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
            Preview
          </div>
        </div>
      )}
    </motion.div>
  );
}

// Memoize to prevent unnecessary re-renders
export const AlgoNode = memo(AlgoNodeComponent);
