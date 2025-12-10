/**
 * Supabase Client Configuration
 * 
 * This file provides a safe Supabase client that doesn't throw errors
 * when environment variables are not set (Phase 1 - Supabase is optional).
 * 
 * IMPORTANT: This file uses a MOCK client for Phase 1.
 * When ready to use Supabase, see the commented code at the bottom.
 */

// Check if Supabase environment variables are set
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Create a mock Supabase client that satisfies the interface
// This prevents errors when Supabase is not configured (Phase 1)
const createMockSupabaseClient = () => ({
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: () => ({ data: { subscription: null }, error: null }),
    signInWithPassword: async () => ({ data: { user: null, session: null }, error: null }),
    signUp: async () => ({ data: { user: null, session: null }, error: null }),
  },
  from: () => ({
    select: () => ({ data: [], error: null }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ data: null, error: null }),
    delete: () => ({ data: null, error: null }),
    upsert: () => ({ data: null, error: null }),
  }),
  storage: {
    from: () => ({
      upload: async () => ({ data: null, error: null }),
      download: async () => ({ data: null, error: null }),
      remove: async () => ({ data: null, error: null }),
      list: async () => ({ data: [], error: null }),
    }),
  },
  rpc: async () => ({ data: null, error: null }),
});

// For Phase 1: Always return mock client (Supabase is optional)
// This is the ACTIVE implementation - it does NOT use createClient
export const supabase = createMockSupabaseClient() as any;

/**
 * Helper to check if Supabase is configured
 */
export function isSupabaseConfigured(): boolean {
  return !!(supabaseUrl && supabaseAnonKey);
}

/* 
 * ============================================================================
 * FUTURE: When ready to use Supabase, replace the mock above with this code:
 * ============================================================================
 * 
 * import { createClient } from '@supabase/supabase-js';
 * 
 * if (!supabaseUrl || !supabaseAnonKey) {
 *   throw new Error('Missing Supabase environment variables');
 * }
 * 
 * export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
 *   auth: {
 *     persistSession: true,
 *     autoRefreshToken: true,
 *   },
 * });
 * 
 * ============================================================================
 */
