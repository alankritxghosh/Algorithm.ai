/**
 * Server-side Supabase Client - Barrel Export
 * 
 * Re-exports server utilities for cleaner imports in services.
 */

export { 
  createSupabaseServerClient as getSupabaseServer,
  createSupabaseServerClient,
  createSupabaseAdminClient,
  getServerUser,
  getServerSession,
  isAuthenticated,
} from "@/lib/supabase/server";
