"use client";

/**
 * useWorkflowStatus Hook
 * 
 * Custom hook for polling workflow status with automatic cleanup
 * and completion detection.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import type { WorkflowNarrative } from "@/lib/temporal/event-transformer";

interface StatusResponse {
  success: boolean;
  workflowId: string;
  narrative?: WorkflowNarrative;
  error?: string;
  cached?: boolean;
}

interface UseWorkflowStatusOptions {
  pollingInterval?: number;
  enabled?: boolean;
  onComplete?: (narrative: WorkflowNarrative) => void;
  onError?: (error: string) => void;
}

interface UseWorkflowStatusResult {
  narrative: WorkflowNarrative | null;
  isLoading: boolean;
  error: string | null;
  isComplete: boolean;
  refetch: () => Promise<void>;
}

/**
 * Hook for polling workflow execution status
 * 
 * @param workflowId - The Temporal workflow ID to poll
 * @param options - Configuration options
 * @returns Status data and control functions
 */
export function useWorkflowStatus(
  workflowId: string | null,
  options: UseWorkflowStatusOptions = {}
): UseWorkflowStatusResult {
  const {
    pollingInterval = 1000,
    enabled = true,
    onComplete,
    onError,
  } = options;
  
  const [narrative, setNarrative] = useState<WorkflowNarrative | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  
  // Ref to track if component is mounted
  const isMountedRef = useRef(true);
  
  // Ref to store latest callbacks without causing effect re-runs
  const callbacksRef = useRef({ onComplete, onError });
  callbacksRef.current = { onComplete, onError };
  
  // Fetch function
  const fetchStatus = useCallback(async () => {
    if (!workflowId) return;
    
    setIsLoading(true);
    
    try {
      const response = await fetch(`/api/agent/${workflowId}/status`);
      const data: StatusResponse = await response.json();
      
      if (!isMountedRef.current) return;
      
      if (data.success && data.narrative) {
        setNarrative(data.narrative);
        setError(null);
        
        // Check completion status
        const isWorkflowComplete = 
          data.narrative.status === "completed" ||
          data.narrative.status === "failed" ||
          data.narrative.status === "cancelled";
        
        if (isWorkflowComplete) {
          setIsComplete(true);
          callbacksRef.current.onComplete?.(data.narrative);
        }
      } else {
        const errorMsg = data.error || "Failed to fetch status";
        setError(errorMsg);
        callbacksRef.current.onError?.(errorMsg);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      
      const errorMsg = err instanceof Error ? err.message : "Network error";
      setError(errorMsg);
      callbacksRef.current.onError?.(errorMsg);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [workflowId]);
  
  // Polling effect
  useEffect(() => {
    isMountedRef.current = true;
    
    if (!enabled || !workflowId) {
      return;
    }
    
    // Initial fetch
    fetchStatus();
    
    // Set up polling interval
    const intervalId = setInterval(() => {
      // Only poll if not complete
      if (!isComplete) {
        fetchStatus();
      }
    }, pollingInterval);
    
    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, [enabled, workflowId, pollingInterval, fetchStatus, isComplete]);
  
  // Reset when workflow ID changes
  useEffect(() => {
    setNarrative(null);
    setError(null);
    setIsComplete(false);
  }, [workflowId]);
  
  return {
    narrative,
    isLoading,
    error,
    isComplete,
    refetch: fetchStatus,
  };
}

export default useWorkflowStatus;
