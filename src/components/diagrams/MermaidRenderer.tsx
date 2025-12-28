"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";
import mermaid from "mermaid";

interface MermaidRendererProps {
  /**
   * Mermaid diagram definition
   */
  definition: string;
  
  /**
   * Optional diagram ID (for caching)
   */
  id?: string;
  
  /**
   * Optional className
   */
  className?: string;
}

/**
 * MermaidRenderer Component
 * 
 * Safely renders Mermaid diagrams with error handling.
 * Shows explicit error UI if diagram fails to render.
 */
export function MermaidRenderer({
  definition,
  id = "mermaid-diagram",
  className,
}: MermaidRendererProps) {
  const [error, setError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !definition) {
      return;
    }

    // Initialize Mermaid
    mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      securityLevel: "loose",
    });

    const renderDiagram = async () => {
      try {
        setError(null);
        setIsRendering(true);

        // Validate definition is not empty
        if (!definition.trim()) {
          throw new Error("Mermaid definition is empty");
        }

        // Clear container
        if (containerRef.current) {
          containerRef.current.innerHTML = "";
        }

        // Generate unique ID for this diagram
        const diagramId = `${id}-${Date.now()}`;

        // Render the diagram
        const { svg } = await mermaid.render(diagramId, definition);

        if (containerRef.current) {
          containerRef.current.innerHTML = svg;
        }

        setIsRendering(false);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to render Mermaid diagram";
        setError(errorMessage);
        setIsRendering(false);
        
        console.error("[MermaidRenderer] Rendering error:", err);
      }
    };

    renderDiagram();
  }, [definition, id]);

  if (error) {
    return (
      <Card className={`border-red-500/50 bg-red-500/10 ${className || ""}`}>
        <div className="p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-red-400 mb-1">
              Diagram Rendering Error
            </h3>
            <p className="text-sm text-red-300/80 mb-2">{error}</p>
            <details className="text-xs text-red-400/60">
              <summary className="cursor-pointer">Show diagram definition</summary>
              <pre className="mt-2 p-2 bg-red-500/20 rounded overflow-auto max-h-40">
                {definition}
              </pre>
            </details>
          </div>
        </div>
      </Card>
    );
  }

  if (isRendering) {
    return (
      <Card className={className}>
        <div className="p-4 text-center text-zinc-400">
          Rendering diagram...
        </div>
      </Card>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`mermaid-container ${className || ""}`}
      style={{ minHeight: "200px" }}
    />
  );
}

