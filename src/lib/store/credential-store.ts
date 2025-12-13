"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  IntegrationCredential,
  IntegrationType,
  CredentialData,
  NodeCredentialBinding,
  AgentCredentialConfig,
} from "@/lib/types/agent-schema";
import { encryptCredential, decryptCredential, maskApiKey } from "@/lib/utils/crypto";

interface CredentialStore {
  // State
  credentials: IntegrationCredential[];
  agentConfigs: AgentCredentialConfig[];
  isUnlocked: boolean;

  // Initialization
  unlock: () => void;
  lock: () => void;

  // CRUD Operations
  addCredential: (
    type: IntegrationType,
    name: string,
    data: CredentialData
  ) => Promise<string>;
  updateCredential: (id: string, data: CredentialData) => Promise<void>;
  deleteCredential: (id: string) => void;
  getCredential: (id: string) => IntegrationCredential | null;
  getDecryptedCredential: (id: string) => Promise<CredentialData | null>;
  updateLastUsed: (id: string) => void;

  // Binding Operations
  bindToNode: (
    agentId: string,
    nodeId: string,
    credentialId: string,
    integrationName: string
  ) => void;
  unbindNode: (agentId: string, nodeId: string) => void;
  getNodeBinding: (agentId: string, nodeId: string) => NodeCredentialBinding | null;
  getAgentBindings: (agentId: string) => NodeCredentialBinding[];
  clearAgentBindings: (agentId: string) => void;

  // Query Operations
  getByType: (type: IntegrationType) => IntegrationCredential[];
  hasCredentialFor: (integrationName: string) => boolean;
  getCredentialForIntegration: (integrationName: string) => IntegrationCredential | null;
  getMaskedCredential: (id: string) => Promise<{ key: string; masked: string } | null>;
}

/**
 * Maps common integration names to IntegrationType
 */
function normalizeIntegrationName(name: string): IntegrationType | null {
  const normalized = name.toLowerCase().replace(/\s+/g, "_");
  
  const mapping: Record<string, IntegrationType> = {
    openai: "openai",
    "open_ai": "openai",
    anthropic: "anthropic",
    claude: "anthropic",
    gemini: "gemini",
    google_ai: "gemini",
    slack: "slack",
    gmail: "gmail",
    google_mail: "gmail",
    notion: "notion",
    google_sheets: "google_sheets",
    sheets: "google_sheets",
    custom: "custom_http",
    custom_http: "custom_http",
    http: "custom_http",
    webhook: "custom_http",
  };

  return mapping[normalized] || null;
}

