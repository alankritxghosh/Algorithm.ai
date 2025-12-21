"use client";

import { WorkflowEditor } from "@/components/canvas/workflow-editor";
import { EnhancedChatInterface } from "@/components/commander/enhanced-chat";
import { SignOffCard } from "@/components/interview/sign-off-card";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useConversationStore } from "@/lib/store/conversation-store";
import { useEffect } from "react";
import { useMounted } from "@/lib/hooks/use-mounted";
import { Loader2, Sparkles, Zap } from "lucide-react";

export function NewAgentClient() {
  const mounted = useMounted();
  const interviewConversationId = useInterviewStore((state) => state.conversationId);
  const setConversationId = useInterviewStore((state) => state.setConversationId);
  const loadFromHistory = useInterviewStore((state) => state.loadFromHistory);
  const manifestReady = useInterviewStore((state) => state.manifestReady);
  
  const currentConversationId = useConversationStore((state) => state.currentConversationId);
  const createConversation = useConversationStore((state) => state.createConversation);
  const setCurrentConversation = useConversationStore((state) => state.setCurrentConversation);

  // Sync interview store with conversation store on mount
  useEffect(() => {
    // If conversation store has a current conversation but interview store doesn't match
    if (currentConversationId && currentConversationId !== interviewConversationId) {
      loadFromHistory(currentConversationId);
    } 
    // If no conversation exists at all, create one
    else if (!interviewConversationId && !currentConversationId) {
      const newId = createConversation();
      setCurrentConversation(newId);
      setConversationId(newId);
    }
  }, [currentConversationId, interviewConversationId, loadFromHistory, createConversation, setCurrentConversation, setConversationId]);

  // Show loading state during hydration to prevent mismatch
  if (!mounted) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-950 bg-grid">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-2xl shadow-violet-500/30 animate-pulse-glow">
              <Zap className="h-8 w-8 text-white" />
            </div>
            <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 blur-xl -z-10" />
          </div>
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 text-zinc-400 animate-spin" />
            <span className="text-zinc-400">Initializing workspace...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-zinc-950">
      {/* Commander Chat - Enhanced */}
      <div className="w-[400px] border-r border-zinc-800/60 flex flex-col relative">
        {/* Subtle gradient accent */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
        <EnhancedChatInterface />
      </div>
      
      {/* Canvas - Workflow Visualizer */}
      <div className="flex-1 relative flex flex-col">
        {/* Grid background */}
        <div className="absolute inset-0 bg-grid opacity-50" />
        
        {/* Top: WorkflowEditor */}
        <div className="flex-1 relative z-10">
          <WorkflowEditor />
        </div>
        
        {/* Bottom: SignOffCard (when ready) */}
        {manifestReady && (
          <div className="h-[500px] border-t border-zinc-800 relative z-10 bg-zinc-950">
            <SignOffCard />
          </div>
        )}
      </div>
    </div>
  );
}
