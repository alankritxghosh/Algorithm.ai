/**
 * Single Credential API Routes
 * 
 * GET /api/credentials/[id] - Get a single credential (masked)
 * PUT /api/credentials/[id] - Update credential data
 * DELETE /api/credentials/[id] - Delete a credential
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, isAuthRequired } from "@/lib/auth/middleware";
import {
  getCredentialById,
  updateCredential,
  deleteCredential,
  updateCredentialLastUsed,
} from "@/lib/services/credential-service";
import { maskApiKey } from "@/lib/utils/crypto";
import { createLogger } from "@/lib/utils/logger";
import type { CredentialData } from "@/lib/types/agent-schema";

const log = createLogger("credential-api");

/**
 * GET /api/credentials/[id]
 * 
 * Returns a single credential by ID (masked for security).
 */
export async function GET(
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
      const credential = await getCredentialById(auth.userId, id);

      if (!credential) {
        return NextResponse.json(
          { success: false, error: "Credential not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        credential: {
          id: credential.id,
          integrationType: credential.integrationType,
          name: credential.name,
          maskedKey: maskApiKey(credential.encryptedData.substring(0, 20)),
          lastUsed: credential.lastUsed,
          createdAt: credential.createdAt,
          updatedAt: credential.updatedAt,
        },
      });
    } catch (error) {
      log.error("Failed to fetch credential", {
        error: error instanceof Error ? error.message : "Unknown error",
        credentialId: id,
      });
      return NextResponse.json(
        { success: false, error: "Failed to fetch credential" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

/**
 * PUT /api/credentials/[id]
 * 
 * Updates an existing credential's data.
 */
export async function PUT(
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
      const body = await request.json();

      // Validate request body
      if (!body.data) {
        return NextResponse.json(
          { success: false, error: "Missing required field: data" },
          { status: 400 }
        );
      }

      // Check credential exists and belongs to user
      const existing = await getCredentialById(auth.userId, id);
      if (!existing) {
        return NextResponse.json(
          { success: false, error: "Credential not found" },
          { status: 404 }
        );
      }

      const updated = await updateCredential(
        auth.userId,
        id,
        body.data as CredentialData
      );

      if (!updated) {
        return NextResponse.json(
          { success: false, error: "Failed to update credential" },
          { status: 500 }
        );
      }

      log.info("Credential updated", {
        userId: auth.userId,
        credentialId: id,
      });

      return NextResponse.json({
        success: true,
        credential: {
          id: updated.id,
          integrationType: updated.integrationType,
          name: updated.name,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (error) {
      log.error("Failed to update credential", {
        error: error instanceof Error ? error.message : "Unknown error",
        credentialId: id,
      });
      return NextResponse.json(
        { success: false, error: "Failed to update credential" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

/**
 * DELETE /api/credentials/[id]
 * 
 * Deletes a credential by ID.
 */
export async function DELETE(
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
      // Check credential exists and belongs to user
      const existing = await getCredentialById(auth.userId, id);
      if (!existing) {
        return NextResponse.json(
          { success: false, error: "Credential not found" },
          { status: 404 }
        );
      }

      const success = await deleteCredential(auth.userId, id);

      if (!success) {
        return NextResponse.json(
          { success: false, error: "Failed to delete credential" },
          { status: 500 }
        );
      }

      log.info("Credential deleted", {
        userId: auth.userId,
        credentialId: id,
        integrationType: existing.integrationType,
      });

      return NextResponse.json({
        success: true,
        message: "Credential deleted successfully",
      });
    } catch (error) {
      log.error("Failed to delete credential", {
        error: error instanceof Error ? error.message : "Unknown error",
        credentialId: id,
      });
      return NextResponse.json(
        { success: false, error: "Failed to delete credential" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

