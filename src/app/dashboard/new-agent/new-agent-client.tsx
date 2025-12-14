"use client";

import { ChatInterface } from "@/components/interview/chat-interface";
import { LiveManifest } from "@/components/interview/live-manifest";
import { SignOffCard } from "@/components/interview/sign-off-card";
import { ConversationSidebar } from "@/components/conversation/conversation-sidebar";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useConversationStore } from "@/lib/store/conversation-store";
import { useState, useEffect } from "react";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useRouter } from "next/navigation";
import { Loader2, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NewAgentClient() {
  const mounted = useMounted();
  const router = useRouter();
  const currentPhase = useInterviewStore((state) => state.currentPhase);
  const conversationId = useInterviewStore((state) => state.conversationId);
  const setConversationId = useInterviewStore((state) => state.setConversationId);
  const loadFromHistory = useInterviewStore((state) => state.loadFromHistory);
  const reset = useInterviewStore((state) => state.reset);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Initialize conversation on mount
  useEffect(() => {
    if (!conversationId) {
      const { createConversation } = useConversationStore.getState();
      const newId = createConversation();
      setConversationId(newId);
    }
  }, [conversationId, setConversationId]);

  const handleCreateNew = () => {
    reset();
    const { createConversation } = useConversationStore.getState();
    const newId = createConversation();
    setConversationId(newId);
  };

  const handleSelectConversation = (id: string) => {
    loadFromHistory(id);
    setConversationId(id);
  };

  // Show loading state during hydration to prevent mismatch
  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">
              Build Your AI Agent
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Describe your agent through a natural conversation
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/agents")}
            className="border-zinc-700"
          >
            <Bot className="h-4 w-4 mr-2" />
            View All Agents
          </Button>
        </div>
      </div>

      {/* Main Content - With Sidebar */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Conversation Sidebar */}
        <ConversationSidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          onSelectConversation={handleSelectConversation}
          onCreateNew={handleCreateNew}
        />

        {/* Main Content - Split Layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[60%_40%] overflow-hidden">
          {/* Left Panel - Chat Interface */}
          <div className="border-r border-zinc-800 overflow-hidden">
            <ChatInterface />
          </div>

          {/* Right Panel - Live Manifest */}
          <div className="overflow-hidden bg-zinc-950">
            {currentPhase === "READY_FOR_SIGNOFF" ? (
              <SignOffCard />
            ) : (
              <LiveManifest />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

