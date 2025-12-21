/**
 * Conversation Service
 * 
 * Server-side service for managing conversations and messages in Supabase.
 */

import { getSupabaseServer } from "@/lib/supabase-server";
import { createLogger } from "@/lib/utils/logger";
import type { InterviewState, ProjectManifest, Message } from "@/lib/types/agent-schema";

const log = createLogger("conversation-service");

export interface ConversationRow {
  id: string;
  user_id: string;
  agent_id: string | null;
  title: string;
  state: InterviewState;
  manifest: ProjectManifest;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
}

export interface ConversationWithMessages extends ConversationRow {
  messages: MessageRow[];
}

/**
 * Get all conversations for a user
 */
export async function getUserConversations(userId: string): Promise<ConversationRow[]> {
  const supabase = await getSupabaseServer();
  
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    log.error("Failed to fetch conversations", { userId, error: error.message });
    throw new Error(`Failed to fetch conversations: ${error.message}`);
  }

  return data || [];
}

/**
 * Get a single conversation with its messages
 */
export async function getConversation(userId: string, conversationId: string): Promise<ConversationWithMessages | null> {
  const supabase = await getSupabaseServer();
  
  // Get conversation
  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .single();

  if (convError) {
    if (convError.code === "PGRST116") {
      return null; // Not found
    }
    log.error("Failed to fetch conversation", { conversationId, error: convError.message });
    throw new Error(`Failed to fetch conversation: ${convError.message}`);
  }

  // Get messages
  const { data: messages, error: msgError } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (msgError) {
    log.error("Failed to fetch messages", { conversationId, error: msgError.message });
    throw new Error(`Failed to fetch messages: ${msgError.message}`);
  }

  return {
    ...conversation,
    messages: messages || [],
  };
}

/**
 * Create a new conversation
 */
export async function createConversation(
  userId: string,
  data: {
    title?: string;
    state?: InterviewState;
    manifest?: Partial<ProjectManifest>;
  } = {}
): Promise<ConversationRow> {
  const supabase = await getSupabaseServer();
  
  const { data: conversation, error } = await supabase
    .from("conversations")
    .insert({
      user_id: userId,
      title: data.title || "New Conversation",
      state: data.state || "AWAITING_INPUT",
      manifest: data.manifest || {},
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to create conversation", { userId, error: error.message });
    throw new Error(`Failed to create conversation: ${error.message}`);
  }

  log.info("Conversation created", { userId, conversationId: conversation.id });
  return conversation;
}

/**
 * Update a conversation
 */
export async function updateConversation(
  userId: string,
  conversationId: string,
  data: {
    title?: string;
    state?: InterviewState;
    manifest?: ProjectManifest;
    agent_id?: string;
  }
): Promise<ConversationRow> {
  const supabase = await getSupabaseServer();
  
  const { data: conversation, error } = await supabase
    .from("conversations")
    .update(data)
    .eq("id", conversationId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    log.error("Failed to update conversation", { conversationId, error: error.message });
    throw new Error(`Failed to update conversation: ${error.message}`);
  }

  return conversation;
}

/**
 * Delete a conversation
 */
export async function deleteConversation(userId: string, conversationId: string): Promise<void> {
  const supabase = await getSupabaseServer();
  
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", userId);

  if (error) {
    log.error("Failed to delete conversation", { conversationId, error: error.message });
    throw new Error(`Failed to delete conversation: ${error.message}`);
  }

  log.info("Conversation deleted", { userId, conversationId });
}

/**
 * Add a message to a conversation
 */
export async function addMessage(
  userId: string,
  conversationId: string,
  message: {
    role: "user" | "assistant" | "system";
    content: string;
  }
): Promise<MessageRow> {
  const supabase = await getSupabaseServer();
  
  // First verify the conversation belongs to the user
  const { data: conv, error: convError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .single();

  if (convError || !conv) {
    throw new Error("Conversation not found or unauthorized");
  }

  // Add the message
  const { data: newMessage, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      role: message.role,
      content: message.content,
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to add message", { conversationId, error: error.message });
    throw new Error(`Failed to add message: ${error.message}`);
  }

  // Update conversation's updated_at
  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  return newMessage;
}

/**
 * Sync multiple messages at once (for bulk save)
 */
export async function syncMessages(
  userId: string,
  conversationId: string,
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>
): Promise<MessageRow[]> {
  const supabase = await getSupabaseServer();
  
  // Verify ownership
  const { data: conv, error: convError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .single();

  if (convError || !conv) {
    throw new Error("Conversation not found or unauthorized");
  }

  // Delete existing messages
  await supabase
    .from("messages")
    .delete()
    .eq("conversation_id", conversationId);

  // Insert new messages
  if (messages.length > 0) {
    const { data: newMessages, error } = await supabase
      .from("messages")
      .insert(
        messages.map((msg) => ({
          conversation_id: conversationId,
          role: msg.role,
          content: msg.content,
        }))
      )
      .select();

    if (error) {
      log.error("Failed to sync messages", { conversationId, error: error.message });
      throw new Error(`Failed to sync messages: ${error.message}`);
    }

    return newMessages || [];
  }

  return [];
}
