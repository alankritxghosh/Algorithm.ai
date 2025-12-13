/**
 * Gmail Integration Handler
 * 
 * Handles API calls to Gmail API.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

export interface GmailAction {
  action: "sendEmail" | "listMessages" | "getMessage" | "searchMessages";
  params: {
    to?: string;
    subject?: string;
    body?: string;
    isHtml?: boolean;
    messageId?: string;
    query?: string;
    maxResults?: number;
  };
}

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1";

/**
 * Encode email to base64url format required by Gmail API
 */
function encodeEmail(to: string, subject: string, body: string, isHtml: boolean): string {
  const contentType = isHtml ? "text/html" : "text/plain";
  const email = [
    `To: ${to}`,
    `Subject: ${subject}`,
    `Content-Type: ${contentType}; charset=utf-8`,
    "",
    body,
  ].join("\r\n");

  // Base64url encode
  const base64 = btoa(unescape(encodeURIComponent(email)));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Execute a Gmail API call
 */
export async function executeGmail(
  credentials: CredentialData,
  actionConfig: GmailAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  const token = credentials.accessToken;
  if (!token) {
    return {
      success: false,
      error: "Gmail access token is required",
    };
  }

  const headers: Record<string, string> = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  try {
    let endpoint: string;
    let method = "GET";
    let body: string | undefined;

    switch (action) {
      case "sendEmail":
        if (!params.to || !params.subject || !params.body) {
          return {
            success: false,
            error: "To, subject, and body are required for sending emails",
          };
        }
        
        endpoint = `${GMAIL_API_BASE}/users/me/messages/send`;
        method = "POST";
        body = JSON.stringify({
          raw: encodeEmail(params.to, params.subject, params.body, params.isHtml || false),
        });
        break;

      case "listMessages":
        const listParams = new URLSearchParams({
          maxResults: String(params.maxResults || 10),
        });
        if (params.query) {
          listParams.set("q", params.query);
        }
        endpoint = `${GMAIL_API_BASE}/users/me/messages?${listParams}`;
        break;

      case "getMessage":
        if (!params.messageId) {
          return {
            success: false,
            error: "Message ID is required",
          };
        }
        endpoint = `${GMAIL_API_BASE}/users/me/messages/${params.messageId}`;
        break;

      case "searchMessages":
        if (!params.query) {
          return {
            success: false,
            error: "Search query is required",
          };
        }
        const searchParams = new URLSearchParams({
          q: params.query,
          maxResults: String(params.maxResults || 10),
        });
        endpoint = `${GMAIL_API_BASE}/users/me/messages?${searchParams}`;
        break;

      default:
        return {
          success: false,
          error: `Unknown Gmail action: ${action}`,
        };
    }

    const response = await fetch(endpoint, {
      method,
      headers,
      body,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        success: false,
        error: error.error?.message || `Gmail API error: ${response.status}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    const data = await response.json();

    return {
      success: true,
      data,
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gmail request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test Gmail connection by fetching profile
 */
export async function testGmailConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const token = credentials.accessToken;

  if (!token) {
    return {
      success: false,
      error: "Gmail access token is required",
    };
  }

  try {
    const response = await fetch(`${GMAIL_API_BASE}/users/me/profile`, {
      headers: {
        "Authorization": `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return {
        success: false,
        error: `Gmail API error: ${response.status}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    const data = await response.json();

    return {
      success: true,
      data: { email: data.emailAddress },
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Connection test failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}
