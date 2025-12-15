/**
 * Notion Integration Handler
 * 
 * Handles API calls to Notion API.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

export interface NotionAction {
  action: "createPage" | "queryDatabase" | "getPage" | "updatePage" | "searchPages";
  params: {
    pageId?: string;
    databaseId?: string;
    title?: string;
    content?: string;
    properties?: Record<string, unknown>;
    filter?: Record<string, unknown>;
    query?: string;
  };
}

const NOTION_API_BASE = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

/**
 * Execute a Notion API call
 */
export async function executeNotion(
  credentials: CredentialData,
  actionConfig: NotionAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  const token = credentials.apiKey;
  if (!token) {
    return {
      success: false,
      error: "Notion integration token is required",
    };
  }

  const headers: Record<string, string> = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    "Notion-Version": NOTION_VERSION,
  };

  try {
    let endpoint: string;
    let method = "GET";
    let body: Record<string, unknown> | undefined;

    switch (action) {
      case "createPage":
        endpoint = `${NOTION_API_BASE}/pages`;
        method = "POST";
        
        // Create page in database or as child of another page
        if (params.databaseId || credentials.defaultDatabaseId) {
          body = {
            parent: {
              type: "database_id",
              database_id: params.databaseId || credentials.defaultDatabaseId,
            },
            properties: params.properties || {
              Name: {
                title: [{ text: { content: params.title || "Untitled" } }],
              },
            },
          };
        } else if (params.pageId) {
          body = {
            parent: {
              type: "page_id",
              page_id: params.pageId,
            },
            properties: {
              title: {
                title: [{ text: { content: params.title || "Untitled" } }],
              },
            },
          };
        } else {
          return {
            success: false,
            error: "Either databaseId or pageId is required to create a page",
          };
        }

        // Add content blocks if provided
        if (params.content) {
          body.children = [
            {
              object: "block",
              type: "paragraph",
              paragraph: {
                rich_text: [{ type: "text", text: { content: params.content } }],
              },
            },
          ];
        }
        break;

      case "queryDatabase":
        const dbId = params.databaseId || credentials.defaultDatabaseId;
        if (!dbId) {
          return {
            success: false,
            error: "Database ID is required",
          };
        }
        
        endpoint = `${NOTION_API_BASE}/databases/${dbId}/query`;
        method = "POST";
        body = params.filter ? { filter: params.filter } : {};
        break;

      case "getPage":
        if (!params.pageId) {
          return {
            success: false,
            error: "Page ID is required",
          };
        }
        endpoint = `${NOTION_API_BASE}/pages/${params.pageId}`;
        break;

      case "updatePage":
        if (!params.pageId) {
          return {
            success: false,
            error: "Page ID is required",
          };
        }
        endpoint = `${NOTION_API_BASE}/pages/${params.pageId}`;
        method = "PATCH";
        body = {
          properties: params.properties,
        };
        break;

      case "searchPages":
        endpoint = `${NOTION_API_BASE}/search`;
        method = "POST";
        body = {
          query: params.query || "",
          filter: {
            property: "object",
            value: "page",
          },
        };
        break;

      default:
        return {
          success: false,
          error: `Unknown Notion action: ${action}`,
        };
    }

    const response = await fetch(endpoint, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        success: false,
        error: error.message || `Notion API error: ${response.status}`,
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
      error: error instanceof Error ? error.message : "Notion request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test Notion connection by fetching user info
 */
export async function testNotionConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const token = credentials.apiKey;

  if (!token) {
    return {
      success: false,
      error: "Notion integration token is required",
    };
  }

  try {
    const response = await fetch(`${NOTION_API_BASE}/users/me`, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
      },
    });

    if (!response.ok) {
      return {
        success: false,
        error: `Notion API error: ${response.status}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    const data = await response.json();

    return {
      success: true,
      data: { name: data.name, type: data.type },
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
