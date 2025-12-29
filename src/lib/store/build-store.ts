"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AgentBuild, BuildState, BuildLog, AgentNode, AgentEdge, ProjectManifest } from "@/lib/types/agent-schema";

interface BuildStore {
  // State
  builds: AgentBuild[];
  currentBuildId: string | null;
  isSyncing: boolean;
  hasFetchedFromServer: boolean;

  // Actions
  createBuild: (conversationId: string, manifest: any) => string;
  updateBuildState: (id: string, state: BuildState) => void;
  addBuildLog: (id: string, log: Omit<BuildLog, "id" | "timestamp">) => void;
  updateBuildCode: (id: string, code: string) => void;
  updateBuildWorkflow: (id: string, workflow: string) => void;
  updateBuildNodes: (id: string, nodes: AgentNode[], edges: AgentEdge[]) => void;
  updateBuildVersion: (id: string, version: string) => void;
  markDeployed: (id: string) => void;
  getBuild: (id: string) => AgentBuild | null;
  getBuildByConversation: (conversationId: string) => AgentBuild | null;
  getDeployedAgents: () => AgentBuild[];
  getAllBuilds: () => AgentBuild[];
  getBuildsByState: (state: BuildState) => AgentBuild[];
  updateBuildManifest: (id: string, manifest: ProjectManifest) => void;
  setCurrentBuild: (id: string | null) => void;
  deleteBuild: (id: string) => void;
  
  // Server sync
  fetchFromServer: () => Promise<void>;
  syncToServer: (id: string) => Promise<void>;
  createOnServer: (conversationId: string, manifest: any) => Promise<string | null>;
  deleteOnServer: (id: string) => Promise<void>;
}

