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
}

interface ConversationStore {
  // State
  conversations: Conversation[];
  currentConversationId: string | null;
  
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

      // Create a new conversation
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
        };

        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          currentConversationId: id,
        }));

        return id;
      },

      // Save conversation data
      saveConversation: (id, data) => {
        set((state) => {
          const existing = state.conversations.find((c) => c.id === id);
          const title = data.title || generateTitle(data.messages);

          if (existing) {
            // Update existing conversation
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
                    }
                  : c
              ),
            };
          } else {
            // Create new conversation
            const newConversation: Conversation = {
              id,
              title,
              messages: data.messages,
              manifest: data.manifest,
              phase: data.phase,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            return {
              conversations: [newConversation, ...state.conversations],
            };
          }
        });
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
            c.id === id ? { ...c, title, updatedAt: new Date() } : c
          ),
        }));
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
                }
              : c
          ),
        }));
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

