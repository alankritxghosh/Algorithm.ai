"use client";

import { useState, useRef, useEffect } from "react";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useFlowStore } from "@/lib/store/flow-store";
import { processInterviewMessage } from "@/lib/actions/interview";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Send, 
  Loader2, 
  Sparkles, 
  Bot, 
  User,
  Paperclip,
  Mic,
  ChevronDown,
  Zap,
} from "lucide-react";
import { useMounted, generateId } from "@/lib/hooks/use-mounted";
import { cn } from "@/lib/utils";
import type { ProjectManifest } from "@/lib/types/agent-schema";

interface MessageWithMetadata {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  nodeId?: string;
}

export function EnhancedChatInterface() {
  const [input, setInput] = useState("");
  const [isAtBottom, setIsAtBottom] = useState(true);
  const mounted = useMounted();
  const viewportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  
  const messages = useInterviewStore((state) => state.messages);
  const manifest = useInterviewStore((state) => state.manifest);
  const addMessage = useInterviewStore((state) => state.addMessage);
  const updateManifest = useInterviewStore((state) => state.updateManifest);
  const setPhase = useInterviewStore((state) => state.setPhase);
  const setManifestReady = useInterviewStore((state) => state.setManifestReady);
  const currentPhase = useInterviewStore((state) => state.currentPhase);
  
  const highlightNode = useFlowStore((state) => state.highlightNode);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (viewportRef.current && isAtBottom) {
      viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
    }
  }, [messages, isAtBottom]);

  // Handle scroll position
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isNearBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 100;
    setIsAtBottom(isNearBottom);
  };

  const scrollToBottom = () => {
    if (viewportRef.current) {
      viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
      setIsAtBottom(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input;
    const questionCount = messages.filter(m => m.role === "assistant").length;
    
    addMessage({
      id: generateId("user"),
      role: "user",
      content: userMessage,
    });

    setInput("");
    setPhase("ANALYZING");

    try {
      const result = await processInterviewMessage(userMessage, manifest, questionCount);

      if (result.manifestUpdate && Object.keys(result.manifestUpdate).length > 0) {
        updateManifest(result.manifestUpdate);
      }

      addMessage({
        id: generateId("assistant"),
        role: "assistant",
        content: result.response,
      });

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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleMessageHover = (nodeId?: string) => {
    if (nodeId) highlightNode(nodeId);
  };

  const handleMessageLeave = () => {
    highlightNode(null);
  };

  const handleForceBuild = () => {
    // Stop any ongoing AI generation (if using streaming, this would stop it)
    // For now, we just set the phase to stop processing
    
    // Create default manual manifest
    const MANUAL_MANIFEST: Partial<ProjectManifest> = {
      goal: "Manual Execution",
      target_audience: "General users",
      integrations: [],
      triggers: ["manual"],
      required_capabilities: [],
      type: "automation",
    };

    // Update manifest
    updateManifest(MANUAL_MANIFEST);
    
    // Set manifest ready
    setManifestReady(true);
    
    // Set phase to ready for sign-off
    setPhase("READY_FOR_SIGNOFF");

    // Add a system message to indicate manual build
    addMessage({
      id: generateId("system"),
      role: "assistant",
      content: "⚡ Manual build triggered. Manifest is ready for sign-off.",
    });
  };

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
      <div className="flex-shrink-0 px-6 py-5 border-b border-zinc-800/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Build Your Agent</h2>
              <p className="text-xs text-zinc-500">Describe what you want to automate</p>
            </div>
          </div>
          <Button
            onClick={handleForceBuild}
            variant="ghost"
            size="sm"
            className="flex items-center gap-2 text-violet-400 hover:text-violet-300 hover:bg-violet-500/10"
          >
            <Zap className="h-4 w-4" />
            <span>Force Build</span>
          </Button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 relative overflow-hidden">
        <ScrollArea 
          className="h-full px-4 py-4" 
          viewportRef={viewportRef}
          onScrollCapture={handleScroll}
        >
          <div className="space-y-4 pb-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <div className="relative mb-6">
                  <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center border border-violet-500/20">
                    <Bot className="h-10 w-10 text-violet-400" />
                  </div>
                  <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-green-500 border-2 border-zinc-950 flex items-center justify-center">
                    <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-zinc-100 mb-2">Welcome!</h3>
                <p className="text-sm text-zinc-400 text-center max-w-xs leading-relaxed">
                  Tell me what you'd like your AI agent to do. I'll help you design the perfect workflow.
                </p>
                
                {/* Quick suggestions */}
                <div className="mt-6 space-y-2 w-full max-w-xs">
                  <p className="text-xs text-zinc-500 text-center mb-3">Try something like:</p>
                  {[
                    "Send me daily weather updates",
                    "Monitor my inbox and summarize emails",
                    "Auto-post to Slack when deploys finish",
                  ].map((suggestion, i) => (
                    <button
                      key={i}
                      onClick={() => setInput(suggestion)}
                      className="w-full text-left text-sm px-4 py-3 rounded-xl bg-zinc-900/50 border border-zinc-800/50 text-zinc-300 hover:bg-zinc-800/50 hover:border-zinc-700/50 hover:text-zinc-100 transition-all"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3 animate-fade-in",
                  message.role === "user" ? "flex-row-reverse" : ""
                )}
                style={{ animationDelay: `${index * 50}ms` }}
                onMouseEnter={() => handleMessageHover((message as MessageWithMetadata).nodeId)}
                onMouseLeave={handleMessageLeave}
              >
                {/* Avatar */}
                <div className={cn(
                  "flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center",
                  message.role === "user" 
                    ? "bg-violet-500/20 text-violet-400" 
                    : "bg-zinc-800 text-zinc-400"
                )}>
                  {message.role === "user" ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                
                {/* Message Content */}
                <div className={cn(
                  "flex-1 max-w-[85%]",
                  message.role === "user" ? "flex justify-end" : ""
                )}>
                  <div
                    className={cn(
                      "px-4 py-3 rounded-2xl",
                      message.role === "user"
                        ? "bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-tr-md"
                        : "bg-zinc-900/80 border border-zinc-800/80 text-zinc-200 rounded-tl-md"
                    )}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                  </div>
                  <span className={cn(
                    "text-[10px] text-zinc-600 mt-1 block",
                    message.role === "user" ? "text-right" : ""
                  )}>
                    {new Date(message.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            ))}

            {/* Thinking indicator */}
            {currentPhase === "ANALYZING" && (
              <div className="flex gap-3 animate-fade-in">
                <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-400">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="bg-zinc-900/80 border border-zinc-800/80 px-4 py-3 rounded-2xl rounded-tl-md">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="h-2 w-2 rounded-full bg-violet-400 typing-dot" />
                      <span className="h-2 w-2 rounded-full bg-violet-400 typing-dot" />
                      <span className="h-2 w-2 rounded-full bg-violet-400 typing-dot" />
                    </div>
                    <span className="text-sm text-zinc-400 ml-1">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Scroll to bottom button */}
        {!isAtBottom && messages.length > 3 && (
          <button
            onClick={scrollToBottom}
            className="absolute bottom-4 right-4 h-8 w-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-700 transition-all shadow-lg"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 p-4 border-t border-zinc-800/60 bg-zinc-950">
        <form onSubmit={handleSubmit} className="relative">
          <div className="flex items-end gap-2 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-2 focus-within:border-violet-500/50 focus-within:ring-2 focus-within:ring-violet-500/20 transition-all">
            {/* Attachment button */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="flex-shrink-0 h-9 w-9 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-xl"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            
            {/* Input */}
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe your automation..."
              rows={1}
              className="flex-1 bg-transparent border-none text-zinc-100 placeholder:text-zinc-500 text-sm resize-none focus:outline-none min-h-[36px] max-h-[120px] py-2"
              disabled={currentPhase === "ANALYZING"}
              style={{
                height: 'auto',
                minHeight: '36px',
              }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 120) + 'px';
              }}
            />
            
            {/* Voice button */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="flex-shrink-0 h-9 w-9 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-xl"
            >
              <Mic className="h-4 w-4" />
            </Button>
            
            {/* Send button */}
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || currentPhase === "ANALYZING"}
              className="flex-shrink-0 h-9 w-9 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white rounded-xl shadow-lg shadow-violet-500/25 disabled:opacity-50 disabled:shadow-none transition-all"
            >
              {currentPhase === "ANALYZING" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          
          <p className="text-[10px] text-zinc-600 text-center mt-2">
            Press Enter to send, Shift+Enter for new line
          </p>
        </form>
      </div>
    </div>
  );
}

