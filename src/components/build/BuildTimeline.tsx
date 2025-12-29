"use client";

import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import type { BuildState } from "@/lib/types/agent-schema";
import { VALID_TRANSITIONS, isTerminalState } from "@/lib/builds/buildStates";

interface BuildTimelineProps {
  currentState: BuildState;
  onStateClick?: (state: BuildState) => void;
}

const stateLabels: Record<BuildState, string> = {
  PENDING: "Pending",
  BUILDING: "Building",
  GENERATING_CODE: "Generating Code",
  CREATING_WORKFLOW: "Creating Workflow",
  DEPLOYING: "Deploying",
  STRESS_TESTING: "The Gauntlet",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

/**
 * BuildTimeline Component
 * 
 * Shows the build state machine with current state highlighted.
 * Displays valid transitions and state history.
 */
export function BuildTimeline({ currentState, onStateClick }: BuildTimelineProps) {
  const states: BuildState[] = [
    "PENDING",
    "BUILDING",
    "GENERATING_CODE",
    "CREATING_WORKFLOW",
    "DEPLOYING",
    "STRESS_TESTING",
    "COMPLETED",
  ];

  const getStateIndex = (state: BuildState): number => {
    return states.indexOf(state);
  };

  const currentIndex = getStateIndex(currentState);
  const isFailed = currentState === "FAILED";
  const isCancelled = currentState === "CANCELLED";

  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-zinc-300 mb-4">Build Progress</h3>
      <div className="space-y-3">
        {states.map((state, index) => {
          const isPast = index < currentIndex;
          const isCurrent = index === currentIndex && !isFailed && !isCancelled;
          const isFuture = index > currentIndex;
          const isActive = isPast || isCurrent;

          let icon: React.ReactNode;
          let color: string;

          if (isFailed && state === "FAILED") {
            icon = <XCircle className="h-4 w-4" />;
            color = "text-red-400";
          } else if (isCancelled && state === "CANCELLED") {
            icon = <XCircle className="h-4 w-4" />;
            color = "text-yellow-400";
          } else if (isCurrent) {
            icon = <Loader2 className="h-4 w-4 animate-spin" />;
            color = "text-blue-400";
          } else if (isPast) {
            icon = <CheckCircle2 className="h-4 w-4" />;
            color = "text-green-400";
          } else {
            icon = <Clock className="h-4 w-4" />;
            color = "text-zinc-500";
          }

          return (
            <div
              key={state}
              className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                isCurrent ? "bg-blue-500/10" : isPast ? "bg-green-500/10" : "bg-zinc-800/50"
              }`}
            >
              <div className={color}>{icon}</div>
              <div className="flex-1">
                <div className={`text-sm font-medium ${isActive ? "text-zinc-200" : "text-zinc-500"}`}>
                  {stateLabels[state]}
                </div>
                {isCurrent && (
                  <div className="text-xs text-zinc-400 mt-0.5">In progress...</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      
      {(isFailed || isCancelled) && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <div className="text-sm font-medium text-red-400 mb-1">
            {isFailed ? "Build Failed" : "Build Cancelled"}
          </div>
          <div className="text-xs text-red-300/80">
            {isFailed
              ? "The build encountered an error. Check the logs for details."
              : "The build was cancelled."}
          </div>
        </div>
      )}
    </Card>
  );
}

