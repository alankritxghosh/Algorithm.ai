"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";

interface WorkerHealthStatus {
  status: "healthy" | "unhealthy" | "unknown";
  timestamp?: string;
  taskQueue?: string;
  error?: string;
}

/**
 * WorkerStatusBanner Component
 * 
 * Displays the status of the Temporal worker service.
 * Shows an error banner if the worker is offline.
 */
export function WorkerStatusBanner() {
  const [healthStatus, setHealthStatus] = useState<WorkerHealthStatus>({
    status: "unknown",
  });
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch("/api/worker/health");
        const data = await response.json();
        setHealthStatus(data);
      } catch (error) {
        setHealthStatus({
          status: "unhealthy",
          error: "Failed to check worker status",
        });
      } finally {
        setIsChecking(false);
      }
    };

    // Check immediately
    checkHealth();

    // Poll every 30 seconds
    const interval = setInterval(checkHealth, 30000);

    return () => clearInterval(interval);
  }, []);

  // Don't show banner if healthy
  if (healthStatus.status === "healthy") {
    return null;
  }

  // Show error banner if unhealthy or unknown
  return (
    <Card className="border-red-500/50 bg-red-500/10 mb-4">
      <div className="p-4 flex items-start gap-3">
        {isChecking ? (
          <Loader2 className="h-5 w-5 text-yellow-400 animate-spin mt-0.5" />
        ) : (
          <AlertTriangle className="h-5 w-5 text-red-400 mt-0.5" />
        )}
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-red-400 mb-1">
            Execution Engine Offline
          </h3>
          <p className="text-sm text-red-300/80">
            The Temporal worker is not running. Agent executions will not work
            until the worker is started.
          </p>
          {healthStatus.error && (
            <p className="text-xs text-red-400/60 mt-1">
              Error: {healthStatus.error}
            </p>
          )}
          <p className="text-xs text-red-400/60 mt-2">
            Start the worker with: <code className="bg-red-500/20 px-1 py-0.5 rounded">npm run worker:start</code>
          </p>
        </div>
      </div>
    </Card>
  );
}

