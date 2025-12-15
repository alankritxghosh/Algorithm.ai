/**
 * Google Sheets Integration Handler
 * 
 * Handles API calls to Google Sheets API.
 */

import type { CredentialData, IntegrationResult } from "@/lib/types/agent-schema";

/** Cell value types supported by Google Sheets */
export type SheetCellValue = string | number | boolean | null;

export interface SheetsAction {
  action: "readRange" | "writeRange" | "appendRows" | "getSpreadsheet" | "createSheet";
  params: {
    spreadsheetId?: string;
    range?: string;
    values?: SheetCellValue[][];
    sheetName?: string;
    title?: string;
  };
}

const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

/**
 * Execute a Google Sheets API call
 */
export async function executeSheets(
  credentials: CredentialData,
  actionConfig: SheetsAction
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const { action, params } = actionConfig;

  const token = credentials.accessToken;
  if (!token) {
    return {
      success: false,
      error: "Google Sheets access token is required",
    };
  }

  const headers: Record<string, string> = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const spreadsheetId = params.spreadsheetId || credentials.defaultSpreadsheetId;

  try {
    let endpoint: string;
    let method = "GET";
    let body: Record<string, unknown> | undefined;

    switch (action) {
      case "readRange":
        if (!spreadsheetId) {
          return {
            success: false,
            error: "Spreadsheet ID is required",
          };
        }
        if (!params.range) {
          return {
            success: false,
            error: "Range is required (e.g., 'Sheet1!A1:D10')",
          };
        }
        endpoint = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(params.range)}`;
        break;

      case "writeRange":
        if (!spreadsheetId) {
          return {
            success: false,
            error: "Spreadsheet ID is required",
          };
        }
        if (!params.range || !params.values) {
          return {
            success: false,
            error: "Range and values are required for writing",
          };
        }
        
        const writeParams = new URLSearchParams({
          valueInputOption: "USER_ENTERED",
        });
        endpoint = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(params.range)}?${writeParams}`;
        method = "PUT";
        body = {
          range: params.range,
          values: params.values,
        };
        break;

      case "appendRows":
        if (!spreadsheetId) {
          return {
            success: false,
            error: "Spreadsheet ID is required",
          };
        }
        if (!params.range || !params.values) {
          return {
            success: false,
            error: "Range and values are required for appending",
          };
        }
        
        const appendParams = new URLSearchParams({
          valueInputOption: "USER_ENTERED",
          insertDataOption: "INSERT_ROWS",
        });
        endpoint = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(params.range)}:append?${appendParams}`;
        method = "POST";
        body = {
          range: params.range,
          values: params.values,
        };
        break;

      case "getSpreadsheet":
        if (!spreadsheetId) {
          return {
            success: false,
            error: "Spreadsheet ID is required",
          };
        }
        endpoint = `${SHEETS_API_BASE}/${spreadsheetId}`;
        break;

      case "createSheet":
        if (!spreadsheetId) {
          return {
            success: false,
            error: "Spreadsheet ID is required",
          };
        }
        endpoint = `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`;
        method = "POST";
        body = {
          requests: [
            {
              addSheet: {
                properties: {
                  title: params.sheetName || params.title || "New Sheet",
                },
              },
            },
          ],
        };
        break;

      default:
        return {
          success: false,
          error: `Unknown Sheets action: ${action}`,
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
        error: error.error?.message || `Sheets API error: ${response.status}`,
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
      error: error instanceof Error ? error.message : "Sheets request failed",
      metadata: {
        duration: Date.now() - startTime,
        timestamp: new Date(),
      },
    };
  }
}

/**
 * Test Google Sheets connection by accessing a spreadsheet
 */
export async function testSheetsConnection(
  credentials: CredentialData
): Promise<IntegrationResult> {
  const startTime = Date.now();
  const token = credentials.accessToken;

  if (!token) {
    return {
      success: false,
      error: "Google Sheets access token is required",
    };
  }

  // If there's a default spreadsheet, try to access it
  if (credentials.defaultSpreadsheetId) {
    return executeSheets(credentials, {
      action: "getSpreadsheet",
      params: { spreadsheetId: credentials.defaultSpreadsheetId },
    });
  }

  // Otherwise, just verify the token by listing drive files (limited check)
  try {
    const response = await fetch(
      "https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id,name)",
      {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      return {
        success: false,
        error: `Google API error: ${response.status}`,
        metadata: {
          duration: Date.now() - startTime,
          timestamp: new Date(),
        },
      };
    }

    return {
      success: true,
      data: { message: "Connection successful" },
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
