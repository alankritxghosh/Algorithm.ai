"use client";

import { Card } from "@/components/ui/card";
import { AlertTriangle, CheckCircle2, TestTube } from "lucide-react";
import type { ExecutionMode } from "@/lib/executions/types";

interface ExecutionModeBannerProps {
  mode: ExecutionMode;
  className?: string;
}

/**
 * ExecutionModeBanner Component
 * 
 * Displays a prominent banner indicating the execution mode (LIVE or SIMULATION).
 * Makes it impossible to miss whether actions are real or simulated.
 */
export function ExecutionModeBanner({ mode, className }: ExecutionModeBannerProps) {
  const isLive = mode === "LIVE";
  const isSimulation = mode === "SIMULATION_NO_CREDENTIALS";

  if (isLive) {
    return (
      <Card className={`border-green-500/50 bg-green-500/10 ${className || ""}`}>
        <div className="p-3 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-400 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-green-400 mb-0.5">
              LIVE EXECUTION MODE
            </h3>
            <p className="text-xs text-green-300/80">
              Real actions will be performed. Emails will be sent, API calls will be made, and data will be modified.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  if (isSimulation) {
    return (
      <Card className={`border-yellow-500/50 bg-yellow-500/10 ${className || ""}`}>
        <div className="p-3 flex items-center gap-3">
          <TestTube className="h-5 w-5 text-yellow-400 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-yellow-400 mb-0.5">
              SIMULATION MODE - No Real Actions Taken
            </h3>
            <p className="text-xs text-yellow-300/80">
              This is a simulation. No emails will be sent, no API calls will be made, and no data will be modified.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return null;
}

