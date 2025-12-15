/**
 * Credential Service - Supabase Backend
 * 
 * Server-side credential management with Supabase storage.
 * 
 * SECURITY: Uses server-side encryption from temporal-crypto.ts which uses:
 * - AES-256-GCM with proper key derivation (scrypt)
 * - Environment-based encryption keys (TEMPORAL_ENCRYPTION_KEY)
 * - NOT the browser-based crypto.ts which uses localStorage keys
 */

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptForTemporal, decryptFromTemporal } from "@/lib/utils/temporal-crypto";
import { createLogger } from "@/lib/utils/logger";
import type { CredentialData, IntegrationType } from "@/lib/types/agent-schema";

const log = createLogger("credential-service");

export interface StoredCredential {
  id: string;
  userId: string;
  integrationType: string;
  name: string;
  encryptedData: string;
  lastUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CredentialInput {
  integrationType: IntegrationType;
  name: string;
  data: CredentialData;
}

/**
 * Encrypt credential data for server-side storage
 * Uses proper server-side encryption with environment-based keys
 */
function encryptCredentialData(data: CredentialData): string {
  return encryptForTemporal(data);
}

/**
 * Decrypt credential data from server-side storage
 * Uses proper server-side decryption with environment-based keys
 */
function decryptCredentialData(encryptedData: string): CredentialData {
  return decryptFromTemporal(encryptedData) as CredentialData;
}

/**
 * Create a new credential for the authenticated user
 */
export async function createCredential(
  userId: string,
  input: CredentialInput
): Promise<StoredCredential> {
  const supabase = await createSupabaseServerClient();
  
  // Encrypt the credential data using server-side encryption
  const encryptedData = encryptCredentialData(input.data);
  
  const { data, error } = await supabase
    .from("credentials")
    .insert({
      user_id: userId,
      integration_type: input.integrationType,
      name: input.name,
      encrypted_data: encryptedData,
    })
    .select()
    .single();
  
  if (error) {
    log.error("Failed to create credential", { error: error.message });
    throw new Error(`Failed to create credential: ${error.message}`);
  }
  
  return mapDbToCredential(data);
}

/**
 * Get all credentials for the authenticated user
 */
export async function getUserCredentials(userId: string): Promise<StoredCredential[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("credentials")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  
  if (error) {
    log.error("Failed to fetch credentials", { error: error.message });
    throw new Error(`Failed to fetch credentials: ${error.message}`);
  }
  
  return (data || []).map(mapDbToCredential);
}

/**
 * Get a specific credential by ID
 */
export async function getCredentialById(
  userId: string,
  credentialId: string
): Promise<StoredCredential | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("credentials")
    .select()
    .eq("id", credentialId)
    .eq("user_id", userId)
    .single();
  
  if (error) {
    if (error.code === "PGRST116") return null; // Not found
    log.error("Failed to fetch credential", { error: error.message });
    throw new Error(`Failed to fetch credential: ${error.message}`);
  }
  
  return data ? mapDbToCredential(data) : null;
}

/**
 * Get decrypted credential data
 */
export async function getDecryptedCredential(
  userId: string,
  credentialId: string
): Promise<CredentialData | null> {
  const credential = await getCredentialById(userId, credentialId);
  
  if (!credential) return null;
  
  try {
    return decryptCredentialData(credential.encryptedData);
  } catch (error) {
    log.error("Failed to decrypt credential", { 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
    return null;
  }
}

/**
 * Update credential data
 */
export async function updateCredential(
  userId: string,
  credentialId: string,
  data: CredentialData
): Promise<StoredCredential | null> {
  const supabase = await createSupabaseServerClient();
  
  const encryptedData = encryptCredentialData(data);
  
  const { data: updated, error } = await supabase
    .from("credentials")
    .update({
      encrypted_data: encryptedData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", credentialId)
    .eq("user_id", userId)
    .select()
    .single();
  
  if (error) {
    log.error("Failed to update credential", { error: error.message });
    throw new Error(`Failed to update credential: ${error.message}`);
  }
  
  return updated ? mapDbToCredential(updated) : null;
}

/**
 * Delete a credential
 */
export async function deleteCredential(
  userId: string,
  credentialId: string
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase
    .from("credentials")
    .delete()
    .eq("id", credentialId)
    .eq("user_id", userId);
  
  if (error) {
    log.error("Failed to delete credential", { error: error.message });
    return false;
  }
  
  return true;
}

/**
 * Update last used timestamp
 */
export async function updateCredentialLastUsed(
  userId: string,
  credentialId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  
  await supabase
    .from("credentials")
    .update({ last_used: new Date().toISOString() })
    .eq("id", credentialId)
    .eq("user_id", userId);
}

/**
 * Get credentials by integration type
 */
export async function getCredentialsByType(
  userId: string,
  integrationType: IntegrationType
): Promise<StoredCredential[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("credentials")
    .select()
    .eq("user_id", userId)
    .eq("integration_type", integrationType)
    .order("created_at", { ascending: false });
  
  if (error) {
    log.error("Failed to fetch credentials by type", { error: error.message });
    throw new Error(`Failed to fetch credentials: ${error.message}`);
  }
  
  return (data || []).map(mapDbToCredential);
}

/**
 * Map database row to StoredCredential
 */
function mapDbToCredential(row: Record<string, unknown>): StoredCredential {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    integrationType: row.integration_type as string,
    name: row.name as string,
    encryptedData: row.encrypted_data as string,
    lastUsed: row.last_used as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}
