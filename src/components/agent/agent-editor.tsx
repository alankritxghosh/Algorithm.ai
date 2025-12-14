"use client";

import { useState, useEffect } from "react";
import { useBuildStore } from "@/lib/store/build-store";
import { useConversationStore } from "@/lib/store/conversation-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Target,
  Users,
  Plug,
  Zap,
  Sparkles,
  Plus,
  X,
  Save,
  MessageSquare,
  User,
  Bot,
  ChevronDown,
  ChevronUp,
  Settings,
  History,
  Loader2,
  Check,
  AlertCircle,
  XCircle,
} from "lucide-react";
import type { AgentBuild, ProjectManifest, AgentType, Message } from "@/lib/types/agent-schema";
import { processInterviewMessage } from "@/lib/actions/interview";

interface AgentEditorProps {
  agent: AgentBuild;
}

interface TagInputProps {
  label: string;
  icon: React.ReactNode;
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  placeholder?: string;
  badgeColor?: string;
}

function TagInput({ label, icon, tags, onTagsChange, placeholder, badgeColor = "bg-zinc-800 text-zinc-300" }: TagInputProps) {
  const [inputValue, setInputValue] = useState("");

  const addTag = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !tags.includes(trimmed)) {
      onTagsChange([...tags, trimmed]);
      setInputValue("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    onTagsChange(tags.filter((t) => t !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag();
    }
  };

  return (
    <Card className="bg-zinc-900 border-zinc-800 p-4">
      <div className="flex items-start gap-3">
        <div className="text-zinc-400 mt-0.5 flex-shrink-0">{icon}</div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-zinc-300 mb-2">{label}</h3>
          <div className="flex flex-wrap gap-2 mb-3">
            {tags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className={`${badgeColor} flex items-center gap-1`}
              >
                {tag}
                <button
                  onClick={() => removeTag(tag)}
                  className="ml-1 hover:text-red-400 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder={placeholder || `Add ${label.toLowerCase()}...`}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 bg-zinc-800 border-zinc-700 text-zinc-100"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={addTag}
              className="border-zinc-700"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function AgentEditor({ agent }: AgentEditorProps) {
  const updateBuildManifest = useBuildStore((state) => state.updateBuildManifest);
  const loadConversation = useConversationStore((state) => state.loadConversation);
  const addMessageToConversation = useConversationStore((state) => state.addMessageToConversation);
  const updateConversationManifest = useConversationStore((state) => state.updateConversationManifest);

  // Local state for editing
  const [manifest, setManifest] = useState<ProjectManifest>(agent.manifest);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [manifestExpanded, setManifestExpanded] = useState(true);
  const [useCasesExpanded, setUseCasesExpanded] = useState(true);

  // Use case state
  const [newUseCase, setNewUseCase] = useState("");
  const [isAddingUseCase, setIsAddingUseCase] = useState(false);
  const [useCaseError, setUseCaseError] = useState<string | null>(null);
  const [conversation, setConversation] = useState<{ messages: Message[] } | null>(null);

  // Load conversation on mount
  useEffect(() => {
    if (agent.conversationId) {
      const conv = loadConversation(agent.conversationId);
      if (conv) {
        setConversation({ messages: conv.messages });
      }
    }
  }, [agent.conversationId, loadConversation]);

  // Track changes
  useEffect(() => {
    const isEqual = JSON.stringify(manifest) === JSON.stringify(agent.manifest);
    setHasChanges(!isEqual);
    setSaveSuccess(false);
  }, [manifest, agent.manifest]);

  const handleSave = async () => {
    // Validation
    if (!manifest.goal.trim()) {
      setSaveError("Goal is required");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      // Update build store
      updateBuildManifest(agent.id, manifest);
      
      // Update conversation store if conversation exists
      if (agent.conversationId) {
        updateConversationManifest(agent.conversationId, manifest);
      }

      setHasChanges(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (error) {
      console.error("Failed to save:", error);
      setSaveError(error instanceof Error ? error.message : "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddUseCase = async () => {
    if (!newUseCase.trim()) {
      setUseCaseError("Please enter a use case description");
      return;
    }
    if (!agent.conversationId) {
      setUseCaseError("No conversation linked to this agent");
      return;
    }

    setIsAddingUseCase(true);
    setUseCaseError(null);
    try {
      // Add user message
      addMessageToConversation(agent.conversationId, {
        role: "user",
        content: newUseCase,
      });

      // Generate AI response
      const result = await processInterviewMessage(newUseCase, manifest);

      // Add assistant response
      addMessageToConversation(agent.conversationId, {
        role: "assistant",
        content: result.response,
      });

      // Update manifest if there are changes
      if (result.manifestUpdate && Object.keys(result.manifestUpdate).length > 0) {
        const updatedManifest = {
          ...manifest,
          ...result.manifestUpdate,
          integrations: result.manifestUpdate.integrations
            ? [...manifest.integrations, ...result.manifestUpdate.integrations].filter(
                (v, i, a) => a.indexOf(v) === i
              )
            : manifest.integrations,
          triggers: result.manifestUpdate.triggers
            ? [...manifest.triggers, ...result.manifestUpdate.triggers].filter(
                (v, i, a) => a.indexOf(v) === i
              )
            : manifest.triggers,
          required_capabilities: result.manifestUpdate.required_capabilities
            ? [...manifest.required_capabilities, ...result.manifestUpdate.required_capabilities].filter(
                (v, i, a) => a.indexOf(v) === i
              )
            : manifest.required_capabilities,
        };
        setManifest(updatedManifest);
      }

      // Reload conversation to get updated messages
      const conv = loadConversation(agent.conversationId);
      if (conv) {
        setConversation({ messages: conv.messages });
      }

      setNewUseCase("");
    } catch (error) {
      console.error("Failed to add use case:", error);
      setUseCaseError(error instanceof Error ? error.message : "Failed to add use case. Please try again.");
    } finally {
      setIsAddingUseCase(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header with Save */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Edit Agent</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Modify your agent's configuration and add new use cases
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveError && (
            <span className="flex items-center gap-1 text-xs text-red-500">
              <XCircle className="h-3 w-3" />
              {saveError}
            </span>
          )}
          {hasChanges && !saveError && (
            <span className="flex items-center gap-1 text-xs text-yellow-500">
              <AlertCircle className="h-3 w-3" />
              Unsaved changes
            </span>
          )}
          {saveSuccess && (
            <span className="flex items-center gap-1 text-xs text-green-500">
              <Check className="h-3 w-3" />
              Saved!
            </span>
          )}
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            className={hasChanges ? "bg-green-600 hover:bg-green-700" : ""}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Changes
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 px-6 py-4">
        <div className="space-y-6 max-w-4xl">
          {/* Manifest Editor Section */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <button
              onClick={() => setManifestExpanded(!manifestExpanded)}
              className="w-full flex items-center justify-between p-4 text-left"
            >
              <div className="flex items-center gap-3">
                <Settings className="h-5 w-5 text-zinc-400" />
                <div>
                  <h3 className="text-sm font-medium text-zinc-100">Agent Configuration</h3>
                  <p className="text-xs text-zinc-500">Edit goal, audience, integrations, and capabilities</p>
                </div>
              </div>
              {manifestExpanded ? (
                <ChevronUp className="h-5 w-5 text-zinc-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-zinc-400" />
              )}
            </button>

            {manifestExpanded && (
              <div className="px-4 pb-4 space-y-4">
                <Separator className="bg-zinc-800" />

                {/* Goal */}
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="flex items-start gap-3">
                    <Target className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-zinc-300 mb-2">Goal</h3>
                      <Textarea
                        value={manifest.goal}
                        onChange={(e) => setManifest({ ...manifest, goal: e.target.value })}
                        placeholder="Describe what your agent should accomplish..."
                        className="bg-zinc-800 border-zinc-700 text-zinc-100 min-h-[100px]"
                      />
                    </div>
                  </div>
                </Card>

                {/* Target Audience */}
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-zinc-300 mb-2">Target Audience</h3>
                      <Textarea
                        value={manifest.target_audience}
                        onChange={(e) => setManifest({ ...manifest, target_audience: e.target.value })}
                        placeholder="Who will use this agent..."
                        className="bg-zinc-800 border-zinc-700 text-zinc-100 min-h-[80px]"
                      />
                    </div>
                  </div>
                </Card>

                {/* Agent Type */}
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="flex items-start gap-3">
                    <Bot className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-zinc-300 mb-2">Agent Type</h3>
                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="agentType"
                            checked={manifest.type === "automation"}
                            onChange={() => setManifest({ ...manifest, type: "automation" as AgentType })}
                            className="text-green-500"
                          />
                          <span className="text-sm text-zinc-300">Automation</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="agentType"
                            checked={manifest.type === "chat"}
                            onChange={() => setManifest({ ...manifest, type: "chat" as AgentType })}
                            className="text-green-500"
                          />
                          <span className="text-sm text-zinc-300">Chat</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </Card>

                {/* Integrations */}
                <TagInput
                  label="Integrations"
                  icon={<Plug className="h-5 w-5" />}
                  tags={manifest.integrations || []}
                  onTagsChange={(tags) => setManifest({ ...manifest, integrations: tags })}
                  placeholder="Add integration (e.g., Slack, Gmail, OpenAI)..."
                  badgeColor="bg-blue-500/20 text-blue-300 border-blue-500/30"
                />

                {/* Triggers */}
                <TagInput
                  label="Triggers"
                  icon={<Zap className="h-5 w-5" />}
                  tags={manifest.triggers || []}
                  onTagsChange={(tags) => setManifest({ ...manifest, triggers: tags })}
                  placeholder="Add trigger (e.g., new email, scheduled)..."
                  badgeColor="bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                />

                {/* Required Capabilities */}
                <TagInput
                  label="Required Capabilities"
                  icon={<Sparkles className="h-5 w-5" />}
                  tags={manifest.required_capabilities || []}
                  onTagsChange={(tags) => setManifest({ ...manifest, required_capabilities: tags })}
                  placeholder="Add capability (e.g., text extraction, summarization)..."
                  badgeColor="bg-purple-500/20 text-purple-300 border-purple-500/30"
                />
              </div>
            )}
          </Card>

          {/* Use Cases Section */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <button
              onClick={() => setUseCasesExpanded(!useCasesExpanded)}
              className="w-full flex items-center justify-between p-4 text-left"
            >
              <div className="flex items-center gap-3">
                <History className="h-5 w-5 text-zinc-400" />
                <div>
                  <h3 className="text-sm font-medium text-zinc-100">Use Cases & Conversation History</h3>
                  <p className="text-xs text-zinc-500">View history and add new use cases</p>
                </div>
              </div>
              {useCasesExpanded ? (
                <ChevronUp className="h-5 w-5 text-zinc-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-zinc-400" />
              )}
            </button>

            {useCasesExpanded && (
              <div className="px-4 pb-4 space-y-4">
                <Separator className="bg-zinc-800" />

                {/* Add New Use Case */}
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="flex items-start gap-3">
                    <MessageSquare className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-zinc-300 mb-2">Add New Use Case</h3>
                      <p className="text-xs text-zinc-500 mb-3">
                        Describe a new use case or scenario for your agent. The AI will analyze it and update the configuration.
                      </p>
                      <Textarea
                        value={newUseCase}
                        onChange={(e) => setNewUseCase(e.target.value)}
                        placeholder="Describe a new use case... (e.g., 'I also want the agent to handle customer support tickets')"
                        className="bg-zinc-800 border-zinc-700 text-zinc-100 min-h-[100px] mb-3"
                      />
                      <Button
                        onClick={handleAddUseCase}
                        disabled={!newUseCase.trim() || isAddingUseCase || !agent.conversationId}
                        className="w-full"
                      >
                        {isAddingUseCase ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4 mr-2" />
                        )}
                        Add Use Case
                      </Button>
                      {useCaseError && (
                        <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
                          <XCircle className="h-3 w-3" />
                          {useCaseError}
                        </p>
                      )}
                      {!agent.conversationId && !useCaseError && (
                        <p className="text-xs text-yellow-500 mt-2">
                          No conversation linked to this agent. Use cases cannot be added.
                        </p>
                      )}
                    </div>
                  </div>
                </Card>

                {/* Conversation History */}
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <h3 className="text-sm font-medium text-zinc-300 mb-3 flex items-center gap-2">
                    <History className="h-4 w-4" />
                    Conversation History
                  </h3>
                  {conversation && conversation.messages.length > 0 ? (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {conversation.messages.map((message, index) => (
                        <div
                          key={index}
                          className={`flex gap-3 p-3 rounded-lg ${
                            message.role === "user"
                              ? "bg-zinc-800/50"
                              : "bg-zinc-900 border border-zinc-800"
                          }`}
                        >
                          <div className="flex-shrink-0">
                            {message.role === "user" ? (
                              <User className="h-5 w-5 text-blue-400" />
                            ) : (
                              <Bot className="h-5 w-5 text-green-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium text-zinc-400">
                                {message.role === "user" ? "You" : "AI Assistant"}
                              </span>
                              <span className="text-xs text-zinc-600">
                                {new Date(message.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-sm text-zinc-300 whitespace-pre-wrap">
                              {message.content}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500 italic">
                      No conversation history available
                    </p>
                  )}
                </Card>
              </div>
            )}
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
