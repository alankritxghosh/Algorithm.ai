"use client";

import { useState } from "react";
import { useInterviewStore } from "@/lib/store/interview-store";
import { processInterviewMessage } from "@/lib/actions/interview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Paperclip, Send } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function ChatInterface() {
  const [input, setInput] = useState("");
  const messages = useInterviewStore((state) => state.messages);
  const manifest = useInterviewStore((state) => state.manifest);
  const addMessage = useInterviewStore((state) => state.addMessage);
  const updateManifest = useInterviewStore((state) => state.updateManifest);
  const setPhase = useInterviewStore((state) => state.setPhase);
  const currentPhase = useInterviewStore((state) => state.currentPhase);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input;
    
    // Add user message
    addMessage({
      id: `user-${Date.now()}`,
      role: "user",
      content: userMessage,
    });

    setInput("");
    setPhase("ANALYZING");

    try {
      // Call server action
      const result = await processInterviewMessage(userMessage, manifest);

      // Update manifest with extracted data
      if (result.manifestUpdate && Object.keys(result.manifestUpdate).length > 0) {
        updateManifest(result.manifestUpdate);
      }

      // Add assistant response
      addMessage({
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: result.response,
      });

      // Update phase
      setPhase(result.nextPhase);
    } catch (error) {
      console.error("Error processing message:", error);
      addMessage({
        id: `assistant-${Date.now()}`,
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

  return (
    <div className="h-full flex flex-col bg-zinc-950">
      {/* Messages Area */}
      <ScrollArea className="flex-1 px-6 py-4">
        <div className="space-y-4">
          <AnimatePresence>
            {messages.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <p className="text-zinc-400 text-sm">
                  Start by describing what you want your AI agent to do.
                </p>
              </motion.div>
            )}
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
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
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Thinking indicator */}
          {currentPhase === "ANALYZING" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <Card className="bg-zinc-900 border-zinc-700 border-2 px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-zinc-400 rounded-full animate-pulse" />
                  <span className="text-sm text-zinc-400">Thinking...</span>
                </div>
              </Card>
            </motion.div>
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

