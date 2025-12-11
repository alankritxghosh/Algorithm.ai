"use client";

import { useState, useRef, useEffect } from "react";
import type { AgentBuild } from "@/lib/types/agent-schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  Play, 
  Send, 
  Loader2, 
  Terminal, 
  CheckCircle2, 
  XCircle,
  MessageSquare,
  Zap
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface PlaygroundProps {
  agent: AgentBuild;
}

interface ExecutionLog {
  id: string;
  timestamp: Date;
  type: "input" | "output" | "error" | "info";
  message: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export function Playground({ agent }: PlaygroundProps) {
  const isChat = agent.manifest.type === "chat";
  
  if (isChat) {
    return <ChatPlayground agent={agent} />;
  }
  
  return <AutomationPlayground agent={agent} />;
}

/**
 * Chat-based agent interface
 */
function ChatPlayground({ agent }: PlaygroundProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Call the agent execution API
      const response = await fetch(`/api/agents/${agent.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: { message: input } }),
      });

      const result = await response.json();

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-response`,
        role: "assistant",
        content: result.success 
          ? (result.output?.response || result.output?.data?.message || JSON.stringify(result.output))
          : `Error: ${result.error}`,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-error`,
          role: "assistant",
          content: `Error: ${error instanceof Error ? error.message : "Failed to execute"}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Chat Messages */}
      <ScrollArea className="flex-1 p-6" ref={scrollRef}>
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <MessageSquare className="h-12 w-12 text-zinc-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-zinc-400 mb-2">
                Start a conversation
              </h3>
              <p className="text-sm text-zinc-500">
                Send a message to interact with your AI agent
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
                  className={`max-w-[80%] rounded-lg px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-zinc-800 text-zinc-100"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <p className="text-xs opacity-60 mt-1">
                    {msg.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="bg-zinc-800 rounded-lg px-4 py-3">
                <Loader2 className="h-5 w-5 text-zinc-400 animate-spin" />
              </div>
            </motion.div>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t border-zinc-800 p-4 bg-zinc-900">
        <div className="max-w-3xl mx-auto flex gap-3">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder="Type your message..."
            className="flex-1 bg-zinc-800 border-zinc-700"
            disabled={isLoading}
          />
          <Button 
            onClick={handleSend} 
            disabled={!input.trim() || isLoading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Automation agent interface (trigger + form)
 */
function AutomationPlayground({ agent }: PlaygroundProps) {
  const [inputs, setInputs] = useState<Record<string, any>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [lastResult, setLastResult] = useState<{ success: boolean; output: any } | null>(null);

  const handleRun = async () => {
    setIsRunning(true);
    setLastResult(null);
    
    const startLog: ExecutionLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date(),
      type: "info",
      message: "Starting agent execution...",
    };
    setLogs((prev) => [...prev, startLog]);

    try {
      const inputLog: ExecutionLog = {
        id: `log-${Date.now()}-input`,
        timestamp: new Date(),
        type: "input",
        message: `Input: ${JSON.stringify(inputs, null, 2)}`,
      };
      setLogs((prev) => [...prev, inputLog]);

      const response = await fetch(`/api/agents/${agent.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: inputs }),
      });

      const result = await response.json();
      setLastResult(result);

      const outputLog: ExecutionLog = {
        id: `log-${Date.now()}-output`,
        timestamp: new Date(),
        type: result.success ? "output" : "error",
        message: result.success 
          ? `Output: ${JSON.stringify(result.output, null, 2)}`
          : `Error: ${result.error}`,
      };
      setLogs((prev) => [...prev, outputLog]);

    } catch (error) {
      const errorLog: ExecutionLog = {
        id: `log-${Date.now()}-error`,
        timestamp: new Date(),
        type: "error",
        message: `Execution failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
      setLogs((prev) => [...prev, errorLog]);
      setLastResult({ success: false, output: null });
    } finally {
      setIsRunning(false);
    }
  };

  // Get input fields from manifest
  const inputFields = agent.manifest.inputs || [
    { name: "data", type: "json", required: false, description: "Input data" },
  ];

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-2 gap-0">
      {/* Left: Input Form */}
      <div className="border-r border-zinc-800 p-6 overflow-y-auto">
        <div className="max-w-lg">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-blue-600/20 flex items-center justify-center">
              <Zap className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Run Agent</h2>
              <p className="text-sm text-zinc-400">Configure inputs and trigger execution</p>
            </div>
          </div>

          {/* Trigger Info */}
          <Card className="bg-zinc-900 border-zinc-800 p-4 mb-6">
            <h3 className="text-sm font-medium text-zinc-300 mb-2">Triggers</h3>
            <div className="flex flex-wrap gap-2">
              {agent.manifest.triggers.length > 0 ? (
                agent.manifest.triggers.map((trigger, idx) => (
                  <Badge key={idx} variant="outline" className="border-zinc-700">
                    {trigger}
                  </Badge>
                ))
              ) : (
                <Badge variant="outline" className="border-zinc-700">
                  Manual Trigger
                </Badge>
              )}
            </div>
          </Card>

          {/* Input Fields */}
          <div className="space-y-4 mb-6">
            <h3 className="text-sm font-medium text-zinc-300">Inputs</h3>
            {inputFields.map((field) => (
              <div key={field.name}>
                <label className="block text-sm text-zinc-400 mb-1.5">
                  {field.name}
                  {field.required && <span className="text-red-400 ml-1">*</span>}
                </label>
                {field.type === "json" ? (
                  <textarea
                    value={inputs[field.name] || ""}
                    onChange={(e) => setInputs((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    placeholder={field.description || `Enter ${field.name}...`}
                    className="w-full h-32 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-md text-sm text-zinc-100 font-mono resize-none focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                ) : (
                  <Input
                    type={field.type === "number" ? "number" : "text"}
                    value={inputs[field.name] || ""}
                    onChange={(e) => setInputs((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    placeholder={field.description || `Enter ${field.name}...`}
                    className="bg-zinc-800 border-zinc-700"
                  />
                )}
                {field.description && (
                  <p className="text-xs text-zinc-500 mt-1">{field.description}</p>
                )}
              </div>
            ))}
          </div>

          {/* Run Button */}
          <Button
            onClick={handleRun}
            disabled={isRunning}
            className="w-full bg-green-600 hover:bg-green-700 h-12"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-5 w-5 mr-2" />
                Run Agent
              </>
            )}
          </Button>

          {/* Result Badge */}
          {lastResult && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4"
            >
              <Card className={`p-4 ${lastResult.success ? "bg-green-950/50 border-green-800" : "bg-red-950/50 border-red-800"}`}>
                <div className="flex items-center gap-2">
                  {lastResult.success ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                  <span className={`text-sm font-medium ${lastResult.success ? "text-green-400" : "text-red-400"}`}>
                    {lastResult.success ? "Execution Successful" : "Execution Failed"}
                  </span>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      </div>

      {/* Right: Terminal Logs */}
      <div className="bg-zinc-950 flex flex-col">
        <div className="border-b border-zinc-800 px-4 py-3 flex items-center gap-2">
          <Terminal className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-medium text-zinc-300">Execution Logs</h3>
          {logs.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLogs([])}
              className="ml-auto text-xs text-zinc-500 hover:text-zinc-300"
            >
              Clear
            </Button>
          )}
        </div>
        <ScrollArea className="flex-1 p-4">
          <div className="font-mono text-xs space-y-2">
            {logs.length === 0 ? (
              <p className="text-zinc-600">No execution logs yet. Run the agent to see output.</p>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="flex gap-2">
                  <span className="text-zinc-600 flex-shrink-0">
                    [{log.timestamp.toLocaleTimeString()}]
                  </span>
                  <span
                    className={`whitespace-pre-wrap ${
                      log.type === "error"
                        ? "text-red-400"
                        : log.type === "output"
                        ? "text-green-400"
                        : log.type === "input"
                        ? "text-blue-400"
                        : "text-zinc-400"
                    }`}
                  >
                    {log.message}
                  </span>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
