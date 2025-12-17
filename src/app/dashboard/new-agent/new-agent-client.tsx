"use client";

import { ChatInterface } from "@/components/commander/chat-interface";
import { WorkflowEditor } from "@/components/canvas/workflow-editor";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useConversationStore } from "@/lib/store/conversation-store";
import { useEffect } from "react";
import { useMounted } from "@/lib/hooks/use-mounted";
import { Loader2 } from "lucide-react";

export function NewAgentClient() {
  const mounted = useMounted();
  const conversationId = useInterviewStore((state) => state.conversationId);
  const setConversationId = useInterviewStore((state) => state.setConversationId);

  // Initialize conversation on mount
  useEffect(() => {
    if (!conversationId) {
      const { createConversation } = useConversationStore.getState();
      const newId = createConversation();
      setConversationId(newId);
    }
  }, [conversationId, setConversationId]);

  // Show loading state during hydration to prevent mismatch
  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-zinc-950">
      {/* Commander - 30% */}
      <div className="w-[30%] border-r border-white/10">
        <ChatInterface />
      </div>
      
      {/* Canvas - 70% */}
      <div className="flex-1">
        <WorkflowEditor />
      </div>
    </div>
  );
}

