/**
 * Temporal Crypto Utilities
 * 
 * Encrypts credentials before passing to Temporal activities.
 * Uses server-side encryption key (not client-side localStorage).
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";
import { createLogger } from "./logger";

const log = createLogger("temporal-crypto");

// AES-256-GCM configuration
const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16; // 128 bits for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits
const SALT_LENGTH = 32;

/**
 * Get the encryption key from environment
 * Falls back to a derived key from SUPABASE_SERVICE_ROLE_KEY in development
 */
function getEncryptionKey(): Buffer {
  const envKey = process.env.TEMPORAL_ENCRYPTION_KEY;
  
  if (envKey && envKey.length >= 32) {
    // Use provided key (should be base64 encoded)
    if (envKey.length === 44) {
      // Looks like base64
      return Buffer.from(envKey, "base64");
    }
    return Buffer.from(envKey.slice(0, 32), "utf8");
  }
  
  // In development, derive from service key
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey) {
    log.warn("Using derived encryption key - set TEMPORAL_ENCRYPTION_KEY in production");
    const salt = Buffer.from("algorithm-ai-temporal-v1", "utf8");
    return scryptSync(serviceKey, salt, KEY_LENGTH);
  }
  
  throw new Error(
    "No encryption key available. Set TEMPORAL_ENCRYPTION_KEY in environment variables."
  );
}

/**
 * Encrypt data for Temporal activities
 * Returns base64-encoded encrypted string
 */
export function encryptForTemporal(data: object): string {
  try {
    const key = getEncryptionKey();
    const iv = randomBytes(IV_LENGTH);
    const salt = randomBytes(SALT_LENGTH);
    
    // Derive key from master key + salt for additional security
    const derivedKey = scryptSync(key, salt, KEY_LENGTH);
    
    const cipher = createCipheriv(ALGORITHM, derivedKey, iv);
    const plaintext = JSON.stringify(data);
    
    const encrypted = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);
    
    const authTag = cipher.getAuthTag();
    
    // Format: salt + iv + authTag + encrypted
    const combined = Buffer.concat([salt, iv, authTag, encrypted]);
    
    return combined.toString("base64");
  } catch (error) {
    log.error("Failed to encrypt for Temporal", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw new Error("Failed to encrypt credentials for Temporal");
  }
}

/**
 * Decrypt data from Temporal activities
 * Takes base64-encoded encrypted string
 */
export function decryptFromTemporal(encryptedBase64: string): object {
  try {
    const key = getEncryptionKey();
    const combined = Buffer.from(encryptedBase64, "base64");
    
    // Extract components
    const salt = combined.subarray(0, SALT_LENGTH);
    const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const authTag = combined.subarray(
      SALT_LENGTH + IV_LENGTH,
      SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH
    );
    const encrypted = combined.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
    
    // Derive key from master key + salt
    const derivedKey = scryptSync(key, salt, KEY_LENGTH);
    
    const decipher = createDecipheriv(ALGORITHM, derivedKey, iv);
    decipher.setAuthTag(authTag);
    
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    
    return JSON.parse(decrypted.toString("utf8"));
  } catch (error) {
    log.error("Failed to decrypt from Temporal", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw new Error("Failed to decrypt credentials from Temporal");
  }
}

/**
 * Check if credentials are encrypted (base64 encoded)
 */
export function isEncrypted(data: unknown): boolean {
  if (typeof data !== "string") return false;
  
  // Check if it's a valid base64 string of expected length
  const base64Regex = /^[A-Za-z0-9+/]+=*$/;
  if (!base64Regex.test(data)) return false;
  
  try {
    const decoded = Buffer.from(data, "base64");
    // Minimum size: salt + iv + authTag + at least 1 byte of data
    return decoded.length >= SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH + 1;
  } catch {
    return false;
  }
}

/**
 * Safely handle credentials - encrypt if not already encrypted
 */
export function ensureEncrypted(credentials: object): string {
  // If it's a string that looks encrypted, return as-is
  if (typeof credentials === "string" && isEncrypted(credentials)) {
    return credentials;
  }
  
  // Otherwise encrypt it
  return encryptForTemporal(credentials);
}
