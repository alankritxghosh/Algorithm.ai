"use client";

import { useState, useRef } from "react";
import { useInterviewStore } from "@/lib/store/interview-store";
import { processInterviewMessage } from "@/lib/actions/interview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Paperclip, Send, Zap } from "lucide-react";
import { useMounted, generateId } from "@/lib/hooks/use-mounted";
import type { ProjectManifest } from "@/lib/types/agent-schema";

export function ChatInterface() {
  const [input, setInput] = useState("");
  const mounted = useMounted();
  const messages = useInterviewStore((state) => state.messages);
  const manifest = useInterviewStore((state) => state.manifest);
  const addMessage = useInterviewStore((state) => state.addMessage);
  const updateManifest = useInterviewStore((state) => state.updateManifest);
  const setPhase = useInterviewStore((state) => state.setPhase);
  const setManifestReady = useInterviewStore((state) => state.setManifestReady);
  const currentPhase = useInterviewStore((state) => state.currentPhase);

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

  const handleJDUpload = () => {
    // Mock JD upload - will be implemented later
    console.log("JD Upload clicked");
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

  // Don't render messages until mounted to avoid hydration mismatch
  if (!mounted) {
    return (
      <div className="h-full flex flex-col bg-zinc-950">
        <div className="flex-1 flex items-center justify-center">
          <div className="w-2 h-2 bg-zinc-400 rounded-full animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="flex-shrink-0 px-6 py-4 border-b border-zinc-800">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-100">Agent Builder</h2>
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
      <ScrollArea className="flex-1 px-6 py-4">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <p className="text-zinc-400 text-sm">
                Start by describing what you want your AI agent to do.
              </p>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <Card
                className={`max-w-[80%] px-4 py-3 ${
                  message.role === "user"
                    ? "bg-zinc-800 text-zinc-100"
                    : "bg-zinc-900 border-zinc-700 text-zinc-100 border-2"
                }`}
              >
                <p className="text-sm leading-relaxed">{message.content}</p>
              </Card>
            </div>
          ))}

          {/* Thinking indicator */}
          {currentPhase === "ANALYZING" && (
            <div className="flex justify-start">
              <Card className="bg-zinc-900 border-zinc-700 border-2 px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-zinc-400 rounded-full animate-pulse" />
                  <span className="text-sm text-zinc-400">Thinking...</span>
                </div>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t border-zinc-800 p-4 bg-zinc-950">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleJDUpload}
            className="flex-shrink-0"
          >
            <Paperclip className="h-4 w-4 text-zinc-400" />
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your agent's purpose..."
            className="flex-1 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
            disabled={currentPhase === "ANALYZING"}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || currentPhase === "ANALYZING"}
            className="flex-shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

