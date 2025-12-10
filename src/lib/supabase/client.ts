/**
 * Optional Supabase Client
 * 
 * This file provides a stub for Supabase initialization.
 * Supabase is NOT required for Phase 1, but some dependencies may try to use it.
 * 
 * When you're ready to use Supabase, uncomment and configure:
 */

// Uncomment when ready to use Supabase:
// import { createClient } from '@supabase/supabase-js';
// 
// const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
// 
// if (!supabaseUrl || !supabaseAnonKey) {
//   throw new Error('Missing Supabase environment variables');
// }
// 
// export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Stub for Phase 1 (no Supabase needed):
// Return a mock object that satisfies the interface without throwing errors
export const supabase = null as any;

/**
 * Helper to check if Supabase is configured
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key);
}

