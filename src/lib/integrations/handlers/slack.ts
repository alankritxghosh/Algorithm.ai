/**
 * Slack Integration Handler
 * 
 * Handles API calls to Slack's Web API.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

/** Slack Block Kit block structure */
export interface SlackBlock {
  type: string;
  text?: { type: string; text: string };
  elements?: unknown[];
  [key: string]: unknown;
}

export interface SlackAction {
  action: "sendMessage" | "listChannels" | "getUser" | "uploadFile";
  params: {
    channel?: string;
    text?: string;
    blocks?: SlackBlock[];
    userId?: string;
    filename?: string;
    content?: string;
  };
}

const SLACK_API_BASE = "https://slack.com/api";

/**
 * Execute a Slack API call
 */
export async function executeSlack(
  credentials: CredentialData,
  actionConfig: SlackAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  const token = credentials.accessToken;
  if (!token) {
    return {
      success: false,
      error: "Slack access token is required",
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`,
  };

  try {
    let endpoint: string;
    let body: Record<string, unknown> = {};

    switch (action) {
      case "sendMessage":
        endpoint = `${SLACK_API_BASE}/chat.postMessage`;
        body = {
          channel: params.channel || credentials.defaultChannel,
          text: params.text,
          blocks: params.blocks,
        };
        
        if (!body.channel) {
          return {
            success: false,
            error: "Channel is required for sending messages",
          };
        }
        break;

      case "listChannels":
        endpoint = `${SLACK_API_BASE}/conversations.list`;
        body = {
          types: "public_channel,private_channel",
          limit: 100,
        };
        break;

      case "getUser":
        endpoint = `${SLACK_API_BASE}/users.info`;
        body = {
          user: params.userId,
        };
        
        if (!body.user) {
          return {
            success: false,
            error: "User ID is required",
          };
        }
        break;

      case "uploadFile":
        endpoint = `${SLACK_API_BASE}/files.upload`;
        body = {
          channels: params.channel || credentials.defaultChannel,
          filename: params.filename || "file.txt",
          content: params.content,
        };
        break;

      default:
        return {
          success: false,
          error: `Unknown Slack action: ${action}`,
        };
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!data.ok) {
      return {
        success: false,
        error: data.error || "Slack API error",
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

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
      error: error instanceof Error ? error.message : "Slack request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test Slack connection by fetching auth info
 */
export async function testSlackConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const token = credentials.accessToken;

  if (!token) {
    return {
      success: false,
      error: "Slack access token is required",
    };
  }

  try {
    const response = await fetch(`${SLACK_API_BASE}/auth.test`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
      },
    });

    const data = await response.json();

    return {
      success: data.ok,
      data: data.ok ? { user: data.user, team: data.team } : undefined,
      error: data.ok ? undefined : data.error,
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