export const useCredentialStore = create<CredentialStore>()(
  persist(
    (set, get) => ({
      // Initial state
      credentials: [],
      agentConfigs: [],
      isUnlocked: false,

      // Unlock the store (credentials become usable)
      unlock: () => {
        set({ isUnlocked: true });
      },

      // Lock the store
      lock: () => {
        set({ isUnlocked: false });
      },

      // Add a new credential
      addCredential: async (type, name, data) => {
        const id = `cred-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Encrypt the credential data
        const encryptedData = await encryptCredential(data);

        const newCredential: IntegrationCredential = {
          id,
          type,
          name,
          encryptedData,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set((state) => ({
          credentials: [...state.credentials, newCredential],
        }));

        return id;
      },

      // Update an existing credential
      updateCredential: async (id, data) => {
        const encryptedData = await encryptCredential(data);

        set((state) => ({
          credentials: state.credentials.map((cred) =>
            cred.id === id
              ? {
                  ...cred,
                  encryptedData,
                  updatedAt: new Date(),
                }
              : cred
          ),
        }));
      },

      // Delete a credential
      deleteCredential: (id) => {
        set((state) => ({
          credentials: state.credentials.filter((cred) => cred.id !== id),
          // Also remove any bindings that reference this credential
          agentConfigs: state.agentConfigs.map((config) => ({
            ...config,
            bindings: config.bindings.filter((b) => b.credentialId !== id),
          })),
        }));
      },

      // Get credential by ID (encrypted)
      getCredential: (id) => {
        const state = get();
        return state.credentials.find((c) => c.id === id) || null;
      },

      // Get decrypted credential data
      getDecryptedCredential: async (id) => {
        const state = get();
        const credential = state.credentials.find((c) => c.id === id);
        
        if (!credential) return null;

        try {
          const data = await decryptCredential(credential.encryptedData);
          return data as CredentialData;
        } catch (error) {
          console.error("Failed to decrypt credential:", error);
          return null;
        }
      },

      // Update last used timestamp
      updateLastUsed: (id) => {
        set((state) => ({
          credentials: state.credentials.map((cred) =>
            cred.id === id
              ? { ...cred, lastUsed: new Date() }
              : cred
          ),
        }));
      },

      // Bind a credential to a workflow node
      bindToNode: (agentId, nodeId, credentialId, integrationName) => {
        set((state) => {
          const existingConfig = state.agentConfigs.find(
            (c) => c.agentId === agentId
          );

          const newBinding: NodeCredentialBinding = {
            nodeId,
            credentialId,
            integrationName,
          };

          if (existingConfig) {
            // Update existing config
            return {
              agentConfigs: state.agentConfigs.map((config) =>
                config.agentId === agentId
                  ? {
                      ...config,
                      bindings: [
                        ...config.bindings.filter((b) => b.nodeId !== nodeId),
                        newBinding,
                      ],
                      updatedAt: new Date(),
                    }
                  : config
              ),
            };
          } else {
            // Create new config
            const newConfig: AgentCredentialConfig = {
              agentId,
              bindings: [newBinding],
              updatedAt: new Date(),
            };
            return {
              agentConfigs: [...state.agentConfigs, newConfig],
            };
          }
        });
      },

      // Unbind a credential from a node
      unbindNode: (agentId, nodeId) => {
        set((state) => ({
          agentConfigs: state.agentConfigs.map((config) =>
            config.agentId === agentId
              ? {
                  ...config,
                  bindings: config.bindings.filter((b) => b.nodeId !== nodeId),
                  updatedAt: new Date(),
                }
              : config
          ),
        }));
      },

      // Get binding for a specific node
      getNodeBinding: (agentId, nodeId) => {
        const state = get();
        const config = state.agentConfigs.find((c) => c.agentId === agentId);
        if (!config) return null;
        return config.bindings.find((b) => b.nodeId === nodeId) || null;
      },

      // Get all bindings for an agent
      getAgentBindings: (agentId) => {
        const state = get();
        const config = state.agentConfigs.find((c) => c.agentId === agentId);
        return config?.bindings || [];
      },

      // Clear all bindings for an agent
      clearAgentBindings: (agentId) => {
        set((state) => ({
          agentConfigs: state.agentConfigs.filter((c) => c.agentId !== agentId),
        }));
      },

      // Get all credentials of a specific type
      getByType: (type) => {
        const state = get();
        return state.credentials.filter((c) => c.type === type);
      },

      // Check if there's a credential for a given integration name
      hasCredentialFor: (integrationName) => {
        const state = get();
        const integrationType = normalizeIntegrationName(integrationName);
        
        if (!integrationType) {
          // Check by name match
          return state.credentials.some(
            (c) => c.name.toLowerCase() === integrationName.toLowerCase()
          );
        }

        return state.credentials.some((c) => c.type === integrationType);
      },

      // Get credential for a given integration name
      getCredentialForIntegration: (integrationName) => {
        const state = get();
        const integrationType = normalizeIntegrationName(integrationName);

        if (!integrationType) {
          return (
            state.credentials.find(
              (c) => c.name.toLowerCase() === integrationName.toLowerCase()
            ) || null
          );
        }

        return state.credentials.find((c) => c.type === integrationType) || null;
      },

      // Get masked version of API key for display
      getMaskedCredential: async (id) => {
        const state = get();
        const credential = state.credentials.find((c) => c.id === id);
        
        if (!credential) return null;

        try {
          const data = await decryptCredential(credential.encryptedData);
          const keyValue = (data as CredentialData).apiKey || 
                           (data as CredentialData).accessToken || 
                           "";
          return {
            key: "apiKey",
            masked: maskApiKey(keyValue),
          };
        } catch {
          return null;
        }
      },
    }),
    {
      name: "credential-storage",
      storage: {
        getItem: (name) => {
          if (typeof window === "undefined") return null;
          
          const str = localStorage.getItem(name);
          if (!str) return null;

          try {
            const parsed = JSON.parse(str);
            return {
              ...parsed,
              state: {
                ...parsed.state,
                credentials: (parsed.state.credentials || []).map((c: any) => ({
                  ...c,
                  createdAt: new Date(c.createdAt),
                  updatedAt: new Date(c.updatedAt),
                  lastUsed: c.lastUsed ? new Date(c.lastUsed) : undefined,
                })),
                agentConfigs: (parsed.state.agentConfigs || []).map((c: any) => ({
                  ...c,
                  updatedAt: new Date(c.updatedAt),
                })),
              },
            };
          } catch {
            return null;
          }
        },
        setItem: (name, value) => {
          if (typeof window === "undefined") return;

          const serialized = {
            ...value,
            state: {
              ...value.state,
              credentials: value.state.credentials.map((c: IntegrationCredential) => ({
                ...c,
                createdAt: c.createdAt.toISOString(),
                updatedAt: c.updatedAt.toISOString(),
                lastUsed: c.lastUsed?.toISOString(),
              })),
              agentConfigs: value.state.agentConfigs.map((c: AgentCredentialConfig) => ({
                ...c,
                updatedAt: c.updatedAt.toISOString(),
              })),
            },
          };
          localStorage.setItem(name, JSON.stringify(serialized));
        },
        removeItem: (name) => {
          if (typeof window !== "undefined") {
            localStorage.removeItem(name);
          }
        },
      },
    }
  )
);
