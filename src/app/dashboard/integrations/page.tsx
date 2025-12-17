"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useCredentialStore } from "@/lib/store/credential-store";
import {
  INTEGRATION_REGISTRY,
  getIntegrationsByCategory,
  validateCredentialData,
} from "@/lib/integrations/registry";
import { IntegrationIcon, ConnectionTestButton } from "@/components/agent/integration-badge";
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
  Search,
  Sparkles,
  Zap,
  Shield,
} from "lucide-react";
import type {
  IntegrationType,
  IntegrationCredential,
  CredentialData,
  IntegrationDefinition,
} from "@/lib/types/agent-schema";

type ViewState = "list" | "add" | "edit";

interface OAuthConnection {
  provider: string;
  connected: boolean;
  scope: string | null;
  expires_at: string | null;
  connected_at: string;
}

// OAuth providers configuration
const OAUTH_PROVIDERS = [
  {
    id: "google",
    name: "Google",
    description: "Gmail, Google Sheets, and Drive access",
    icon: "🔗",
    services: ["Gmail", "Google Sheets", "Google Drive"],
  },
  {
    id: "slack",
    name: "Slack",
    description: "Send messages and interact with Slack",
    icon: "💬",
    services: ["Slack Messages", "Slack Channels"],
  },
  {
    id: "notion",
    name: "Notion",
    description: "Access Notion pages and databases",
    icon: "📝",
    services: ["Notion Pages", "Notion Databases"],
  },
];

