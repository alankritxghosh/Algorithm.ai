/**
 * Supabase Client Configuration
 * 
 * Provides the main Supabase client for browser-side operations.
 * For server-side operations with elevated permissions, use the server client.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createLogger } from '@/lib/utils/logger';

const log = createLogger('supabase');

// Environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Check if Supabase is properly configured
 */
export function isSupabaseConfigured(): boolean {
  return !!(supabaseUrl && supabaseAnonKey);
}

/**
 * Create the Supabase client
 * Uses lazy initialization to prevent errors when not configured
 */
let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error(
        'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and ' +
        'NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment variables.'
      );
    }

    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    log.info('Supabase client initialized');
  }

  return supabaseClient;
}

/**
 * Export the supabase client for direct use
 * Note: This will throw if Supabase is not configured
 */
export const supabase = isSupabaseConfigured() 
  ? getSupabaseClient()
  : null;

/**
 * Get supabase client safely (returns null if not configured)
 */
export function getSupabaseSafe(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  return getSupabaseClient();
}

// Database types for type safety
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          plan_id: string;
          subscription_status: string;
          notifications_email: boolean;
          notifications_updates: boolean;
          notifications_marketing: boolean;
          theme: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
        };
        Update: {
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          notifications_email?: boolean;
          notifications_updates?: boolean;
          notifications_marketing?: boolean;
          theme?: string;
          timezone?: string;
        };
      };
      conversations: {
        Row: {
          id: string;
          user_id: string;
          agent_id: string | null;
          title: string;
          state: string;
          manifest: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          state?: string;
          manifest?: Record<string, unknown>;
        };
        Update: {
          title?: string;
          state?: string;
          manifest?: Record<string, unknown>;
          agent_id?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: string;
          content: string;
        };
        Update: {
          content?: string;
        };
      };
      builds: {
        Row: {
          id: string;
          user_id: string;
          conversation_id: string | null;
          agent_id: string | null;
          manifest: Record<string, unknown>;
          state: string;
          code: string | null;
          workflow: Record<string, unknown> | null;
          nodes: unknown[];
          edges: unknown[];
          version: string;
          logs: unknown[];
          created_at: string;
          updated_at: string;
          completed_at: string | null;
          deployed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          conversation_id?: string;
          manifest: Record<string, unknown>;
          state?: string;
        };
        Update: {
          state?: string;
          code?: string;
          workflow?: Record<string, unknown>;
          nodes?: unknown[];
          edges?: unknown[];
          version?: string;
          logs?: unknown[];
          agent_id?: string;
          completed_at?: string;
          deployed_at?: string;
        };
      };
      oauth_tokens: {
        Row: {
          id: string;
          user_id: string;
          provider: string;
          access_token: string;
          refresh_token: string | null;
          token_type: string;
          scope: string | null;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: string;
          access_token: string;
          refresh_token?: string;
          token_type?: string;
          scope?: string;
          expires_at?: string;
        };
        Update: {
          access_token?: string;
          refresh_token?: string;
          expires_at?: string;
        };
      };
      credentials: {
        Row: {
          id: string;
          user_id: string;
          integration_type: string;
          name: string;
          encrypted_data: string;
          last_used: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          integration_type: string;
          name: string;
          encrypted_data: string;
        };
        Update: {
          name?: string;
          encrypted_data?: string;
          last_used?: string;
        };
      };
      agents: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          manifest: Record<string, unknown>;
          code: string | null;
          workflow: Record<string, unknown> | null;
          nodes: unknown[];
          edges: unknown[];
          status: string;
          version: string;
          created_at: string;
          updated_at: string;
          deployed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          manifest: Record<string, unknown>;
          code?: string | null;
          workflow?: Record<string, unknown> | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          manifest?: Record<string, unknown>;
          code?: string | null;
          workflow?: Record<string, unknown> | null;
          status?: string;
        };
      };
      executions: {
        Row: {
          id: string;
          agent_id: string;
          user_id: string;
          workflow_id: string | null;
          run_id: string | null;
          status: string;
          input: Record<string, unknown>;
          output: Record<string, unknown> | null;
          error: string | null;
          duration_ms: number | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          agent_id: string;
          user_id: string;
          workflow_id?: string | null;
          run_id?: string | null;
          status: string;
          input?: Record<string, unknown>;
        };
        Update: {
          status?: string;
          output?: Record<string, unknown>;
          error?: string | null;
          duration_ms?: number;
          completed_at?: string;
        };
      };
    };
  };
}
