/**
 * Production-grade encryption utilities using Web Crypto API
 * 
 * Uses AES-256-GCM for encryption with PBKDF2 key derivation.
 * All operations are async and use the native Web Crypto API.
 */

const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 256;
const STORAGE_KEY_NAME = "credential-encryption-key";

/**
 * Generates a random salt for key derivation
 */
function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}

/**
 * Generates a random IV for encryption
 */
function generateIV(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(IV_LENGTH));
}

/**
 * Converts ArrayBuffer to base64 string
 */
function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Converts base64 string to Uint8Array
 */
function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Derives an encryption key from a password using PBKDF2
 */
export async function deriveKey(
  password: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);

  // Import password as key material
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    passwordBuffer,
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  // Derive the actual encryption key
  // Use salt.buffer with byte offset to ensure proper ArrayBuffer type
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts data using AES-256-GCM
 * Returns a base64 encoded string containing: salt + iv + ciphertext
 */
export async function encrypt(
  data: string,
  password: string
): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);

  const salt = generateSalt();
  const iv = generateIV();
  const key = await deriveKey(password, salt);

  // Use iv.buffer with proper byte offset for ArrayBuffer compatibility
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer },
    key,
    dataBuffer
  );

  // Combine salt + iv + ciphertext
  const combined = new Uint8Array(
    salt.length + iv.length + ciphertext.byteLength
  );
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(ciphertext), salt.length + iv.length);

  return bufferToBase64(combined.buffer);
}

/**
 * Decrypts data that was encrypted with encrypt()
 */
export async function decrypt(
  encryptedData: string,
  password: string
): Promise<string> {
  const combined = base64ToBuffer(encryptedData);

  // Extract salt, iv, and ciphertext
  const salt = combined.slice(0, SALT_LENGTH);
  const iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const ciphertext = combined.slice(SALT_LENGTH + IV_LENGTH);

  const key = await deriveKey(password, salt);

  // Use iv.buffer with proper byte offset for ArrayBuffer compatibility
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer },
    key,
    ciphertext
  );

  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Generates a random storage key and saves it to localStorage
 * This provides encryption without requiring a user password
 */
export function generateStorageKey(): string {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const key = bufferToBase64(randomBytes.buffer);
  
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_NAME, key);
  }
  
  return key;
}

/**
 * Gets the stored encryption key, or generates a new one
 */
export function getStorageKey(): string {
  if (typeof window === "undefined") {
    // Server-side: return a placeholder (credentials should not be accessed server-side)
    return "server-side-placeholder";
  }

  let key = localStorage.getItem(STORAGE_KEY_NAME);
  if (!key) {
    key = generateStorageKey();
  }
  return key;
}

/**
 * Checks if encryption key exists in storage
 */
export function hasStorageKey(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY_NAME) !== null;
}

/**
 * Clears the stored encryption key (will make all credentials unrecoverable!)
 */
export function clearStorageKey(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEY_NAME);
  }
}

/**
 * Encrypts credential data using the auto-generated storage key
 */
export async function encryptCredential(data: Record<string, any>): Promise<string> {
  const key = getStorageKey();
  const jsonData = JSON.stringify(data);
  return encrypt(jsonData, key);
}

/**
 * Decrypts credential data using the auto-generated storage key
 */
export async function decryptCredential(encryptedData: string): Promise<Record<string, any>> {
  const key = getStorageKey();
  const jsonData = await decrypt(encryptedData, key);
  return JSON.parse(jsonData);
}

/**
 * Masks an API key for display (shows only last 4 characters)
 */
export function maskApiKey(apiKey: string): string {
  if (!apiKey || apiKey.length < 8) {
    return "••••••••";
  }
  const lastFour = apiKey.slice(-4);
  return `••••••••${lastFour}`;
}
