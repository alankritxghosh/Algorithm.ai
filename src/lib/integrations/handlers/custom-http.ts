/**
 * Custom HTTP Integration Handler
 * 
 * Handles generic HTTP/REST API calls with configurable authentication.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";
import { validateExternalUrl } from "@/lib/utils/url-validator";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("custom-http-handler");

export interface CustomHttpAction {
  action: "request";
  params: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    path?: string;
    headers?: Record<string, string>;
    body?: unknown;
    queryParams?: Record<string, string>;
  };
}

/**
 * Execute a custom HTTP request
 */
export async function executeCustomHttp(
  credentials: CredentialData,
  actionConfig: CustomHttpAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { params } = actionConfig;

  if (!credentials.baseUrl) {
    return {
      success: false,
      error: "Base URL is required for custom HTTP requests",
    };
  }

  try {
    // Build the URL
    let url = credentials.baseUrl;
    if (params.path) {
      // Ensure proper URL joining
      url = url.endsWith("/") ? url.slice(0, -1) : url;
      const path = params.path.startsWith("/") ? params.path : `/${params.path}`;
      url = `${url}${path}`;
    }

    // Add query parameters
    if (params.queryParams && Object.keys(params.queryParams).length > 0) {
      const searchParams = new URLSearchParams(params.queryParams);
      url = `${url}?${searchParams}`;
    }

    // SSRF Protection: Validate the URL before making the request
    const urlValidation = validateExternalUrl(url);
    if (!urlValidation.valid) {
      log.warn("Blocked SSRF attempt in custom HTTP handler", { url, error: urlValidation.error });
      return {
        success: false,
        error: `URL validation failed: ${urlValidation.error}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    // Build headers
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...params.headers,
    };

    // Add authentication if configured
    if (credentials.apiKey) {
      const headerName = credentials.headerName || "Authorization";
      const prefix = credentials.headerPrefix || "Bearer";
      
      if (prefix) {
        headers[headerName] = `${prefix} ${credentials.apiKey}`;
      } else {
        headers[headerName] = credentials.apiKey;
      }
    }

    // Prepare request options
    const method = params.method || "GET";
    const fetchOptions: RequestInit = {
      method,
      headers,
    };

    // Add body for non-GET requests
    if (params.body && method !== "GET") {
      fetchOptions.body = typeof params.body === "string"
        ? params.body
        : JSON.stringify(params.body);
    }

    const response = await fetch(url, fetchOptions);

    // Try to parse response as JSON, fall back to text
    let data: any;
    const contentType = response.headers.get("content-type");
    
    if (contentType?.includes("application/json")) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      return {
        success: false,
        error: typeof data === "string" 
          ? data 
          : data.message || data.error || `HTTP error: ${response.status}`,
        data: { statusCode: response.status, body: data },
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    return {
      success: true,
      data: {
        statusCode: response.status,
        body: data,
        headers: Object.fromEntries(response.headers.entries()),
      },
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "HTTP request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test custom HTTP connection by making a simple request to the base URL
 */
export async function testCustomHttpConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  return executeCustomHttp(credentials, {
    action: "request",
    params: {
      method: "GET",
    },
  });
}
