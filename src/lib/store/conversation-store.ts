"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Message, ProjectManifest, InterviewState } from "@/lib/types/agent-schema";
import { emptyManifest } from "@/lib/types/agent-schema";

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  manifest: ProjectManifest;
  phase: InterviewState;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date; // Track last sync with server
  isDirty?: boolean; // Track if needs sync
}

interface ConversationStore {
  // State
  conversations: Conversation[];
  currentConversationId: string | null;
  isSyncing: boolean;
  hasFetchedFromServer: boolean;
  
  // Actions
  createConversation: () => string;
  saveConversation: (
    id: string,
    data: {
      messages: Message[];
      manifest: ProjectManifest;
      phase: InterviewState;
      title?: string;
    }
  ) => void;
  loadConversation: (id: string) => Conversation | null;
  deleteConversation: (id: string) => void;
  setCurrentConversation: (id: string | null) => void;
  getCurrentConversation: () => Conversation | null;
  updateConversationTitle: (id: string, title: string) => void;
  addMessageToConversation: (id: string, message: Omit<Message, "id" | "timestamp">) => void;
  updateConversationManifest: (id: string, manifest: ProjectManifest) => void;
  
  // Server sync actions
  fetchFromServer: () => Promise<void>;
  syncToServer: (id: string) => Promise<void>;
  createOnServer: (data?: { title?: string }) => Promise<string | null>;
  deleteOnServer: (id: string) => Promise<void>;
}

// Helper to generate conversation title from first user message
const generateTitle = (messages: Message[]): string => {
  const firstUserMessage = messages.find((m) => m.role === "user");
  if (firstUserMessage) {
    const content = firstUserMessage.content;
    return content.length > 50 ? content.substring(0, 50) + "..." : content;
  }
  return "New Conversation";
};

