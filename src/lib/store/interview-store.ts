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
  manifestReady: boolean;

  // Actions
  addMessage: (message: Omit<Message, "timestamp">) => void;
  updateManifest: (partial: PartialManifest) => void;
  setPhase: (phase: InterviewState) => void;
  setConversationId: (id: string | null) => void;
  setManifestReady: (ready: boolean) => void;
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
  manifestReady: boolean;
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
  manifestReady: false,

  // Add a message to the chat history
  addMessage: (message) => {
    set((state) => {
      const newState = {
        messages: [
          ...state.messages,
          {
            ...message,
            timestamp: new Date(),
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
          // Ensure arrays are properly handled:
          // - If property is explicitly provided (even if empty array), use it
          // - If property is undefined, keep existing value
          // - If property has values, merge with existing (removing duplicates)
          integrations:
            partial.integrations !== undefined
              ? partial.integrations.length > 0
                ? [...state.manifest.integrations, ...partial.integrations].filter(
                    (v, i, a) => a.indexOf(v) === i
                  ) // Merge and remove duplicates
                : [] // Explicitly clear if empty array provided
              : state.manifest.integrations,
          triggers:
            partial.triggers !== undefined
              ? partial.triggers.length > 0
                ? [...state.manifest.triggers, ...partial.triggers].filter(
                    (v, i, a) => a.indexOf(v) === i
                  )
                : [] // Explicitly clear if empty array provided
              : state.manifest.triggers,
          required_capabilities:
            partial.required_capabilities !== undefined
              ? partial.required_capabilities.length > 0
                ? [
                    ...state.manifest.required_capabilities,
                    ...partial.required_capabilities,
                  ].filter((v, i, a) => a.indexOf(v) === i)
                : [] // Explicitly clear if empty array provided
              : state.manifest.required_capabilities,
        },
        // Auto-set manifestReady if we have a valid goal
        manifestReady: !!(partial.goal || state.manifest.goal),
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

  // Set manifest ready state
  setManifestReady: (ready) => {
    set({ manifestReady: ready });
    // Auto-save
    setTimeout(() => {
      const currentState = get();
      autoSave(currentState);
    }, 0);
  },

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
        manifestReady: !!conversation.manifest.goal,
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
      manifestReady: false,
    }),
}));

