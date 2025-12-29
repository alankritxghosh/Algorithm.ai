"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useConversationStore } from "@/lib/store/conversation-store";
import { useInterviewStore } from "@/lib/store/interview-store";
import { useBuildStore } from "@/lib/store/build-store";
import { useMounted } from "@/lib/hooks/use-mounted";
import { formatDistanceToNow } from "date-fns";
import {
  Bot,
  MessageSquare,
  Plus,
  Settings,
  Key,
  History,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trash2,
  LayoutGrid,
  Zap,
  Home,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { WorkerStatusBanner } from "@/components/execution/WorkerStatusBanner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [hoveredConversation, setHoveredConversation] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();

  const conversations = useConversationStore((state) => state.conversations);
  const currentConversationId = useConversationStore((state) => state.currentConversationId);
  const deleteConversation = useConversationStore((state) => state.deleteConversation);
  const createConversation = useConversationStore((state) => state.createConversation);
  const setCurrentConversation = useConversationStore((state) => state.setCurrentConversation);
  const fetchConversationsFromServer = useConversationStore((state) => state.fetchFromServer);
  const hasFetchedConversations = useConversationStore((state) => state.hasFetchedFromServer);
  
  // Build store for syncing
  const fetchBuildsFromServer = useBuildStore((state) => state.fetchFromServer);
  const hasFetchedBuilds = useBuildStore((state) => state.hasFetchedFromServer);
  
  // Interview store for syncing conversation data
  const loadFromHistory = useInterviewStore((state) => state.loadFromHistory);
  const resetInterview = useInterviewStore((state) => state.reset);
  const setConversationId = useInterviewStore((state) => state.setConversationId);

  // Sync data from server on mount
  useEffect(() => {
    if (mounted) {
      // Fetch conversations from server (runs once)
      if (!hasFetchedConversations) {
        fetchConversationsFromServer();
      }
      // Fetch builds from server (runs once)
      if (!hasFetchedBuilds) {
        fetchBuildsFromServer();
      }
    }
  }, [mounted, hasFetchedConversations, hasFetchedBuilds, fetchConversationsFromServer, fetchBuildsFromServer]);

  const handleNewAgent = () => {
    // Reset interview state and create new conversation
    resetInterview();
    const newId = createConversation();
    setCurrentConversation(newId);
    setConversationId(newId);
    router.push("/dashboard/new-agent");
  };

  const handleSelectConversation = (id: string) => {
    // Load conversation data into interview store
    setCurrentConversation(id);
    loadFromHistory(id);
    router.push("/dashboard/new-agent");
  };

  const handleDeleteConversation = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Delete this conversation?")) {
      deleteConversation(id);
    }
  };

  const navItems = [
    {
      id: "new-agent",
      label: "New Agent",
      icon: <Plus className="h-4 w-4" />,
      href: "/dashboard/new-agent",
      gradient: "from-violet-500 to-purple-500",
    },
    {
      id: "agents",
      label: "My Agents",
      icon: <Bot className="h-4 w-4" />,
      href: "/dashboard/agents",
    },
    {
      id: "integrations",
      label: "Integrations",
      icon: <Key className="h-4 w-4" />,
      href: "/dashboard/integrations",
    },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  if (!mounted) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 animate-pulse" />
          <span className="text-zinc-400">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-zinc-950 overflow-hidden">
      {/* Sidebar */}
      <aside
        className={cn(
          "relative flex flex-col border-r border-zinc-800/60 bg-zinc-950 transition-all duration-300 ease-out",
          sidebarOpen ? "w-72" : "w-16"
        )}
      >
        {/* Logo / Brand */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-zinc-800/60">
          {sidebarOpen ? (
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
                <Zap className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-zinc-100 tracking-tight">Algorithm</h1>
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider">AI Agents</p>
              </div>
            </div>
          ) : (
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20 mx-auto">
              <Zap className="h-5 w-5 text-white" />
            </div>
          )}
          
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={cn(
              "h-7 w-7 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800",
              !sidebarOpen && "absolute -right-3 top-4 bg-zinc-900 border border-zinc-800 rounded-full shadow-lg"
            )}
          >
            {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation */}
        <div className="p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => item.id === "new-agent" ? handleNewAgent() : router.push(item.href)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                isActive(item.href)
                  ? "bg-zinc-800/80 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50",
                item.gradient && isActive(item.href) && "bg-gradient-to-r text-white shadow-lg shadow-violet-500/10",
                item.gradient && isActive(item.href) && item.gradient,
                !sidebarOpen && "justify-center px-2"
              )}
            >
              <span className={cn(
                "flex items-center justify-center",
                item.gradient && !isActive(item.href) && "text-violet-400"
              )}>
                {item.icon}
              </span>
              {sidebarOpen && <span>{item.label}</span>}
            </button>
          ))}
        </div>

        {/* Chat History Section */}
        {sidebarOpen && (
          <>
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-3.5 w-3.5 text-zinc-500" />
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Recent Chats
                </span>
              </div>
              <span className="text-xs text-zinc-600">{conversations.length}</span>
            </div>

            <ScrollArea className="flex-1 px-3">
              <div className="space-y-1 pb-4">
                {conversations.length === 0 ? (
                  <div className="py-8 text-center">
                    <MessageSquare className="h-8 w-8 text-zinc-700 mx-auto mb-2" />
                    <p className="text-xs text-zinc-600">No conversations yet</p>
                  </div>
                ) : (
                  conversations.slice(0, 10).map((conversation) => (
                    <div
                      key={conversation.id}
                      onMouseEnter={() => setHoveredConversation(conversation.id)}
                      onMouseLeave={() => setHoveredConversation(null)}
                      onClick={() => handleSelectConversation(conversation.id)}
                      className={cn(
                        "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all",
                        currentConversationId === conversation.id
                          ? "bg-zinc-800/80 text-zinc-100"
                          : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                      )}
                    >
                      <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-zinc-800 flex items-center justify-center">
                        <MessageSquare className="h-4 w-4 text-zinc-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {conversation.title || "New conversation"}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          {formatDistanceToNow(conversation.updatedAt, { addSuffix: true })}
                        </p>
                      </div>
                      {hoveredConversation === conversation.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => handleDeleteConversation(e, conversation.id)}
                          className="h-6 w-6 text-zinc-500 hover:text-red-400 hover:bg-red-400/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </>
        )}

        {/* Bottom Section */}
        <div className="mt-auto border-t border-zinc-800/60 p-3">
          <button
            onClick={() => router.push("/dashboard/settings")}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50 transition-all",
              !sidebarOpen && "justify-center px-2"
            )}
          >
            <Settings className="h-4 w-4" />
            {sidebarOpen && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col">
        <div className="p-4 pb-0">
          <WorkerStatusBanner />
        </div>
        <div className="flex-1 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
