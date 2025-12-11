"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Execution, ExecutionLog } from "@/lib/types/agent-schema";

interface ExecutionStore {
  // State
  executions: Execution[];
  executionLogs: ExecutionLog[];
  
  // Actions
  startExecution: (agentId: string, input: Record<string, any>) => string;
  completeExecution: (executionId: string, output: Record<string, any>) => void;
  failExecution: (executionId: string, error: string) => void;
  addExecutionLog: (log: Omit<ExecutionLog, "id" | "timestamp">) => void;
  getExecutionsByAgent: (agentId: string) => Execution[];
  getExecutionLogs: (executionId: string) => ExecutionLog[];
  clearExecutions: (agentId: string) => void;
}

export const useExecutionStore = create<ExecutionStore>()(
  persist(
    (set, get) => ({
      executions: [],
      executionLogs: [],

      startExecution: (agentId, input) => {
        const id = `exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const execution: Execution = {
          id,
          agentId,
          status: "running",
          input,
          startedAt: new Date(),
        };

        set((state) => ({
          executions: [execution, ...state.executions],
        }));

        return id;
      },

      completeExecution: (executionId, output) => {
        set((state) => ({
          executions: state.executions.map((exec) =>
            exec.id === executionId
              ? {
                  ...exec,
                  status: "success" as const,
                  output,
                  completedAt: new Date(),
                  durationMs: new Date().getTime() - new Date(exec.startedAt).getTime(),
                }
              : exec
          ),
        }));
      },

      failExecution: (executionId, error) => {
        set((state) => ({
          executions: state.executions.map((exec) =>
            exec.id === executionId
              ? {
                  ...exec,
                  status: "failed" as const,
                  error,
                  completedAt: new Date(),
                  durationMs: new Date().getTime() - new Date(exec.startedAt).getTime(),
                }
              : exec
          ),
        }));
      },

      addExecutionLog: (log) => {
        const logEntry: ExecutionLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date(),
          ...log,
        };

        set((state) => ({
          executionLogs: [...state.executionLogs, logEntry],
        }));
      },

      getExecutionsByAgent: (agentId) => {
        return get().executions.filter((e) => e.agentId === agentId);
      },

      getExecutionLogs: (executionId) => {
        return get().executionLogs.filter((l) => l.executionId === executionId);
      },

      clearExecutions: (agentId) => {
        set((state) => ({
          executions: state.executions.filter((e) => e.agentId !== agentId),
          executionLogs: state.executionLogs.filter((l) => {
            const exec = state.executions.find((e) => e.id === l.executionId);
            return exec?.agentId !== agentId;
          }),
        }));
      },
    }),
    {
      name: "execution-storage",
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          const parsed = JSON.parse(str);
          return {
            ...parsed,
            state: {
              ...parsed.state,
              executions: (parsed.state.executions || []).map((e: any) => ({
                ...e,
                startedAt: new Date(e.startedAt),
                completedAt: e.completedAt ? new Date(e.completedAt) : undefined,
              })),
              executionLogs: (parsed.state.executionLogs || []).map((l: any) => ({
                ...l,
                timestamp: new Date(l.timestamp),
              })),
            },
          };
        },
        setItem: (name, value) => {
          const serialized = {
            ...value,
            state: {
              ...value.state,
              executions: value.state.executions.map((e: Execution) => ({
                ...e,
                startedAt: e.startedAt.toISOString(),
                completedAt: e.completedAt?.toISOString(),
              })),
              executionLogs: value.state.executionLogs.map((l: ExecutionLog) => ({
                ...l,
                timestamp: l.timestamp.toISOString(),
              })),
            },
          };
          localStorage.setItem(name, JSON.stringify(serialized));
        },
        removeItem: (name) => localStorage.removeItem(name),
      },
    }
  )
);
