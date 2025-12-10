"use client";

import { create } from "zustand";
import type {
  InterviewState,
  ProjectManifest,
  PartialManifest,
  Message,
} from "@/lib/types/agent-schema";
import { emptyManifest } from "@/lib/types/agent-schema";
import { useConversationStore } from "./conversation-store";

interface InterviewStore {
  // State
  messages: Message[];
  manifest: ProjectManifest;
  currentPhase: InterviewState;
  conversationId: string | null;

  // Actions
  addMessage: (message: Omit<Message, "timestamp">) => void;
  updateManifest: (partial: PartialManifest) => void;
  setPhase: (phase: InterviewState) => void;
  setConversationId: (id: string | null) => void;
  saveToHistory: () => void;
  loadFromHistory: (id: string) => void;
  reset: () => void;
}

// Auto-save helper
const autoSave = (state: {
  conversationId: string | null;
  messages: Message[];
  manifest: ProjectManifest;
  currentPhase: InterviewState;
}) => {
  if (state.conversationId) {
    const { saveConversation } = useConversationStore.getState();
    saveConversation(state.conversationId, {
      messages: state.messages,
      manifest: state.manifest,
      phase: state.currentPhase,
    });
  }
};

export const useInterviewStore = create<InterviewStore>((set, get) => ({
  // Initial state
  messages: [],
  manifest: emptyManifest,
  currentPhase: "AWAITING_INPUT",
  conversationId: null,

  // Add a message to the chat history
  addMessage: (message) => {
    set((state) => {
      const newState = {
        messages: [
          ...state.messages,
          {
            ...message,
            timestamp: typeof window !== "undefined" ? new Date() : new Date(0),
          },
        ],
      };
      // Auto-save after state update
      setTimeout(() => {
        const currentState = get();
        autoSave(currentState);
      }, 0);
      return newState;
    });
  },

  // Merge partial manifest updates into the existing manifest
  updateManifest: (partial) => {
    set((state) => {
      const newState = {
        manifest: {
          ...state.manifest,
          ...partial,
          // Ensure arrays are properly merged
          integrations: partial.integrations
            ? [...state.manifest.integrations, ...partial.integrations].filter(
                (v, i, a) => a.indexOf(v) === i
              ) // Remove duplicates
            : state.manifest.integrations,
          triggers: partial.triggers
            ? [...state.manifest.triggers, ...partial.triggers].filter(
                (v, i, a) => a.indexOf(v) === i
              )
            : state.manifest.triggers,
          required_capabilities: partial.required_capabilities
            ? [
                ...state.manifest.required_capabilities,
                ...partial.required_capabilities,
              ].filter((v, i, a) => a.indexOf(v) === i)
            : state.manifest.required_capabilities,
        },
      };
      // Auto-save
      setTimeout(() => {
        const currentState = get();
        autoSave(currentState);
      }, 0);
      return newState;
    });
  },

  // Set the current interview phase
  setPhase: (phase) => {
    set({ currentPhase: phase });
    // Auto-save
    setTimeout(() => {
      const currentState = get();
      autoSave(currentState);
    }, 0);
  },

  // Set conversation ID
  setConversationId: (id) => set({ conversationId: id }),

  // Manual save
  saveToHistory: () => {
    const state = get();
    autoSave(state);
  },

  // Load from history
  loadFromHistory: (id) => {
    const { loadConversation } = useConversationStore.getState();
    const conversation = loadConversation(id);
    if (conversation) {
      set({
        messages: conversation.messages,
        manifest: conversation.manifest,
        currentPhase: conversation.phase,
        conversationId: id,
      });
    }
  },

  // Reset the store to initial state
  reset: () =>
    set({
      messages: [],
      manifest: emptyManifest,
      currentPhase: "AWAITING_INPUT",
      conversationId: null,
    }),
}));

