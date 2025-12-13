"use client";

/**
 * LiveFeed Component
 * 
 * Real-time display of agent execution status.
 * Polls the status API and renders a vertical timeline with live updates.
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Clock, 
  AlertTriangle,
  RefreshCw,
  Zap,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Trophy,
  Timer,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  type WorkflowNarrative,
  type NarrativeEvent,
  type NarrativeStatus,
  formatDuration,
  getStatusColor,
  isActiveStatus,
} from "@/lib/temporal/event-transformer";

// =============================================================================
// TYPES
// =============================================================================

interface LiveFeedProps {
  workflowId: string;
  onComplete?: (narrative: WorkflowNarrative) => void;
  pollingInterval?: number;
  className?: string;
}

interface StatusResponse {
  success: boolean;
  workflowId: string;
  narrative?: WorkflowNarrative;
  error?: string;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function LiveFeed({
  workflowId,
  onComplete,
  pollingInterval = 1000,
  className = "",
}: LiveFeedProps) {
  const [narrative, setNarrative] = useState<WorkflowNarrative | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedEvents, setExpandedEvents] = useState<Set<string>>(new Set());
  
  // Fetch status from API
  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch(`/api/agent/${workflowId}/status`);
      const data: StatusResponse = await response.json();
      
      if (data.success && data.narrative) {
        setNarrative(data.narrative);
        setError(null);
        
        // Check if workflow is complete
        if (
          data.narrative.status === "completed" ||
          data.narrative.status === "failed" ||
          data.narrative.status === "cancelled"
        ) {
          onComplete?.(data.narrative);
        }
      } else {
        setError(data.error || "Failed to fetch status");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setIsLoading(false);
    }
  }, [workflowId, onComplete]);
  
  // Polling effect
  useEffect(() => {
    // Initial fetch
    fetchStatus();
    
    // Set up polling
    const interval = setInterval(() => {
      // Only poll if workflow is still running
      if (
        !narrative ||
        narrative.status === "running" ||
        narrative.status === "pending"
      ) {
        fetchStatus();
      }
    }, pollingInterval);
    
    return () => clearInterval(interval);
  }, [fetchStatus, pollingInterval, narrative?.status]);
  
  // Toggle event expansion
  const toggleEventExpand = (eventId: string) => {
    setExpandedEvents(prev => {
      const next = new Set(prev);
      if (next.has(eventId)) {
        next.delete(eventId);
      } else {
        next.add(eventId);
      }
      return next;
    });
  };
  
  // Loading state
  if (isLoading && !narrative) {
    return (
      <Card className={`bg-zinc-900 border-zinc-800 p-6 ${className}`}>
        <div className="flex items-center justify-center gap-3 text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Connecting to agent...</span>
        </div>
      </Card>
    );
  }
  
  // Error state
  if (error && !narrative) {
    return (
      <Card className={`bg-zinc-900 border-zinc-800 p-6 ${className}`}>
        <div className="flex items-center gap-3 text-red-400">
          <XCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      </Card>
    );
  }
  
  if (!narrative) {
    return null;
  }
  
  return (
    <Card className={`bg-zinc-900 border-zinc-800 overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-zinc-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <WorkflowStatusIcon status={narrative.status} />
            <div>
              <h3 className="font-semibold text-white">{narrative.workflowName}</h3>
              <p className="text-sm text-zinc-400">
                {narrative.completedCount} of {narrative.totalSteps} steps completed
              </p>
            </div>
          </div>
          
          {/* Duration badge */}
          {narrative.durationMs && (
            <Badge variant="outline" className="bg-zinc-800 border-zinc-700">
              <Timer className="w-3 h-3 mr-1" />
              {formatDuration(narrative.durationMs)}
            </Badge>
          )}
        </div>
        
        {/* Progress bar */}
        <div className="mt-4 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${
              narrative.status === "failed" 
                ? "bg-red-500" 
                : narrative.status === "completed"
                  ? "bg-green-500"
                  : "bg-blue-500"
            }`}
            initial={{ width: 0 }}
            animate={{ 
              width: `${(narrative.completedCount / Math.max(narrative.totalSteps, 1)) * 100}%` 
            }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>
      
      {/* Timeline */}
      <div className="px-6 py-4 max-h-[400px] overflow-y-auto">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-[11px] top-0 bottom-0 w-0.5 bg-zinc-800" />
          
          {/* Events */}
          <AnimatePresence mode="popLayout">
            {narrative.events.map((event, index) => (
              <TimelineEvent
                key={event.id}
                event={event}
                isLast={index === narrative.events.length - 1}
                isExpanded={expandedEvents.has(event.id)}
                onToggleExpand={() => toggleEventExpand(event.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>
      
      {/* Summary card (shown when complete) */}
      {narrative.summary && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-6 py-4 border-t border-zinc-800"
        >
          <SummaryCard summary={narrative.summary} />
        </motion.div>
      )}
    </Card>
  );
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

/**
 * Workflow status icon
 */
function WorkflowStatusIcon({ status }: { status: WorkflowNarrative["status"] }) {
  switch (status) {
    case "running":
      return (
        <div className="relative">
          <Zap className="w-6 h-6 text-yellow-400" />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-yellow-400 rounded-full animate-ping" />
        </div>
      );
    case "completed":
      return <CheckCircle2 className="w-6 h-6 text-green-400" />;
    case "failed":
      return <XCircle className="w-6 h-6 text-red-400" />;
    case "cancelled":
      return <XCircle className="w-6 h-6 text-zinc-400" />;
    default:
      return <Clock className="w-6 h-6 text-zinc-400" />;
  }
}

/**
 * Single timeline event
 */
function TimelineEvent({
  event,
  isLast,
  isExpanded,
  onToggleExpand,
}: {
  event: NarrativeEvent;
  isLast: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const isActive = isActiveStatus(event.status);
  const hasError = event.error && event.status === "retrying";
  
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={`relative pl-8 ${isLast ? "" : "pb-4"}`}
    >
      {/* Timeline dot */}
      <div
        className={`absolute left-0 top-1 w-6 h-6 rounded-full flex items-center justify-center
          ${getStatusBgClass(event.status)}
          ${isActive ? "ring-2 ring-offset-2 ring-offset-zinc-900" : ""}
          ${event.status === "executing" ? "ring-yellow-400" : ""}
          ${event.status === "retrying" ? "ring-orange-400" : ""}
        `}
      >
        <EventIcon status={event.status} isActive={isActive} />
      </div>
      
      {/* Content */}
      <div
        className={`rounded-lg p-3 transition-colors ${
          isActive 
            ? "bg-zinc-800/50 border border-zinc-700" 
            : "bg-transparent hover:bg-zinc-800/30"
        }`}
      >
        {/* Main message */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <p className={`text-sm font-medium ${
              event.status === "completed" ? "text-zinc-300" :
              event.status === "failed" ? "text-red-300" :
              isActive ? "text-white" : "text-zinc-400"
            }`}>
              {event.message}
            </p>
            
            {/* Timestamp and duration */}
            <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500">
              <span>{formatTimestamp(event.timestamp)}</span>
              {event.durationMs && (
                <>
                  <span>•</span>
                  <span>{formatDuration(event.durationMs)}</span>
                </>
              )}
              {event.retryCount && event.retryCount > 0 && (
                <>
                  <span>•</span>
                  <span className="text-orange-400">
                    Attempt {event.retryCount + 1}
                  </span>
                </>
              )}
            </div>
          </div>
          
          {/* Error indicator with "Why?" tooltip */}
          {hasError && (
            <button
              onClick={onToggleExpand}
              className="flex items-center gap-1 px-2 py-1 text-xs text-orange-400 
                bg-orange-400/10 rounded hover:bg-orange-400/20 transition-colors"
            >
              <HelpCircle className="w-3 h-3" />
              Why?
              {isExpanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
        
        {/* Error details (expandable) */}
        <AnimatePresence>
          {hasError && isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                  <div className="text-sm">
                    <p className="text-red-300 font-medium">Error Details</p>
                    <p className="text-red-200/70 mt-1 font-mono text-xs">
                      {event.error}
                    </p>
                    {event.maxRetries && (
                      <p className="text-red-200/50 mt-2 text-xs">
                        Will retry up to {event.maxRetries} times with exponential backoff
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
      {/* Pulse animation for active steps */}
      {isActive && (
        <motion.div
          className="absolute left-0 top-1 w-6 h-6 rounded-full bg-current opacity-30"
          animate={{
            scale: [1, 1.5, 1],
            opacity: [0.3, 0, 0.3],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{
            color: event.status === "executing" ? "#facc15" : "#fb923c",
          }}
        />
      )}
    </motion.div>
  );
}

/**
 * Event status icon
 */
function EventIcon({ status, isActive }: { status: NarrativeStatus; isActive: boolean }) {
  const iconClass = "w-3.5 h-3.5";
  
  switch (status) {
    case "completed":
      return <CheckCircle2 className={`${iconClass} text-green-400`} />;
    case "failed":
      return <XCircle className={`${iconClass} text-red-400`} />;
    case "executing":
      return <Loader2 className={`${iconClass} text-yellow-400 animate-spin`} />;
    case "retrying":
      return <RefreshCw className={`${iconClass} text-orange-400 animate-spin`} />;
    case "preparing":
      return <Loader2 className={`${iconClass} text-blue-400 animate-spin`} />;
    case "skipped":
      return <ChevronDown className={`${iconClass} text-zinc-500`} />;
    default:
      return <Clock className={`${iconClass} text-zinc-500`} />;
  }
}

/**
 * Summary card shown when workflow completes
 */
function SummaryCard({ summary }: { summary: WorkflowNarrative["summary"] }) {
  if (!summary) return null;
  
  return (
    <div className={`rounded-lg p-4 ${
      summary.success 
        ? "bg-green-500/10 border border-green-500/20" 
        : "bg-red-500/10 border border-red-500/20"
    }`}>
      <div className="flex items-center gap-3">
        {summary.success ? (
          <div className="p-2 bg-green-500/20 rounded-full">
            <Trophy className="w-6 h-6 text-green-400" />
          </div>
        ) : (
          <div className="p-2 bg-red-500/20 rounded-full">
            <XCircle className="w-6 h-6 text-red-400" />
          </div>
        )}
        
        <div className="flex-1">
          <h4 className={`font-semibold ${
            summary.success ? "text-green-300" : "text-red-300"
          }`}>
            {summary.success ? "Workflow Completed!" : "Workflow Failed"}
          </h4>
          <p className="text-sm text-zinc-400 mt-1">
            {summary.stepsCompleted} steps completed
            {summary.stepsFailed > 0 && ` • ${summary.stepsFailed} failed`}
            {" • "}Total time: {summary.totalDuration}
          </p>
        </div>
      </div>
      
      {summary.outputPreview && (
        <div className="mt-3 p-3 bg-zinc-800/50 rounded-lg">
          <p className="text-xs text-zinc-400 mb-1">Output Preview</p>
          <p className="text-sm text-zinc-300 font-mono truncate">
            {summary.outputPreview}
          </p>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Get background class for status
 */
function getStatusBgClass(status: NarrativeStatus): string {
  const classes: Record<NarrativeStatus, string> = {
    pending: "bg-zinc-700",
    preparing: "bg-blue-500/20",
    executing: "bg-yellow-500/20",
    completed: "bg-green-500/20",
    failed: "bg-red-500/20",
    retrying: "bg-orange-500/20",
    skipped: "bg-zinc-700",
  };
  return classes[status];
}

/**
 * Format timestamp for display
 */
function formatTimestamp(date: Date): string {
  const d = new Date(date);
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// =============================================================================
// EXPORTS
// =============================================================================

export default LiveFeed;
