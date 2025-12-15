/**
 * URL Validator - SSRF Protection
 * 
 * Validates URLs before making external HTTP requests to prevent
 * Server-Side Request Forgery (SSRF) attacks.
 */

import { createLogger } from "./logger";

const log = createLogger("url-validator");

/**
 * Blocked hosts that should never be accessed
 * Includes localhost, cloud metadata endpoints, and private networks
 */
const BLOCKED_HOSTS = [
  // Localhost variations
  "localhost",
  "127.0.0.1",
  "127.0.0.0",
  "0.0.0.0",
  "0.0.0.0",
  "[::1]",
  "[::0]",
  
  // AWS metadata service
  "169.254.169.254",
  "metadata.aws.internal",
  
  // GCP metadata service
  "metadata.google.internal",
  "metadata.goog",
  
  // Azure metadata service
  "169.254.169.254",
  "metadata.azure.internal",
  
  // DigitalOcean metadata
  "169.254.169.254",
  
  // Kubernetes
  "kubernetes.default.svc",
  "kubernetes.default",
];

/**
 * Blocked hostname patterns (regex)
 */
const BLOCKED_PATTERNS = [
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,      // 10.x.x.x
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,  // 172.16.x.x - 172.31.x.x
  /^192\.168\.\d{1,3}\.\d{1,3}$/,          // 192.168.x.x
  /\.internal$/,                            // *.internal
  /\.local$/,                               // *.local
  /\.localhost$/,                           // *.localhost
  /\.kubernetes\.io$/,                      // *.kubernetes.io
  /^host\.docker\.internal$/,               // Docker host
];

/**
 * Allowed protocols
 */
const ALLOWED_PROTOCOLS = ["https:", "http:"];

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
}

/**
 * Validate that a URL is safe to make external requests to
 */
export function validateExternalUrl(url: string): UrlValidationResult {
  try {
    const parsed = new URL(url);
    
    // Check protocol
    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
      return {
        valid: false,
        error: `Protocol ${parsed.protocol} is not allowed. Use https or http.`,
      };
    }
    
    // For production, prefer HTTPS
    if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
      log.warn("Non-HTTPS URL in production", { url: parsed.hostname });
    }
    
    // Get hostname (lowercase for comparison)
    const hostname = parsed.hostname.toLowerCase();
    
    // Check against blocked hosts
    if (BLOCKED_HOSTS.includes(hostname)) {
      log.warn("Blocked SSRF attempt", { hostname });
      return {
        valid: false,
        error: "This host is not allowed for security reasons.",
      };
    }
    
    // Check against blocked patterns
    for (const pattern of BLOCKED_PATTERNS) {
      if (pattern.test(hostname)) {
        log.warn("Blocked SSRF attempt (pattern match)", { hostname, pattern: pattern.source });
        return {
          valid: false,
          error: "This host is not allowed for security reasons.",
        };
      }
    }
    
    // Check for IP address (block all private IPs)
    if (isPrivateIP(hostname)) {
      log.warn("Blocked private IP", { hostname });
      return {
        valid: false,
        error: "Private IP addresses are not allowed.",
      };
    }
    
    // Check for URL with username/password (potential for SSRF bypass)
    if (parsed.username || parsed.password) {
      return {
        valid: false,
        error: "URLs with credentials are not allowed.",
      };
    }
    
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
    };
  } catch (error) {
    return {
      valid: false,
      error: "Invalid URL format.",
    };
  }
}

/**
 * Check if an IP address is in a private range
 */
function isPrivateIP(ip: string): boolean {
  // IPv4 check
  const ipv4Match = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b, c, d] = ipv4Match.map(Number);
    
    // 10.0.0.0/8
    if (a === 10) return true;
    
    // 172.16.0.0/12
    if (a === 172 && b >= 16 && b <= 31) return true;
    
    // 192.168.0.0/16
    if (a === 192 && b === 168) return true;
    
    // 127.0.0.0/8 (loopback)
    if (a === 127) return true;
    
    // 169.254.0.0/16 (link-local)
    if (a === 169 && b === 254) return true;
    
    // 0.0.0.0
    if (a === 0) return true;
  }
  
  // IPv6 loopback
  if (ip === "::1" || ip === "[::1]") return true;
  
  return false;
}

/**
 * Validate a webhook URL (stricter validation)
 */
export function validateWebhookUrl(url: string): UrlValidationResult {
  const baseResult = validateExternalUrl(url);
  if (!baseResult.valid) {
    return baseResult;
  }
  
  const parsed = new URL(url);
  
  // Webhooks must use HTTPS
  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "Webhook URLs must use HTTPS.",
    };
  }
  
  return baseResult;
}
