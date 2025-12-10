"use client";

import { useConversationStore } from "@/lib/store/conversation-store";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import {
  MessageSquare,
  Plus,
  Trash2,
  Clock,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";

interface ConversationSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onSelectConversation: (id: string) => void;
  onCreateNew: () => void;
}

export function ConversationSidebar({
  isOpen,
  onToggle,
  onSelectConversation,
  onCreateNew,
}: ConversationSidebarProps) {
  const conversations = useConversationStore((state) => state.conversations);
  const currentConversationId = useConversationStore(
    (state) => state.currentConversationId
  );
  const deleteConversation = useConversationStore(
    (state) => state.deleteConversation
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this conversation?")) {
      deleteConversation(id);
    }
  };

  return (
    <>
      {/* Sidebar */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed left-0 top-0 h-full w-80 bg-zinc-950 border-r border-zinc-800 z-40 flex flex-col"
          >
            {/* Header */}
            <div className="border-b border-zinc-800 px-4 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-100">
                Conversations
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggle}
                className="h-8 w-8"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* New Conversation Button */}
            <div className="px-4 py-3 border-b border-zinc-800">
              <Button
                onClick={onCreateNew}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
                size="sm"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Conversation
              </Button>
            </div>

            {/* Conversations List */}
            <ScrollArea className="flex-1">
              <div className="px-2 py-2 space-y-1">
                <AnimatePresence>
                  {conversations.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <MessageSquare className="h-12 w-12 text-zinc-600 mx-auto mb-3" />
                      <p className="text-sm text-zinc-500">
                        No conversations yet
                      </p>
                      <p className="text-xs text-zinc-600 mt-1">
                        Start a new conversation to begin
                      </p>
                    </div>
                  ) : (
                    conversations.map((conversation) => (
                      <motion.div
                        key={conversation.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        onMouseEnter={() => setHoveredId(conversation.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        className="relative"
                      >
                        <Card
                          className={`cursor-pointer transition-all ${
                            currentConversationId === conversation.id
                              ? "bg-zinc-800 border-zinc-700"
                              : "bg-zinc-900 border-zinc-800 hover:bg-zinc-800"
                          }`}
                          onClick={() => onSelectConversation(conversation.id)}
                        >
                          <div className="p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-medium text-zinc-100 truncate">
                                  {conversation.title}
                                </h3>
                                <div className="flex items-center gap-2 mt-1">
                                  <Clock className="h-3 w-3 text-zinc-500" />
                                  <span className="text-xs text-zinc-500">
                                    {formatDistanceToNow(conversation.updatedAt, {
                                      addSuffix: true,
                                    })}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-2">
                                  <span className="text-xs text-zinc-500">
                                    {conversation.messages.length} messages
                                  </span>
                                  {conversation.phase !== "AWAITING_INPUT" && (
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">
                                      {conversation.phase}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {hoveredId === conversation.id && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-zinc-500 hover:text-red-400"
                                  onClick={(e) => handleDelete(e, conversation.id)}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle Button (when sidebar is closed) */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed left-4 top-20 z-50"
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggle}
            className="bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 shadow-lg"
          >
            <MessageSquare className="h-5 w-5" />
          </Button>
        </motion.div>
      )}
    </>
  );
}

