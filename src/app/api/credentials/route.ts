/**
 * Credentials API Routes
 * 
 * GET /api/credentials - List all credentials for authenticated user
 * POST /api/credentials - Create a new credential
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import {
  getUserCredentials,
  createCredential,
  type CredentialInput,
} from "@/lib/services/credential-service";
import { maskApiKey } from "@/lib/utils/crypto";
import { createLogger } from "@/lib/utils/logger";
import type { IntegrationType, CredentialData } from "@/lib/types/agent-schema";

const log = createLogger("credentials-api");

/**
 * Response type for credential list (masked for security)
 */
interface CredentialResponse {
  id: string;
  integrationType: string;
  name: string;
  maskedKey: string;
  lastUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * GET /api/credentials
 * 
 * Returns all credentials for the authenticated user.
 * API keys are masked for security.
 */
export async function GET(request: NextRequest) {
  // Check authentication
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const credentials = await getUserCredentials(auth.userId);
      
      // Map to response format with masked keys
      const response: CredentialResponse[] = credentials.map((cred) => ({
        id: cred.id,
        integrationType: cred.integrationType,
        name: cred.name,
        maskedKey: maskApiKey(cred.encryptedData.substring(0, 20)),
        lastUsed: cred.lastUsed,
        createdAt: cred.createdAt,
        updatedAt: cred.updatedAt,
      }));

      return NextResponse.json({
        success: true,
        credentials: response,
      });
    } catch (error) {
      log.error("Failed to fetch credentials", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch credentials" },
        { status: 500 }
      );
    }
  }

  // Auth not required (dev mode with SKIP_AUTH)
  return NextResponse.json({
    success: true,
    credentials: [],
    message: "Auth skipped in development",
  });
}

/**
 * POST /api/credentials
 * 
 * Creates a new credential for the authenticated user.
 * The credential data is encrypted before storage.
 */
export async function POST(request: NextRequest) {
  // Check authentication
  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      const body = await request.json();
      
      // Validate required fields
      if (!body.integrationType || !body.name || !body.data) {
        return NextResponse.json(
          { 
            success: false, 
            error: "Missing required fields: integrationType, name, data" 
          },
          { status: 400 }
        );
      }

      const input: CredentialInput = {
        integrationType: body.integrationType as IntegrationType,
        name: body.name,
        data: body.data as CredentialData,
      };

      const credential = await createCredential(auth.userId, input);

      log.info("Credential created", {
        userId: auth.userId,
        integrationType: input.integrationType,
        credentialId: credential.id,
      });

      return NextResponse.json({
        success: true,
        credential: {
          id: credential.id,
          integrationType: credential.integrationType,
          name: credential.name,
          createdAt: credential.createdAt,
          updatedAt: credential.updatedAt,
        },
      });
    } catch (error) {
      log.error("Failed to create credential", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { success: false, error: "Failed to create credential" },
        { status: 500 }
      );
    }
  }

  // Auth not required (dev mode with SKIP_AUTH)
  return NextResponse.json(
    { success: false, error: "Cannot create credentials without authentication" },
    { status: 401 }
  );
}

