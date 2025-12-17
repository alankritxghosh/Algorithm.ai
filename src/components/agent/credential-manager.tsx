"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Key,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  X,
  ChevronRight,
} from "lucide-react";
import { useCredentialStore } from "@/lib/store/credential-store";
import {
  INTEGRATION_REGISTRY,
  getIntegrationsByCategory,
  validateCredentialData,
} from "@/lib/integrations/registry";
import { testIntegrationConnection } from "@/lib/integrations/executor";
import { maskApiKey } from "@/lib/utils/crypto";
import { IntegrationIcon, ConnectionTestButton } from "./integration-badge";
import type {
  AgentBuild,
  IntegrationType,
  IntegrationCredential,
  CredentialData,
  IntegrationDefinition,
} from "@/lib/types/agent-schema";

interface CredentialManagerProps {
  agent: AgentBuild;
}

type ViewState = "list" | "add" | "edit";

/**
 * Credential Manager Component
 * 
 * Full-page component for managing integration credentials
 */
export function CredentialManager({ agent }: CredentialManagerProps) {
  const [viewState, setViewState] = useState<ViewState>("list");
  const [selectedType, setSelectedType] = useState<IntegrationType | null>(null);
  const [editingCredential, setEditingCredential] = useState<IntegrationCredential | null>(null);

  const credentials = useCredentialStore((state) => state.credentials);
  const isLoading = useCredentialStore((state) => state.isLoading);
  const hasFetched = useCredentialStore((state) => state.hasFetched);
  const fetchCredentials = useCredentialStore((state) => state.fetchCredentials);
  const agentIntegrations = agent.manifest?.integrations || [];

  // Fetch credentials from server on mount
  useEffect(() => {
    if (!hasFetched) {
      fetchCredentials();
    }
  }, [hasFetched, fetchCredentials]);

  // Check which integrations are configured
  const configuredTypes = new Set(credentials.map((c) => c.type));
  const missingIntegrations = agentIntegrations.filter((name) => {
    const type = name.toLowerCase().replace(/\s+/g, "_") as IntegrationType;
    return !configuredTypes.has(type);
  });

  const handleAddNew = (type: IntegrationType) => {
    setSelectedType(type);
    setEditingCredential(null);
    setViewState("add");
  };

  const handleEdit = (credential: IntegrationCredential) => {
    setEditingCredential(credential);
    setSelectedType(credential.type);
    setViewState("edit");
  };

  const handleBack = () => {
    setViewState("list");
    setSelectedType(null);
    setEditingCredential(null);
  };

  if (viewState === "add" && selectedType) {
    return (
      <CredentialForm
        type={selectedType}
        agentId={agent.id}
        onBack={handleBack}
        onSave={handleBack}
      />
    );
  }

  if (viewState === "edit" && editingCredential) {
    return (
      <CredentialForm
        type={editingCredential.type}
        agentId={agent.id}
        existingCredential={editingCredential}
        onBack={handleBack}
        onSave={handleBack}
      />
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-semibold text-zinc-100">Integrations</h2>
          <p className="text-zinc-400 mt-1">
            Connect your agent to external services by adding API credentials.
          </p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
            <span className="ml-2 text-zinc-400">Loading credentials...</span>
          </div>
        )}

        {/* Missing Integrations Warning */}
        {missingIntegrations.length > 0 && (
          <Card className="bg-yellow-950/20 border-yellow-800 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-yellow-500 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-yellow-400">
                  Missing Credentials
                </p>
                <p className="text-sm text-zinc-400 mt-1">
                  This agent requires credentials for:{" "}
                  {missingIntegrations.join(", ")}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Existing Credentials */}
        {credentials.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-lg font-medium text-zinc-200">Your Credentials</h3>
            <div className="grid gap-3">
              {credentials.map((credential) => (
                <CredentialCard
                  key={credential.id}
                  credential={credential}
                  onEdit={() => handleEdit(credential)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Add New Credentials */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-zinc-200">Add Integration</h3>
          
          {Object.entries(getIntegrationsByCategory()).map(([category, integrations]) => (
            <div key={category} className="space-y-2">
              <p className="text-sm text-zinc-500 uppercase tracking-wider">
                {category}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {integrations.map((definition) => (
                  <IntegrationCard
                    key={definition.type}
                    definition={definition}
                    isConfigured={configuredTypes.has(definition.type)}
                    onSelect={() => handleAddNew(definition.type)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface CredentialCardProps {
  credential: IntegrationCredential;
  onEdit: () => void;
}

function CredentialCard({ credential, onEdit }: CredentialCardProps) {
  const deleteCredential = useCredentialStore((state) => state.deleteCredential);
  const [isDeleting, setIsDeleting] = useState(false);

  const definition = INTEGRATION_REGISTRY[credential.type];

  // Display the masked key from the credential (already masked from server)
  const masked = credential.encryptedData || "••••••••";

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this credential? This cannot be undone.")) {
      setIsDeleting(true);
      try {
        await deleteCredential(credential.id);
      } catch (error) {
        console.error("Failed to delete credential:", error);
      } finally {
        setIsDeleting(false);
      }
    }
  };

  return (
    <Card className="bg-zinc-900 border-zinc-800 p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <IntegrationIcon type={credential.type} className="h-10 w-10" />
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-medium text-zinc-100">{credential.name}</h4>
              <Badge variant="outline" className="border-green-600 text-green-500">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Active
              </Badge>
            </div>
            <p className="text-sm text-zinc-500">{definition?.name || credential.type}</p>
            <p className="text-xs text-zinc-600 font-mono mt-1">{masked}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ConnectionTestButton
            type={credential.type}
            credentialId={credential.id}
          />
          <Button variant="ghost" size="icon" onClick={onEdit}>
            <Key className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            disabled={isDeleting}
            className="text-red-500 hover:text-red-400 hover:bg-red-950/50"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {credential.lastUsed && (
        <p className="text-xs text-zinc-600 mt-3">
          Last used: {new Date(credential.lastUsed).toLocaleDateString()}
        </p>
      )}
    </Card>
  );
}

interface IntegrationCardProps {
  definition: IntegrationDefinition;
  isConfigured: boolean;
  onSelect: () => void;
}

function IntegrationCard({ definition, isConfigured, onSelect }: IntegrationCardProps) {
  return (
    <Card
      className={`
        bg-zinc-900 border-zinc-800 p-4 cursor-pointer transition-all
        hover:border-zinc-700 hover:bg-zinc-800/50
        ${isConfigured ? "opacity-60" : ""}
      `}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <IntegrationIcon type={definition.type} className="h-8 w-8" />
          <div>
            <h4 className="font-medium text-zinc-100">{definition.name}</h4>
            <p className="text-xs text-zinc-500 line-clamp-1">
              {definition.description}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-zinc-500" />
      </div>
      {isConfigured && (
        <Badge
          variant="outline"
          className="mt-2 border-green-600 text-green-500"
        >
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Configured
        </Badge>
      )}
    </Card>
  );
}

interface CredentialFormProps {
  type: IntegrationType;
  agentId: string;
  existingCredential?: IntegrationCredential;
  onBack: () => void;
  onSave: () => void;
}

function CredentialForm({
  type,
  agentId,
  existingCredential,
  onBack,
  onSave,
}: CredentialFormProps) {
  const addCredential = useCredentialStore((state) => state.addCredential);
  const updateCredential = useCredentialStore((state) => state.updateCredential);
  const bindToNode = useCredentialStore((state) => state.bindToNode);

  const [name, setName] = useState(existingCredential?.name || "");
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const definition = INTEGRATION_REGISTRY[type];
  const allFields = [
    ...definition.requiredFields,
    ...(definition.optionalFields || []),
  ];

  // Note: For security, existing credentials are not pre-filled.
  // User must re-enter credential data when editing.

  const handleFieldChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setErrors([]);
    setTestResult(null);
  };

  const togglePasswordVisibility = (key: string) => {
    setShowPasswords((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTest = async () => {
    const validation = validateCredentialData(type, formData);
    if (!validation.valid) {
      setErrors(validation.missing);
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      const result = await testIntegrationConnection(type, formData as CredentialData);
      setTestResult({
        success: result.success,
        message: result.success
          ? "Connection successful!"
          : result.error || "Connection failed",
      });
    } catch (error) {
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : "Test failed",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async () => {
    const validation = validateCredentialData(type, formData);
    if (!validation.valid) {
      setErrors(validation.missing);
      return;
    }

    if (!name.trim()) {
      setErrors(["Credential name is required"]);
      return;
    }

    setIsSaving(true);

    try {
      if (existingCredential) {
        await updateCredential(existingCredential.id, formData as CredentialData);
      } else {
        const credentialId = await addCredential(type, name, formData as CredentialData);
        
        // Auto-bind to integration nodes in the agent
        // Find nodes that use this integration type
        // This is a simplified binding - in practice you might want more granular control
      }

      onSave();
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "Failed to save"]);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <X className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <IntegrationIcon type={type} className="h-10 w-10" />
            <div>
              <h2 className="text-xl font-semibold text-zinc-100">
                {existingCredential ? "Edit" : "Add"} {definition.name}
              </h2>
              <p className="text-sm text-zinc-400">{definition.description}</p>
            </div>
          </div>
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <Card className="bg-red-950/20 border-red-800 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-400">
                  Please fix the following:
                </p>
                <ul className="text-sm text-zinc-400 mt-1 list-disc list-inside">
                  {errors.map((error, i) => (
                    <li key={i}>{error}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        )}

        {/* Test Result */}
        {testResult && (
          <Card
            className={`p-4 ${
              testResult.success
                ? "bg-green-950/20 border-green-800"
                : "bg-red-950/20 border-red-800"
            }`}
          >
            <div className="flex items-center gap-3">
              {testResult.success ? (
                <CheckCircle2 className="h-5 w-5 text-green-500" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-500" />
              )}
              <p
                className={`text-sm ${
                  testResult.success ? "text-green-400" : "text-red-400"
                }`}
              >
                {testResult.message}
              </p>
            </div>
          </Card>
        )}

        {/* Form */}
        <Card className="bg-zinc-900 border-zinc-800 p-6 space-y-4">
          {/* Credential Name */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Credential Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`My ${definition.name} Account`}
              className="bg-zinc-950 border-zinc-800"
            />
            <p className="text-xs text-zinc-500">
              A friendly name to identify this credential
            </p>
          </div>

          {/* Required Fields */}
          {definition.requiredFields.length > 0 && (
            <div className="space-y-4">
              <p className="text-sm font-medium text-zinc-400 uppercase tracking-wider">
                Required
              </p>
              {definition.requiredFields.map((field) => (
                <div key={field.key} className="space-y-2">
                  <label className="text-sm font-medium text-zinc-300">
                    {field.label}
                  </label>
                  <div className="relative">
                    {field.type === "select" ? (
                      <select
                        value={formData[field.key] || ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100"
                      >
                        <option value="">Select...</option>
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type={
                          field.type === "password" && !showPasswords[field.key]
                            ? "password"
                            : "text"
                        }
                        value={formData[field.key] || ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        placeholder={field.placeholder}
                        className="bg-zinc-950 border-zinc-800 pr-10"
                      />
                    )}
                    {field.type === "password" && (
                      <button
                        type="button"
                        onClick={() => togglePasswordVisibility(field.key)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                      >
                        {showPasswords[field.key] ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Optional Fields */}
          {definition.optionalFields && definition.optionalFields.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-zinc-800">
              <p className="text-sm font-medium text-zinc-400 uppercase tracking-wider">
                Optional
              </p>
              {definition.optionalFields.map((field) => (
                <div key={field.key} className="space-y-2">
                  <label className="text-sm font-medium text-zinc-300">
                    {field.label}
                  </label>
                  <div className="relative">
                    {field.type === "select" ? (
                      <select
                        value={formData[field.key] || ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100"
                      >
                        <option value="">Select...</option>
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type={
                          field.type === "password" && !showPasswords[field.key]
                            ? "password"
                            : "text"
                        }
                        value={formData[field.key] || ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        placeholder={field.placeholder}
                        className="bg-zinc-950 border-zinc-800 pr-10"
                      />
                    )}
                    {field.type === "password" && (
                      <button
                        type="button"
                        onClick={() => togglePasswordVisibility(field.key)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                      >
                        {showPasswords[field.key] ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Documentation Link */}
          {definition.docsUrl && (
            <a
              href={definition.docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              View {definition.name} documentation
            </a>
          )}
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={handleTest} disabled={isTesting}>
            {isTesting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Testing...
              </>
            ) : (
              "Test Connection"
            )}
          </Button>

          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={onBack}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : existingCredential ? (
                "Update Credential"
              ) : (
                "Save Credential"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
