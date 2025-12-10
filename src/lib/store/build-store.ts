"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AgentBuild, BuildState, BuildLog } from "@/lib/types/agent-schema";

interface BuildStore {
  // State
  builds: AgentBuild[];
  currentBuildId: string | null;

  // Actions
  createBuild: (conversationId: string, manifest: any) => string;
  updateBuildState: (id: string, state: BuildState) => void;
  addBuildLog: (id: string, log: Omit<BuildLog, "id" | "timestamp">) => void;
  updateBuildCode: (id: string, code: string) => void;
  updateBuildWorkflow: (id: string, workflow: string) => void;
  getBuild: (id: string) => AgentBuild | null;
  getBuildByConversation: (conversationId: string) => AgentBuild | null;
  setCurrentBuild: (id: string | null) => void;
  deleteBuild: (id: string) => void;
}

export const useBuildStore = create<BuildStore>()(
  persist(
    (set, get) => ({
      // Initial state
      builds: [],
      currentBuildId: null,

      // Create a new build
      createBuild: (conversationId, manifest) => {
        const id = `build-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newBuild: AgentBuild = {
          id,
          conversationId,
          manifest,
          state: "PENDING",
          logs: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set((state) => ({
          builds: [newBuild, ...state.builds],
          currentBuildId: id,
        }));

        return id;
      },

      // Update build state
      updateBuildState: (id, state) => {
        set((storeState) => ({
          builds: storeState.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  state,
                  updatedAt: new Date(),
                  completedAt: state === "COMPLETED" || state === "FAILED" ? new Date() : build.completedAt,
                }
              : build
          ),
        }));
      },

      // Add build log
      addBuildLog: (id, log) => {
        const logEntry: BuildLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date(),
          ...log,
        };

        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  logs: [...build.logs, logEntry],
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
      },

      // Update build code
      updateBuildCode: (id, code) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  code,
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
      },

      // Update build workflow
      updateBuildWorkflow: (id, workflow) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  workflow,
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
      },

      // Get build by ID
      getBuild: (id) => {
        const state = get();
        return state.builds.find((b) => b.id === id) || null;
      },

      // Get build by conversation ID
      getBuildByConversation: (conversationId) => {
        const state = get();
        return state.builds.find((b) => b.conversationId === conversationId) || null;
      },

      // Set current build
      setCurrentBuild: (id) => {
        set({ currentBuildId: id });
      },

      // Delete build
      deleteBuild: (id) => {
        set((state) => ({
          builds: state.builds.filter((b) => b.id !== id),
          currentBuildId: state.currentBuildId === id ? null : state.currentBuildId,
        }));
      },
    }),
    {
      name: "build-storage",
      serialize: (state) => {
        return JSON.stringify({
          ...state,
          state: {
            ...state.state,
            builds: state.state.builds.map((b: AgentBuild) => ({
              ...b,
              createdAt: b.createdAt.toISOString(),
              updatedAt: b.updatedAt.toISOString(),
              completedAt: b.completedAt?.toISOString(),
              logs: b.logs.map((l) => ({
                ...l,
                timestamp: l.timestamp.toISOString(),
              })),
            })),
          },
        });
      },
      deserialize: (str) => {
        const parsed = JSON.parse(str);
        return {
          ...parsed,
          state: {
            ...parsed.state,
            builds: parsed.state.builds.map((b: any) => ({
              ...b,
              createdAt: new Date(b.createdAt),
              updatedAt: new Date(b.updatedAt),
              completedAt: b.completedAt ? new Date(b.completedAt) : undefined,
              logs: b.logs.map((l: any) => ({
                ...l,
                timestamp: new Date(l.timestamp),
              })),
            })),
          },
        };
      },
    }
  )
);

