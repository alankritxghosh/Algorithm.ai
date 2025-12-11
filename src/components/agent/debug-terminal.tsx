"use client";

import { useState, useRef, useEffect } from "react";
import type { AgentBuild } from "@/lib/types/agent-schema";
import { useBuildStore } from "@/lib/store/build-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  Bug, 
  Send, 
  Loader2, 
  AlertCircle, 
  CheckCircle2,
  Wrench,
  RefreshCw,
  Terminal,
  XCircle,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface DebugTerminalProps {
  agent: AgentBuild;
}

interface DebugMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  type?: "error" | "fix" | "info";
}

export function DebugTerminal({ agent }: DebugTerminalProps) {
  const [messages, setMessages] = useState<DebugMessage[]>([]);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isApplyingFix, setIsApplyingFix] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const updateBuildCode = useBuildStore((state) => state.updateBuildCode);
  const updateBuildVersion = useBuildStore((state) => state.updateBuildVersion);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Extract errors from build logs
  const errorLogs = agent.logs.filter((log) => log.level === "error" || log.level === "warning");

  const handleSendFeedback = async () => {
    if (!input.trim() || isProcessing) return;

    const userMessage: DebugMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsProcessing(true);

    try {
      // Call the debug API
      const response = await fetch(`/api/agents/${agent.id}/debug`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          feedback: input,
          code: agent.code,
          manifest: agent.manifest,
        }),
      });

      const result = await response.json();

      if (result.analysis) {
        const analysisMessage: DebugMessage = {
          id: `msg-${Date.now()}-analysis`,
          role: "assistant",
          content: result.analysis,
          timestamp: new Date(),
          type: "info",
        };
        setMessages((prev) => [...prev, analysisMessage]);
      }

      if (result.suggestedFix) {
        const fixMessage: DebugMessage = {
          id: `msg-${Date.now()}-fix`,
          role: "assistant",
          content: `**Suggested Fix:**\n\n${result.suggestedFix.description}\n\nWould you like me to apply this fix?`,
          timestamp: new Date(),
          type: "fix",
        };
        setMessages((prev) => [...prev, fixMessage]);
      }

    } catch (error) {
      const errorMessage: DebugMessage = {
        id: `msg-${Date.now()}-error`,
        role: "system",
        content: `Error analyzing issue: ${error instanceof Error ? error.message : "Unknown error"}`,
        timestamp: new Date(),
        type: "error",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyFix = async () => {
    setIsApplyingFix(true);

    try {
      const response = await fetch(`/api/agents/${agent.id}/hotfix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: agent.code,
          manifest: agent.manifest,
          feedback: messages.filter(m => m.role === "user").map(m => m.content).join("\n"),
        }),
      });

      const result = await response.json();

      if (result.success && result.newCode) {
        // Update the code and version
        updateBuildCode(agent.id, result.newCode);
        const currentVersion = agent.version.split(".");
        const newPatch = parseInt(currentVersion[2] || "0") + 1;
        const newVersion = `${currentVersion[0]}.${currentVersion[1]}.${newPatch}`;
        updateBuildVersion(agent.id, newVersion);

        const successMessage: DebugMessage = {
          id: `msg-${Date.now()}-success`,
          role: "system",
          content: `✅ Hotfix applied successfully! Agent updated to v${newVersion}`,
          timestamp: new Date(),
          type: "info",
        };
        setMessages((prev) => [...prev, successMessage]);
      } else {
        throw new Error(result.error || "Failed to apply fix");
      }

    } catch (error) {
      const errorMessage: DebugMessage = {
        id: `msg-${Date.now()}-fix-error`,
        role: "system",
        content: `Failed to apply fix: ${error instanceof Error ? error.message : "Unknown error"}`,
        timestamp: new Date(),
        type: "error",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsApplyingFix(false);
    }
  };

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-2 gap-0">
      {/* Left: Error Logs */}
      <div className="border-r border-zinc-800 flex flex-col">
        <div className="border-b border-zinc-800 px-4 py-3 flex items-center gap-2 bg-zinc-900">
          <AlertCircle className="h-4 w-4 text-red-500" />
          <h3 className="text-sm font-medium text-zinc-300">Error Logs</h3>
          <Badge variant="outline" className="border-zinc-700 text-zinc-400 ml-auto">
            {errorLogs.length} issues
          </Badge>
        </div>
        
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-3">
            {errorLogs.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-3" />
                <p className="text-sm text-zinc-400">No errors detected</p>
                <p className="text-xs text-zinc-500 mt-1">Your agent is running smoothly</p>
              </div>
            ) : (
              errorLogs.map((log) => (
                <Card
                  key={log.id}
                  className={`p-3 ${
                    log.level === "error" 
                      ? "bg-red-950/50 border-red-900" 
                      : "bg-yellow-950/50 border-yellow-900"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {log.level === "error" ? (
                      <XCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                    )}
                    <div>
                      <p className={`text-sm ${log.level === "error" ? "text-red-300" : "text-yellow-300"}`}>
                        {log.message}
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        {new Date(log.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </Card>
              ))
            )}
            
            {/* Recent execution errors would appear here */}
            <div className="border-t border-zinc-800 pt-4 mt-4">
              <p className="text-xs text-zinc-500 mb-3">Build Logs</p>
              {agent.logs.slice(-10).map((log) => (
                <div 
                  key={log.id}
                  className="flex items-start gap-2 text-xs py-1"
                >
                  <span className="text-zinc-600 flex-shrink-0 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span className={`
                    ${log.level === "error" ? "text-red-400" : ""}
                    ${log.level === "warning" ? "text-yellow-400" : ""}
                    ${log.level === "success" ? "text-green-400" : ""}
                    ${log.level === "info" ? "text-zinc-400" : ""}
                  `}>
                    {log.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Right: Debug Chat */}
      <div className="flex flex-col bg-zinc-950">
        <div className="border-b border-zinc-800 px-4 py-3 flex items-center gap-2 bg-zinc-900">
          <Bug className="h-4 w-4 text-purple-500" />
          <h3 className="text-sm font-medium text-zinc-300">Talk to the Architect</h3>
          <Sparkles className="h-3 w-3 text-purple-400" />
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-8">
                <Wrench className="h-12 w-12 text-zinc-600 mx-auto mb-3" />
                <h4 className="text-sm font-medium text-zinc-400 mb-2">
                  Natural Language Debugging
                </h4>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  Describe what's wrong in plain English. For example:
                  <br /><br />
                  <span className="italic">"It sent the email to the wrong person"</span>
                  <br />
                  <span className="italic">"The data isn't being saved correctly"</span>
                </p>
              </div>
            )}

            <AnimatePresence>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 ${
                      msg.role === "user"
                        ? "bg-purple-600 text-white"
                        : msg.type === "error"
                        ? "bg-red-950 border border-red-900 text-red-200"
                        : msg.type === "fix"
                        ? "bg-green-950 border border-green-900 text-green-200"
                        : "bg-zinc-800 text-zinc-100"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    <p className="text-xs opacity-60 mt-2">
                      {msg.timestamp.toLocaleTimeString()}
                    </p>
                    
                    {/* Apply Fix Button */}
                    {msg.type === "fix" && msg.role === "assistant" && (
                      <Button
                        onClick={handleApplyFix}
                        disabled={isApplyingFix}
                        size="sm"
                        className="mt-3 bg-green-600 hover:bg-green-700"
                      >
                        {isApplyingFix ? (
                          <>
                            <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                            Applying...
                          </>
                        ) : (
                          <>
                            <RefreshCw className="h-3 w-3 mr-2" />
                            Apply Fix
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isProcessing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="bg-zinc-800 rounded-lg px-4 py-3 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 text-purple-400 animate-spin" />
                  <span className="text-sm text-zinc-400">Analyzing...</span>
                </div>
              </motion.div>
            )}
          </div>
        </ScrollArea>

        {/* Input */}
        <div className="border-t border-zinc-800 p-4 bg-zinc-900">
          <div className="flex gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendFeedback()}
              placeholder="Describe what went wrong..."
              className="flex-1 bg-zinc-800 border-zinc-700"
              disabled={isProcessing}
            />
            <Button
              onClick={handleSendFeedback}
              disabled={!input.trim() || isProcessing}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
