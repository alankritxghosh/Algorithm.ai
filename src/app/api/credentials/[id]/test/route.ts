/**
 * Credential Test API Route
 * 
 * POST /api/credentials/[id]/test - Test connection using stored credential
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import {
  getCredentialById,
  getDecryptedCredential,
  updateCredentialLastUsed,
} from "@/lib/services/credential-service";
import { testIntegrationConnection } from "@/lib/integrations/executor";
import { createLogger } from "@/lib/utils/logger";
import type { IntegrationType } from "@/lib/types/agent-schema";

const log = createLogger("credential-test-api");

/**
 * POST /api/credentials/[id]/test
 * 
 * Tests the connection for a stored credential.
 * Decrypts the credential, tests the integration, and updates lastUsed on success.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (isAuthRequired()) {
    const auth = await getAuthUser();
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    try {
      // Get the credential metadata
      const credential = await getCredentialById(auth.userId, id);
      if (!credential) {
        return NextResponse.json(
          { success: false, error: "Credential not found" },
          { status: 404 }
        );
      }

      // Decrypt the credential data
      const decryptedData = await getDecryptedCredential(auth.userId, id);
      if (!decryptedData) {
        return NextResponse.json(
          { success: false, error: "Failed to decrypt credential" },
          { status: 500 }
        );
      }

      log.info("Testing credential connection", {
        userId: auth.userId,
        credentialId: id,
        integrationType: credential.integrationType,
      });

      // Test the connection
      const startTime = Date.now();
      const result = await testIntegrationConnection(
        credential.integrationType as IntegrationType,
        decryptedData
      );
      const duration = Date.now() - startTime;

      if (result.success) {
        // Update last used timestamp on successful test
        await updateCredentialLastUsed(auth.userId, id);

        log.info("Credential test successful", {
          credentialId: id,
          integrationType: credential.integrationType,
          duration,
        });

        return NextResponse.json({
          success: true,
          message: "Connection successful",
          duration,
          integrationType: credential.integrationType,
        });
      } else {
        log.warn("Credential test failed", {
          credentialId: id,
          integrationType: credential.integrationType,
          error: result.error,
          duration,
        });

        return NextResponse.json({
          success: false,
          error: result.error || "Connection test failed",
          duration,
          integrationType: credential.integrationType,
        });
      }
    } catch (error) {
      log.error("Credential test error", {
        error: error instanceof Error ? error.message : "Unknown error",
        credentialId: id,
      });

      return NextResponse.json(
        { 
          success: false, 
          error: error instanceof Error ? error.message : "Test failed" 
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

