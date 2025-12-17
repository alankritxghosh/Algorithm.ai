"use client";

import { create } from "zustand";
import type {
  IntegrationCredential,
  IntegrationType,
  CredentialData,
  NodeCredentialBinding,
  AgentCredentialConfig,
} from "@/lib/types/agent-schema";
import { maskApiKey } from "@/lib/utils/crypto";

/**
 * API response types
 */
interface CredentialApiResponse {
  id: string;
  integrationType: string;
  name: string;
  maskedKey?: string;
  lastUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CredentialStore {
  // State
  credentials: IntegrationCredential[];
  agentConfigs: AgentCredentialConfig[];
  isLoading: boolean;
  error: string | null;
  hasFetched: boolean;

  // Data Fetching
  fetchCredentials: () => Promise<void>;
  clearError: () => void;

  // CRUD Operations (now via API)
  addCredential: (
    type: IntegrationType,
    name: string,
    data: CredentialData
  ) => Promise<string>;
  updateCredential: (id: string, data: CredentialData) => Promise<void>;
  deleteCredential: (id: string) => Promise<void>;
  getCredential: (id: string) => IntegrationCredential | null;
  testCredential: (id: string) => Promise<{ success: boolean; message: string }>;

  // Binding Operations (local state for UI)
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

/**
 * Convert API response to IntegrationCredential
 */
function apiResponseToCredential(response: CredentialApiResponse): IntegrationCredential {
  return {
    id: response.id,
    type: response.integrationType as IntegrationType,
    name: response.name,
    encryptedData: response.maskedKey || "••••••••",
    lastUsed: response.lastUsed ? new Date(response.lastUsed) : undefined,
    createdAt: new Date(response.createdAt),
    updatedAt: new Date(response.updatedAt),
  };
}

export const useCredentialStore = create<CredentialStore>()((set, get) => ({
  // Initial state
  credentials: [],
  agentConfigs: [],
  isLoading: false,
  error: null,
  hasFetched: false,

  // Clear error state
  clearError: () => {
    set({ error: null });
  },

  // Fetch credentials from server
  fetchCredentials: async () => {
    set({ isLoading: true, error: null });

    try {
      const response = await fetch("/api/credentials", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to fetch credentials: ${response.status}`);
      }

      const data = await response.json();

      if (data.success && data.credentials) {
        const credentials = data.credentials.map(apiResponseToCredential);
        set({ 
          credentials, 
          isLoading: false, 
          hasFetched: true,
          error: null,
        });
      } else {
        set({ 
          credentials: [], 
          isLoading: false, 
          hasFetched: true,
          error: null,
        });
      }
    } catch (error) {
      console.error("Failed to fetch credentials:", error);
      set({ 
        isLoading: false, 
        hasFetched: true,
        error: error instanceof Error ? error.message : "Failed to fetch credentials",
      });
    }
  },

  // Add a new credential via API
  addCredential: async (type, name, data) => {
    set({ isLoading: true, error: null });

    try {
      const response = await fetch("/api/credentials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          integrationType: type,
          name,
          data,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to create credential: ${response.status}`);
      }

      const result = await response.json();

      if (result.success && result.credential) {
        const newCredential: IntegrationCredential = {
          id: result.credential.id,
          type,
          name,
          encryptedData: "••••••••",
          createdAt: new Date(result.credential.createdAt),
          updatedAt: new Date(result.credential.updatedAt),
        };

        set((state) => ({
          credentials: [...state.credentials, newCredential],
          isLoading: false,
        }));

        return result.credential.id;
      }

      throw new Error("Invalid response from server");
    } catch (error) {
      console.error("Failed to add credential:", error);
      set({ 
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to create credential",
      });
      throw error;
    }
  },

  // Update an existing credential via API
  updateCredential: async (id, data) => {
    set({ isLoading: true, error: null });

    try {
      const response = await fetch(`/api/credentials/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ data }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to update credential: ${response.status}`);
      }

      const result = await response.json();

      if (result.success && result.credential) {
        set((state) => ({
          credentials: state.credentials.map((cred) =>
            cred.id === id
              ? {
                  ...cred,
                  updatedAt: new Date(result.credential.updatedAt),
                }
              : cred
          ),
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error("Failed to update credential:", error);
      set({ 
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to update credential",
      });
      throw error;
    }
  },

  // Delete a credential via API
  deleteCredential: async (id) => {
    set({ isLoading: true, error: null });

    try {
      const response = await fetch(`/api/credentials/${id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to delete credential: ${response.status}`);
      }

      set((state) => ({
        credentials: state.credentials.filter((cred) => cred.id !== id),
        // Also remove any bindings that reference this credential
        agentConfigs: state.agentConfigs.map((config) => ({
          ...config,
          bindings: config.bindings.filter((b) => b.credentialId !== id),
        })),
        isLoading: false,
      }));
    } catch (error) {
      console.error("Failed to delete credential:", error);
      set({ 
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to delete credential",
      });
      throw error;
    }
  },

  // Get credential by ID (from local state)
  getCredential: (id) => {
    const state = get();
    return state.credentials.find((c) => c.id === id) || null;
  },

  // Test a credential connection via API
  testCredential: async (id) => {
    try {
      const response = await fetch(`/api/credentials/${id}/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (result.success) {
        // Update last used timestamp locally
        set((state) => ({
          credentials: state.credentials.map((cred) =>
            cred.id === id
              ? { ...cred, lastUsed: new Date() }
              : cred
          ),
        }));
      }

      return {
        success: result.success,
        message: result.success 
          ? result.message || "Connection successful" 
          : result.error || "Connection failed",
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Test failed",
      };
    }
  },

  // Bind a credential to a workflow node (local state for UI)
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
}));
