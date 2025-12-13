"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Key,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { useCredentialStore } from "@/lib/store/credential-store";
import { INTEGRATION_REGISTRY, matchIntegrationType } from "@/lib/integrations/registry";
import type { IntegrationType } from "@/lib/types/agent-schema";

interface IntegrationBadgeProps {
  integration: string;
  configured?: boolean;
  onClick?: () => void;
  showLabel?: boolean;
  size?: "sm" | "md";
}

/**
 * Badge component that shows the status of an integration's credentials
 */
export function IntegrationBadge({
  integration,
  configured: configuredProp,
  onClick,
  showLabel = false,
  size = "sm",
}: IntegrationBadgeProps) {
  const hasCredentialFor = useCredentialStore((state) => state.hasCredentialFor);
  const [isConfigured, setIsConfigured] = useState(configuredProp ?? false);

  useEffect(() => {
    if (configuredProp === undefined) {
      setIsConfigured(hasCredentialFor(integration));
    } else {
      setIsConfigured(configuredProp);
    }
  }, [configuredProp, integration, hasCredentialFor]);

  const integrationType = matchIntegrationType(integration);
  const definition = integrationType ? INTEGRATION_REGISTRY[integrationType] : null;

  const iconSize = size === "sm" ? "h-3 w-3" : "h-4 w-4";
  const badgeSize = size === "sm" ? "px-1.5 py-0.5" : "px-2 py-1";

  if (isConfigured) {
    return (
      <Badge
        variant="outline"
        className={`${badgeSize} border-green-600 bg-green-950/50 text-green-500 cursor-pointer hover:bg-green-900/50 transition-colors`}
        onClick={onClick}
      >
        <CheckCircle2 className={`${iconSize} ${showLabel ? "mr-1" : ""}`} />
        {showLabel && (definition?.name || integration)}
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={`${badgeSize} border-yellow-600 bg-yellow-950/50 text-yellow-500 cursor-pointer hover:bg-yellow-900/50 transition-colors`}
      onClick={onClick}
    >
      <AlertCircle className={`${iconSize} ${showLabel ? "mr-1" : ""}`} />
      {showLabel && (definition?.name || integration)}
    </Badge>
  );
}

interface CredentialStatusProps {
  integration: string;
  nodeId: string;
  agentId: string;
  onConfigure?: () => void;
}

/**
 * Full credential status component with action buttons
 */
export function CredentialStatus({
  integration,
  nodeId,
  agentId,
  onConfigure,
}: CredentialStatusProps) {
  const hasCredentialFor = useCredentialStore((state) => state.hasCredentialFor);
  const getCredentialForIntegration = useCredentialStore(
    (state) => state.getCredentialForIntegration
  );
  const getNodeBinding = useCredentialStore((state) => state.getNodeBinding);

  const [isConfigured, setIsConfigured] = useState(false);
  const [credentialName, setCredentialName] = useState<string | null>(null);
  const [isBound, setIsBound] = useState(false);

  useEffect(() => {
    const configured = hasCredentialFor(integration);
    setIsConfigured(configured);

    if (configured) {
      const credential = getCredentialForIntegration(integration);
      setCredentialName(credential?.name || null);
    }

    const binding = getNodeBinding(agentId, nodeId);
    setIsBound(!!binding);
  }, [integration, agentId, nodeId, hasCredentialFor, getCredentialForIntegration, getNodeBinding]);

  const integrationType = matchIntegrationType(integration);
  const definition = integrationType ? INTEGRATION_REGISTRY[integrationType] : null;

  if (isConfigured && isBound) {
    return (
      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <span className="text-sm text-green-400">Configured</span>
        </div>
        {credentialName && (
          <p className="text-xs text-zinc-500">Using: {credentialName}</p>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={onConfigure}
          className="w-full text-xs"
        >
          <Key className="h-3 w-3 mr-1" />
          Manage Credentials
        </Button>
      </div>
    );
  }

  if (isConfigured && !isBound) {
    return (
      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-yellow-500" />
          <span className="text-sm text-yellow-400">Not bound to this node</span>
        </div>
        <p className="text-xs text-zinc-500">
          Credentials exist but aren't connected to this workflow node.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={onConfigure}
          className="w-full text-xs"
        >
          <Key className="h-3 w-3 mr-1" />
          Connect Credentials
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 text-yellow-500" />
        <span className="text-sm text-yellow-400">Not configured</span>
      </div>
      <p className="text-xs text-zinc-500">
        Add credentials to enable real {definition?.name || integration} actions.
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={onConfigure}
        className="w-full text-xs"
      >
        <Key className="h-3 w-3 mr-1" />
        Add Credentials
      </Button>
      {definition?.docsUrl && (
        <a
          href={definition.docsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          <ExternalLink className="h-3 w-3" />
          View documentation
        </a>
      )}
    </div>
  );
}

interface IntegrationIconProps {
  type: IntegrationType;
  className?: string;
}

/**
 * Icon component for integrations
 */
export function IntegrationIcon({ type, className = "h-5 w-5" }: IntegrationIconProps) {
  // Return appropriate icon based on integration type
  switch (type) {
    case "openai":
    case "anthropic":
    case "gemini":
      return (
        <div className={`${className} rounded bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold`}>
          AI
        </div>
      );
    case "slack":
      return (
        <div className={`${className} rounded bg-[#4A154B] flex items-center justify-center text-white text-xs font-bold`}>
          S
        </div>
      );
    case "gmail":
      return (
        <div className={`${className} rounded bg-red-600 flex items-center justify-center text-white text-xs font-bold`}>
          G
        </div>
      );
    case "notion":
      return (
        <div className={`${className} rounded bg-zinc-800 flex items-center justify-center text-white text-xs font-bold`}>
          N
        </div>
      );
    case "google_sheets":
      return (
        <div className={`${className} rounded bg-green-600 flex items-center justify-center text-white text-xs font-bold`}>
          S
        </div>
      );
    case "custom_http":
      return (
        <div className={`${className} rounded bg-zinc-600 flex items-center justify-center text-white text-xs font-bold`}>
          {}
        </div>
      );
    default:
      return (
        <div className={`${className} rounded bg-zinc-700 flex items-center justify-center text-white text-xs font-bold`}>
          ?
        </div>
      );
  }
}

interface ConnectionTestButtonProps {
  type: IntegrationType;
  credentialId: string;
  onTestComplete?: (success: boolean, message: string) => void;
}

/**
 * Button that tests an integration connection
 */
export function ConnectionTestButton({
  type,
  credentialId,
  onTestComplete,
}: ConnectionTestButtonProps) {
  const getDecryptedCredential = useCredentialStore(
    (state) => state.getDecryptedCredential
  );
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<"success" | "error" | null>(null);

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const credentials = await getDecryptedCredential(credentialId);
      if (!credentials) {
        setTestResult("error");
        onTestComplete?.(false, "Could not decrypt credentials");
        return;
      }

      // Import executor dynamically to avoid client/server issues
      const { testIntegrationConnection } = await import(
        "@/lib/integrations/executor"
      );
      
      const result = await testIntegrationConnection(type, credentials);
      
      setTestResult(result.success ? "success" : "error");
      onTestComplete?.(
        result.success,
        result.success ? "Connection successful!" : result.error || "Connection failed"
      );
    } catch (error) {
      setTestResult("error");
      onTestComplete?.(
        false,
        error instanceof Error ? error.message : "Test failed"
      );
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleTest}
      disabled={isTesting}
      className={`
        ${testResult === "success" ? "border-green-600 text-green-500" : ""}
        ${testResult === "error" ? "border-red-600 text-red-500" : ""}
      `}
    >
      {isTesting ? (
        <>
          <Loader2 className="h-3 w-3 mr-1 animate-spin" />
          Testing...
        </>
      ) : testResult === "success" ? (
        <>
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Connected
        </>
      ) : testResult === "error" ? (
        <>
          <AlertCircle className="h-3 w-3 mr-1" />
          Failed
        </>
      ) : (
        "Test Connection"
      )}
    </Button>
  );
}
