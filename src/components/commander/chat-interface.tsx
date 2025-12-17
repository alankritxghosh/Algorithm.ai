"use client";

import { useState, useRef, useEffect } from "react";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useFlowStore } from "@/lib/store/flow-store";
import { processInterviewMessage } from "@/lib/actions/interview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Loader2 } from "lucide-react";
import { useMounted, generateId } from "@/lib/hooks/use-mounted";
import { cn } from "@/lib/utils";

interface MessageWithMetadata {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  nodeId?: string; // For highlighting nodes
}

export function ChatInterface() {
  const [input, setInput] = useState("");
  const mounted = useMounted();
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const messages = useInterviewStore((state) => state.messages);
  const manifest = useInterviewStore((state) => state.manifest);
  const addMessage = useInterviewStore((state) => state.addMessage);
  const updateManifest = useInterviewStore((state) => state.updateManifest);
  const setPhase = useInterviewStore((state) => state.setPhase);
  const currentPhase = useInterviewStore((state) => state.currentPhase);
  
  const highlightNode = useFlowStore((state) => state.highlightNode);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input;
    
    // Count current assistant messages (questions asked so far)
    const questionCount = messages.filter(m => m.role === "assistant").length;
    
    // Add user message
    addMessage({
      id: generateId("user"),
      role: "user",
      content: userMessage,
    });

    setInput("");
    setPhase("ANALYZING");

    try {
      // Call server action with question count
      const result = await processInterviewMessage(userMessage, manifest, questionCount);

      // Update manifest with extracted data
      if (result.manifestUpdate && Object.keys(result.manifestUpdate).length > 0) {
        updateManifest(result.manifestUpdate);
      }

      // Add assistant response
      addMessage({
        id: generateId("assistant"),
        role: "assistant",
        content: result.response,
      });

      // Update phase
      setPhase(result.nextPhase);
    } catch (error) {
      console.error("Error processing message:", error);
      addMessage({
        id: generateId("assistant"),
        role: "assistant",
        content: "I encountered an issue. Could you try rephrasing that?",
      });
      setPhase("PROBING");
    }
  };

  const handleMessageHover = (nodeId?: string) => {
    if (nodeId) {
      highlightNode(nodeId);
    }
  };

  const handleMessageLeave = () => {
    highlightNode(null);
  };

  // Don't render messages until mounted to avoid hydration mismatch
  if (!mounted) {
    return (
      <div className="h-full flex flex-col bg-zinc-950">
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-6 w-6 text-zinc-400 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="border-b border-white/10 px-6 py-4 bg-zinc-950">
        <h2 className="text-lg font-semibold text-zinc-100 uppercase tracking-wide">
          Commander
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Describe your agent's workflow
        </p>
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 px-6 py-4" ref={scrollRef}>
        <div className="space-y-6">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <p className="text-zinc-500 text-sm">
                Start by describing what you want your AI agent to do.
              </p>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex flex-col gap-2",
                message.role === "user" ? "items-end" : "items-start"
              )}
              onMouseEnter={() => handleMessageHover((message as MessageWithMetadata).nodeId)}
              onMouseLeave={handleMessageLeave}
            >
              {/* Role Label */}
              <span className="text-[10px] uppercase tracking-wider text-zinc-600 font-medium">
                {message.role === "user" ? "You" : "AI"}
              </span>
              
              {/* Message Content */}
              <div
                className={cn(
                  "max-w-[85%] px-4 py-3 rounded-lg",
                  message.role === "user"
                    ? "bg-indigo-500/10 border border-indigo-500/20 text-zinc-100"
                    : "bg-zinc-900/50 border border-white/10 text-zinc-300"
                )}
              >
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              </div>
              
              {/* Timestamp */}
              <span className="text-[10px] text-zinc-600 font-mono">
                {new Date(message.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ))}

          {/* Thinking indicator */}
          {currentPhase === "ANALYZING" && (
            <div className="flex flex-col gap-2 items-start">
              <span className="text-[10px] uppercase tracking-wider text-zinc-600 font-medium">
                AI
              </span>
              <div className="bg-zinc-900/50 border border-white/10 px-4 py-3 rounded-lg">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-3 w-3 text-zinc-400 animate-spin" />
                  <span className="text-sm text-zinc-400">Processing...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t border-white/10 p-4 bg-zinc-950">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your agent's workflow..."
            className="flex-1 bg-zinc-900 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-indigo-500/50"
            disabled={currentPhase === "ANALYZING"}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || currentPhase === "ANALYZING"}
            className="flex-shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {currentPhase === "ANALYZING" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