export default function IntegrationsPage() {
  const mounted = useMounted();
  const [viewState, setViewState] = useState<ViewState>("list");
  const [selectedType, setSelectedType] = useState<IntegrationType | null>(null);
  const [editingCredential, setEditingCredential] = useState<IntegrationCredential | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // OAuth state
  const [oauthConnections, setOauthConnections] = useState<OAuthConnection[]>([]);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);

  const credentials = useCredentialStore((state) => state.credentials);
  const isLoading = useCredentialStore((state) => state.isLoading);
  const hasFetched = useCredentialStore((state) => state.hasFetched);
  const fetchCredentials = useCredentialStore((state) => state.fetchCredentials);

  // Fetch credentials
  useEffect(() => {
    if (!hasFetched) {
      fetchCredentials();
    }
  }, [hasFetched, fetchCredentials]);

  // Fetch OAuth status
  useEffect(() => {
    async function fetchOAuthStatus() {
      try {
        const response = await fetch("/api/oauth/status");
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setOauthConnections(data.connections || []);
          }
        }
      } catch (error) {
        console.error("Failed to fetch OAuth status:", error);
      }
    }
    
    if (mounted) {
      fetchOAuthStatus();
    }
  }, [mounted]);

  // Check for OAuth success/error messages
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const success = params.get("success");
      const error = params.get("error");
      
      if (success || error) {
        // Clear params from URL
        window.history.replaceState({}, "", "/dashboard/integrations");
        
        // Refresh OAuth connections
        fetch("/api/oauth/status")
          .then((res) => res.json())
          .then((data) => {
            if (data.success) {
              setOauthConnections(data.connections || []);
            }
          });
      }
    }
  }, []);

  const handleOAuthConnect = (provider: string) => {
    window.location.href = `/api/oauth/connect/${provider}`;
  };

  const handleOAuthDisconnect = async (provider: string) => {
    setDisconnecting(provider);
    try {
      const response = await fetch(`/api/oauth/disconnect/${provider}`, {
        method: "DELETE",
      });
      
      if (response.ok) {
        setOauthConnections((prev) => prev.filter((c) => c.provider !== provider));
      }
    } catch (error) {
      console.error("Failed to disconnect:", error);
    } finally {
      setDisconnecting(null);
    }
  };

  const isOAuthConnected = (provider: string) => 
    oauthConnections.some((c) => c.provider === provider);

  const configuredTypes = new Set(credentials.map((c) => c.type));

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

  if (!mounted) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  if (viewState === "add" && selectedType) {
    return (
      <CredentialForm
        type={selectedType}
        onBack={handleBack}
        onSave={handleBack}
      />
    );
  }

  if (viewState === "edit" && editingCredential) {
    return (
      <CredentialForm
        type={editingCredential.type}
        existingCredential={editingCredential}
        onBack={handleBack}
        onSave={handleBack}
      />
    );
  }

  const allIntegrations = Object.entries(getIntegrationsByCategory());
  const filteredIntegrations = searchQuery
    ? allIntegrations.map(([category, integrations]) => [
        category,
        integrations.filter(
          (i) =>
            i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            i.description.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      ]).filter(([, integrations]) => (integrations as IntegrationDefinition[]).length > 0)
    : allIntegrations;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-zinc-800/60 bg-zinc-950">
        <div className="px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
                  <Key className="h-5 w-5 text-white" />
                </div>
                <h1 className="text-2xl font-bold text-zinc-100">Integrations</h1>
              </div>
              <p className="text-zinc-400 max-w-xl">
                Connect your favorite services and APIs. Your credentials are encrypted and securely stored.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/20">
                <Shield className="h-4 w-4 text-green-400" />
                <span className="text-sm text-green-400">Encrypted</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-8 py-6 space-y-8">
          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <Input
              placeholder="Search integrations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-zinc-900/50 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-violet-500/50"
            />
          </div>

          {/* OAuth Connections */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <ExternalLink className="h-4 w-4 text-blue-400" />
              <h2 className="text-lg font-semibold text-zinc-100">OAuth Connections</h2>
              {oauthConnections.length > 0 && (
                <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                  {oauthConnections.length} connected
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {OAUTH_PROVIDERS.map((provider) => {
                const isConnected = isOAuthConnected(provider.id);
                const connection = oauthConnections.find((c) => c.provider === provider.id);
                
                return (
                  <Card
                    key={provider.id}
                    className={`bg-zinc-900/50 border-zinc-800/80 p-5 transition-all ${
                      isConnected ? "border-green-500/30" : "hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-xl bg-zinc-800 flex items-center justify-center text-2xl">
                          {provider.icon}
                        </div>
                        <div>
                          <h4 className="font-semibold text-zinc-100">{provider.name}</h4>
                          <p className="text-xs text-zinc-500">{provider.description}</p>
                        </div>
                      </div>
                      {isConnected && (
                        <Badge className="bg-green-500/10 text-green-400 border-green-500/20">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Connected
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap gap-1 mb-4">
                      {provider.services.map((service) => (
                        <Badge key={service} variant="outline" className="text-xs border-zinc-700 text-zinc-400">
                          {service}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {isConnected ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 border-zinc-700 text-zinc-300"
                            onClick={() => handleOAuthDisconnect(provider.id)}
                            disabled={disconnecting === provider.id}
                          >
                            {disconnecting === provider.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <Trash2 className="h-4 w-4 mr-2" />
                                Disconnect
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-zinc-700 text-zinc-300"
                            onClick={() => handleOAuthConnect(provider.id)}
                          >
                            Reconnect
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                          onClick={() => handleOAuthConnect(provider.id)}
                        >
                          <ExternalLink className="h-4 w-4 mr-2" />
                          Connect {provider.name}
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          {/* API Key Credentials */}
          {credentials.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Zap className="h-4 w-4 text-green-400" />
                <h2 className="text-lg font-semibold text-zinc-100">API Keys</h2>
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                  {credentials.length} active
                </Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {credentials.map((credential) => (
                  <ConnectedCredentialCard
                    key={credential.id}
                    credential={credential}
                    onEdit={() => handleEdit(credential)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Available Integrations */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-4 w-4 text-violet-400" />
              <h2 className="text-lg font-semibold text-zinc-100">Available Integrations</h2>
            </div>
            
            {(filteredIntegrations as [string, IntegrationDefinition[]][]).map(([category, integrations]) => (
              <div key={category} className="mb-8">
                <p className="text-sm font-medium text-zinc-500 uppercase tracking-wider mb-3">
                  {category}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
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
          </section>
        </div>
      </ScrollArea>
    </div>
  );
}

function ConnectedCredentialCard({
  credential,
  onEdit,
}: {
  credential: IntegrationCredential;
  onEdit: () => void;
}) {
  const deleteCredential = useCredentialStore((state) => state.deleteCredential);
  const [isDeleting, setIsDeleting] = useState(false);

  const definition = INTEGRATION_REGISTRY[credential.type];
  const masked = credential.encryptedData || "••••••••";

  const handleDelete = async () => {
    if (confirm("Delete this credential? This cannot be undone.")) {
      setIsDeleting(true);
      try {
        await deleteCredential(credential.id);
      } catch (error) {
        console.error("Failed to delete:", error);
      } finally {
        setIsDeleting(false);
      }
    }
  };

  return (
    <Card className="bg-gradient-to-br from-zinc-900 to-zinc-900/50 border-zinc-800/80 p-5 hover:border-zinc-700 transition-all group">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-zinc-800 flex items-center justify-center ring-1 ring-zinc-700/50">
            <IntegrationIcon type={credential.type} className="h-7 w-7" />
          </div>
          <div>
            <h4 className="font-semibold text-zinc-100">{credential.name}</h4>
            <p className="text-sm text-zinc-500">{definition?.name || credential.type}</p>
          </div>
        </div>
        <Badge className="bg-green-500/10 text-green-400 border-green-500/20">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Active
        </Badge>
      </div>

      <p className="text-xs text-zinc-600 font-mono mb-4">{masked}</p>

      <div className="flex items-center justify-between pt-3 border-t border-zinc-800/60">
        <ConnectionTestButton type={credential.type} credentialId={credential.id} />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit} className="text-zinc-400 hover:text-zinc-100">
            <Key className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            disabled={isDeleting}
            className="text-zinc-400 hover:text-red-400 hover:bg-red-400/10"
          >
            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function IntegrationCard({
  definition,
  isConfigured,
  onSelect,
}: {
  definition: IntegrationDefinition;
  isConfigured: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      className={`
        bg-zinc-900/50 border-zinc-800/80 p-5 cursor-pointer transition-all group
        hover:bg-zinc-800/50 hover:border-zinc-700 hover:shadow-lg hover:shadow-violet-500/5
        ${isConfigured ? "opacity-60" : ""}
      `}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-zinc-800 flex items-center justify-center ring-1 ring-zinc-700/50 group-hover:ring-violet-500/30 transition-all">
            <IntegrationIcon type={definition.type} className="h-6 w-6" />
          </div>
          <div>
            <h4 className="font-semibold text-zinc-100 group-hover:text-white transition-colors">
              {definition.name}
            </h4>
            <p className="text-xs text-zinc-500 line-clamp-1">{definition.description}</p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 text-zinc-600 group-hover:text-zinc-400 group-hover:translate-x-0.5 transition-all" />
      </div>
      {isConfigured && (
        <Badge className="mt-3 bg-green-500/10 text-green-400 border-green-500/20">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Configured
        </Badge>
      )}
    </Card>
  );
}

function CredentialForm({
  type,
  existingCredential,
  onBack,
  onSave,
}: {
  type: IntegrationType;
  existingCredential?: IntegrationCredential;
  onBack: () => void;
  onSave: () => void;
}) {
  const addCredential = useCredentialStore((state) => state.addCredential);
  const updateCredential = useCredentialStore((state) => state.updateCredential);

  const [name, setName] = useState(existingCredential?.name || "");
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const definition = INTEGRATION_REGISTRY[type];

  const handleFieldChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setErrors([]);
    setTestResult(null);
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
        await addCredential(type, name, formData as CredentialData);
      }
      onSave();
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "Failed to save"]);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-shrink-0 border-b border-zinc-800/60 bg-zinc-950 px-8 py-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack} className="text-zinc-400 hover:text-zinc-100">
            <X className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-zinc-800 flex items-center justify-center">
              <IntegrationIcon type={type} className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-100">
                {existingCredential ? "Edit" : "Add"} {definition.name}
              </h2>
              <p className="text-sm text-zinc-400">{definition.description}</p>
            </div>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 px-8 py-6">
        <div className="max-w-xl space-y-6">
          {errors.length > 0 && (
            <Card className="bg-red-500/10 border-red-500/20 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-400 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-red-400">Please fix the following:</p>
                  <ul className="text-sm text-zinc-400 mt-1 list-disc list-inside">
                    {errors.map((error, i) => (
                      <li key={i}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          )}

          {testResult && (
            <Card className={`p-4 ${testResult.success ? "bg-green-500/10 border-green-500/20" : "bg-red-500/10 border-red-500/20"}`}>
              <div className="flex items-center gap-3">
                {testResult.success ? (
                  <CheckCircle2 className="h-5 w-5 text-green-400" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-400" />
                )}
                <p className={`text-sm ${testResult.success ? "text-green-400" : "text-red-400"}`}>
                  {testResult.message}
                </p>
              </div>
            </Card>
          )}

          <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-300">Credential Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`My ${definition.name} Account`}
                className="bg-zinc-950 border-zinc-800 focus-visible:ring-violet-500/50"
              />
            </div>

            {definition.requiredFields.map((field) => (
              <div key={field.key} className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">{field.label}</label>
                <div className="relative">
                  <Input
                    type={field.type === "password" && !showPasswords[field.key] ? "password" : "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="bg-zinc-950 border-zinc-800 pr-10 focus-visible:ring-violet-500/50"
                  />
                  {field.type === "password" && (
                    <button
                      type="button"
                      onClick={() => setShowPasswords((p) => ({ ...p, [field.key]: !p[field.key] }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                    >
                      {showPasswords[field.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {definition.docsUrl && (
              <a
                href={definition.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-violet-400 hover:text-violet-300 transition-colors"
              >
                <ExternalLink className="h-4 w-4" />
                View {definition.name} documentation
              </a>
            )}
          </Card>

          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" onClick={onBack} className="border-zinc-700 text-zinc-300">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40"
            >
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
      </ScrollArea>
    </div>
  );
}