export const useBuildStore = create<BuildStore>()(
  persist(
    (set, get) => ({
      // Initial state
      builds: [],
      currentBuildId: null,
      isSyncing: false,
      hasFetchedFromServer: false,

      // Create a new build
      createBuild: (conversationId, manifest) => {
        const id = `build-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newBuild: AgentBuild = {
          id,
          conversationId,
          manifest,
          state: "PENDING",
          nodes: [],
          edges: [],
          logs: [],
          version: "1.0.0",
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set((state) => ({
          builds: [newBuild, ...state.builds],
          currentBuildId: id,
        }));

        // Create on server in background
        get().createOnServer(conversationId, manifest).then((serverId) => {
          if (serverId) {
            set((state) => ({
              builds: state.builds.map((b) =>
                b.id === id ? { ...b, id: serverId } : b
              ),
              currentBuildId: state.currentBuildId === id ? serverId : state.currentBuildId,
            }));
          }
        });

        return id;
      },

      // Update build state (with validation)
      updateBuildState: (id, state) => {
        // Validate state transition
        const build = get().getBuild(id);
        if (build) {
          try {
            const { transitionBuildState } = require("@/lib/builds/buildStates");
            const validState = transitionBuildState(build.state, state);
            state = validState;
          } catch (error) {
            console.error("Invalid state transition:", error);
            // Still allow the transition but log the error
          }
        }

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
        get().syncToServer(id);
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
        get().syncToServer(id);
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
        get().syncToServer(id);
      },

      // Update build nodes and edges
      updateBuildNodes: (id, nodes, edges) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  nodes,
                  edges,
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
        get().syncToServer(id);
      },

      // Update build version
      updateBuildVersion: (id, version) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  version,
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
        get().syncToServer(id);
      },

      // Mark build as deployed
      markDeployed: (id) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  deployedAt: new Date(),
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
        get().syncToServer(id);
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

      // Get all deployed agents
      getDeployedAgents: () => {
        const state = get();
        return state.builds.filter((b) => b.state === "COMPLETED" && b.deployedAt);
      },

      // Get all builds sorted by updatedAt
      getAllBuilds: () => {
        const state = get();
        return [...state.builds].sort((a, b) => 
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      },

      // Get builds filtered by state
      getBuildsByState: (buildState) => {
        const state = get();
        return state.builds.filter((b) => b.state === buildState);
      },

      // Update build manifest
      updateBuildManifest: (id, manifest) => {
        set((state) => ({
          builds: state.builds.map((build) =>
            build.id === id
              ? {
                  ...build,
                  manifest: {
                    ...build.manifest,
                    ...manifest,
                    integrations: manifest.integrations || build.manifest.integrations,
                    triggers: manifest.triggers || build.manifest.triggers,
                    required_capabilities: manifest.required_capabilities || build.manifest.required_capabilities,
                    inputs: manifest.inputs || build.manifest.inputs,
                  },
                  updatedAt: new Date(),
                }
              : build
          ),
        }));
        get().syncToServer(id);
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
        get().deleteOnServer(id);
      },

      // === SERVER SYNC METHODS ===

      fetchFromServer: async () => {
        if (get().isSyncing) return;
        
        set({ isSyncing: true });
        
        try {
          const response = await fetch("/api/builds");
          if (response.ok) {
            const data = await response.json();
            if (data.success && data.builds) {
              const serverBuilds: AgentBuild[] = data.builds.map((b: any) => ({
                id: b.id,
                conversationId: b.conversation_id,
                manifest: b.manifest,
                state: b.state,
                code: b.code,
                workflow: b.workflow,
                nodes: b.nodes || [],
                edges: b.edges || [],
                logs: b.logs || [],
                version: b.version || "1.0.0",
                createdAt: new Date(b.created_at),
                updatedAt: new Date(b.updated_at),
                completedAt: b.completed_at ? new Date(b.completed_at) : undefined,
                deployedAt: b.deployed_at ? new Date(b.deployed_at) : undefined,
              }));

              set((state) => {
                // Merge with local builds
                const localOnlyBuilds = state.builds.filter(
                  (local) => !serverBuilds.some((server) => server.id === local.id)
                );
                
                return {
                  builds: [...serverBuilds, ...localOnlyBuilds],
                  hasFetchedFromServer: true,
                };
              });
            }
          }
        } catch (error) {
          console.error("Failed to fetch builds from server:", error);
        } finally {
          set({ isSyncing: false });
        }
      },

      syncToServer: async (id) => {
        const build = get().builds.find((b) => b.id === id);
        if (!build) return;

        try {
          await fetch(`/api/builds/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              state: build.state,
              code: build.code,
              workflow: build.workflow,
              nodes: build.nodes,
              edges: build.edges,
              version: build.version,
              logs: build.logs,
              manifest: build.manifest,
              completed_at: build.completedAt?.toISOString(),
              deployed_at: build.deployedAt?.toISOString(),
            }),
          });
        } catch (error) {
          console.error("Failed to sync build to server:", error);
        }
      },

      createOnServer: async (conversationId, manifest) => {
        try {
          const response = await fetch("/api/builds", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conversationId, manifest }),
          });

          if (response.ok) {
            const result = await response.json();
            if (result.success && result.build) {
              return result.build.id;
            }
          }
        } catch (error) {
          console.error("Failed to create build on server:", error);
        }
        return null;
      },

      deleteOnServer: async (id) => {
        try {
          await fetch(`/api/builds/${id}`, { method: "DELETE" });
        } catch (error) {
          console.error("Failed to delete build on server:", error);
        }
      },
    }),
    {
      name: "build-storage",
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          const parsed = JSON.parse(str);
          return {
            ...parsed,
            state: {
              ...parsed.state,
              builds: (parsed.state.builds || []).map((b: any) => ({
                ...b,
                nodes: b.nodes || [],
                edges: b.edges || [],
                version: b.version || "1.0.0",
                manifest: {
                  ...b.manifest,
                  type: b.manifest?.type || "automation",
                  inputs: b.manifest?.inputs || [],
                },
                createdAt: new Date(b.createdAt),
                updatedAt: new Date(b.updatedAt),
                completedAt: b.completedAt ? new Date(b.completedAt) : undefined,
                deployedAt: b.deployedAt ? new Date(b.deployedAt) : undefined,
                logs: (b.logs || []).map((l: any) => ({
                  ...l,
                  timestamp: new Date(l.timestamp),
                })),
              })),
            },
          };
        },
        setItem: (name, value) => {
          const serialized = {
            ...value,
            state: {
              ...value.state,
              builds: value.state.builds.map((b: AgentBuild) => ({
                ...b,
                createdAt: b.createdAt.toISOString(),
                updatedAt: b.updatedAt.toISOString(),
                completedAt: b.completedAt?.toISOString(),
                deployedAt: b.deployedAt?.toISOString(),
                logs: b.logs.map((l) => ({
                  ...l,
                  timestamp: l.timestamp.toISOString(),
                })),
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