export const useConversationStore = create<ConversationStore>()(
  persist(
    (set, get) => ({
      // Initial state
      conversations: [],
      currentConversationId: null,
      isSyncing: false,
      hasFetchedFromServer: false,

      // Create a new conversation (local-first)
      createConversation: () => {
        const id = `conv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newConversation: Conversation = {
          id,
          title: "New Conversation",
          messages: [],
          manifest: emptyManifest,
          phase: "AWAITING_INPUT",
          createdAt: new Date(),
          updatedAt: new Date(),
          isDirty: true,
        };

        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          currentConversationId: id,
        }));

        // Try to create on server in background
        get().createOnServer({ title: "New Conversation" }).then((serverId) => {
          if (serverId) {
            // Update with server ID
            set((state) => ({
              conversations: state.conversations.map((c) =>
                c.id === id
                  ? { ...c, id: serverId, isDirty: false, syncedAt: new Date() }
                  : c
              ),
              currentConversationId: state.currentConversationId === id ? serverId : state.currentConversationId,
            }));
          }
        });

        return id;
      },

      // Save conversation data (local-first)
      saveConversation: (id, data) => {
        set((state) => {
          const existing = state.conversations.find((c) => c.id === id);
          const title = data.title || generateTitle(data.messages);

          if (existing) {
            return {
              conversations: state.conversations.map((c) =>
                c.id === id
                  ? {
                      ...c,
                      messages: data.messages,
                      manifest: data.manifest,
                      phase: data.phase,
                      title,
                      updatedAt: new Date(),
                      isDirty: true,
                    }
                  : c
              ),
            };
          } else {
            const newConversation: Conversation = {
              id,
              title,
              messages: data.messages,
              manifest: data.manifest,
              phase: data.phase,
              createdAt: new Date(),
              updatedAt: new Date(),
              isDirty: true,
            };
            return {
              conversations: [newConversation, ...state.conversations],
            };
          }
        });

        // Debounced sync to server
        setTimeout(() => {
          get().syncToServer(id);
        }, 1000);
      },

      // Load a conversation by ID
      loadConversation: (id) => {
        const state = get();
        return state.conversations.find((c) => c.id === id) || null;
      },

      // Delete a conversation
      deleteConversation: (id) => {
        set((state) => ({
          conversations: state.conversations.filter((c) => c.id !== id),
          currentConversationId:
            state.currentConversationId === id ? null : state.currentConversationId,
        }));

        // Delete on server
        get().deleteOnServer(id);
      },

      // Set current conversation
      setCurrentConversation: (id) => {
        set({ currentConversationId: id });
      },

      // Get current conversation
      getCurrentConversation: () => {
        const state = get();
        if (!state.currentConversationId) return null;
        return state.conversations.find((c) => c.id === state.currentConversationId) || null;
      },

      // Update conversation title
      updateConversationTitle: (id, title) => {
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, title, updatedAt: new Date(), isDirty: true } : c
          ),
        }));
        get().syncToServer(id);
      },

      // Add a message to an existing conversation
      addMessageToConversation: (id, message) => {
        const newMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date(),
          ...message,
        };

        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  messages: [...c.messages, newMessage],
                  updatedAt: new Date(),
                  isDirty: true,
                }
              : c
          ),
        }));
      },

      // Update the manifest stored in a conversation
      updateConversationManifest: (id, manifest) => {
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  manifest: {
                    ...c.manifest,
                    ...manifest,
                    integrations: manifest.integrations || c.manifest.integrations,
                    triggers: manifest.triggers || c.manifest.triggers,
                    required_capabilities: manifest.required_capabilities || c.manifest.required_capabilities,
                    inputs: manifest.inputs || c.manifest.inputs,
                  },
                  updatedAt: new Date(),
                  isDirty: true,
                }
              : c
          ),
        }));
      },

      // === SERVER SYNC METHODS ===

      // Fetch conversations from server
      fetchFromServer: async () => {
        if (get().isSyncing) return;
        
        set({ isSyncing: true });
        
        try {
          const response = await fetch("/api/conversations");
          if (response.ok) {
            const data = await response.json();
            if (data.success && data.conversations) {
              const serverConversations: Conversation[] = data.conversations.map((c: any) => ({
                id: c.id,
                title: c.title || "New Conversation",
                messages: [], // Messages are fetched separately
                manifest: c.manifest || emptyManifest,
                phase: c.state || "AWAITING_INPUT",
                createdAt: new Date(c.created_at),
                updatedAt: new Date(c.updated_at),
                syncedAt: new Date(),
                isDirty: false,
              }));

              // Merge with local conversations (local-first)
              set((state) => {
                const localOnlyConvs = state.conversations.filter(
                  (local) => !serverConversations.some((server) => server.id === local.id)
                );
                
                // Merge: server convs take precedence unless local is dirty
                const merged = serverConversations.map((server) => {
                  const local = state.conversations.find((l) => l.id === server.id);
                  if (local?.isDirty) {
                    return local; // Keep local changes
                  }
                  return { ...server, messages: local?.messages || [] };
                });

                return {
                  conversations: [...merged, ...localOnlyConvs.filter((c) => c.isDirty)],
                  hasFetchedFromServer: true,
                };
              });
            }
          }
        } catch (error) {
          console.error("Failed to fetch conversations from server:", error);
        } finally {
          set({ isSyncing: false });
        }
      },

      // Sync a conversation to server
      syncToServer: async (id) => {
        const conversation = get().conversations.find((c) => c.id === id);
        if (!conversation || !conversation.isDirty) return;

        try {
          // Update conversation
          const convResponse = await fetch(`/api/conversations/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: conversation.title,
              state: conversation.phase,
              manifest: conversation.manifest,
            }),
          });

          if (convResponse.ok) {
            // Sync messages
            const msgResponse = await fetch(`/api/conversations/${id}/messages`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                messages: conversation.messages.map((m) => ({
                  role: m.role,
                  content: m.content,
                })),
              }),
            });

            if (msgResponse.ok) {
              set((state) => ({
                conversations: state.conversations.map((c) =>
                  c.id === id
                    ? { ...c, isDirty: false, syncedAt: new Date() }
                    : c
                ),
              }));
            }
          }
        } catch (error) {
          console.error("Failed to sync conversation to server:", error);
        }
      },

      // Create conversation on server
      createOnServer: async (data = {}) => {
        try {
          const response = await fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });

          if (response.ok) {
            const result = await response.json();
            if (result.success && result.conversation) {
              return result.conversation.id;
            }
          }
        } catch (error) {
          console.error("Failed to create conversation on server:", error);
        }
        return null;
      },

      // Delete conversation on server
      deleteOnServer: async (id) => {
        try {
          await fetch(`/api/conversations/${id}`, {
            method: "DELETE",
          });
        } catch (error) {
          console.error("Failed to delete conversation on server:", error);
        }
      },
    }),
    {
      name: "conversation-storage",
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          const parsed = JSON.parse(str);
          return {
            ...parsed,
            state: {
              ...parsed.state,
              conversations: (parsed.state.conversations || []).map((c: any) => ({
                ...c,
                createdAt: new Date(c.createdAt),
                updatedAt: new Date(c.updatedAt),
                syncedAt: c.syncedAt ? new Date(c.syncedAt) : undefined,
                messages: (c.messages || []).map((m: any) => ({
                  ...m,
                  timestamp: new Date(m.timestamp),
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
              conversations: value.state.conversations.map((c: Conversation) => ({
                ...c,
                createdAt: c.createdAt.toISOString(),
                updatedAt: c.updatedAt.toISOString(),
                syncedAt: c.syncedAt?.toISOString(),
                messages: c.messages.map((m) => ({
                  ...m,
                  timestamp: m.timestamp.toISOString(),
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
