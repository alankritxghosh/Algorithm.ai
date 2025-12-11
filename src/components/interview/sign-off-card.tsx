"use client";

import { useInterviewStore } from "@/lib/store/interview-store";
import { generateArchitectSummary } from "@/lib/agents/architect";
import { useBuildStore } from "@/lib/store/build-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle2, FileText, Workflow, Loader2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import mermaid from "mermaid";
import { generateId, useMounted } from "@/lib/hooks/use-mounted";

export function SignOffCard() {
  // ALL hooks must be declared first, before any conditional returns
  const mounted = useMounted();
  const manifest = useInterviewStore((state) => state.manifest);
  const setPhase = useInterviewStore((state) => state.setPhase);
  const router = useRouter();
  const conversationId = useInterviewStore((state) => state.conversationId);
  const createBuild = useBuildStore((state) => state.createBuild);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [isGenerating, setIsGenerating] = useState(true);
  const [summary, setSummary] = useState<{
    problemStatement: string;
    proposedSolution: string;
    workflowSteps: string[];
    mermaidDiagram: string;
  } | null>(null);
  const mermaidRef = useRef<HTMLDivElement>(null);

  // useEffect must be called on every render (before any early returns)
  useEffect(() => {
    const generateSummary = async () => {
      setIsGenerating(true);
      try {
        const architectSummary = await generateArchitectSummary(manifest);
        setSummary(architectSummary);
        
        // Render Mermaid diagram after a short delay
        setTimeout(() => {
          if (mermaidRef.current && architectSummary.mermaidDiagram) {
            mermaid.initialize({ 
              startOnLoad: false,
              theme: 'dark',
              themeVariables: {
                primaryColor: '#27272a',
                primaryTextColor: '#f4f4f5',
                primaryBorderColor: '#3f3f46',
                lineColor: '#71717a',
                secondaryColor: '#18181b',
                tertiaryColor: '#09090b',
              }
            });
            
            const id = generateId("mermaid");
            const diagram = architectSummary.mermaidDiagram;
            
            mermaid.render(id, diagram).then((result) => {
              if (mermaidRef.current) {
                mermaidRef.current.innerHTML = result.svg;
              }
            }).catch((error) => {
              console.error("Mermaid rendering error:", error);
              // Show a simple visual workflow instead
              if (mermaidRef.current) {
                const steps = architectSummary.workflowSteps || ["Start", "Process", "End"];
                const stepsHtml = steps.map((step, i) => `
                  <div class="flex items-center gap-3">
                    <div class="h-8 w-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-medium text-zinc-300">${i + 1}</div>
                    <span class="text-sm text-zinc-300">${step}</span>
                  </div>
                  ${i < steps.length - 1 ? '<div class="ml-4 h-6 border-l border-zinc-700"></div>' : ''}
                `).join('');
                
                mermaidRef.current.innerHTML = `
                  <div class="py-4 space-y-0">
                    <p class="text-xs text-zinc-500 mb-4 text-center">Workflow Steps</p>
                    <div class="space-y-0">${stepsHtml}</div>
                  </div>
                `;
              }
            });
          }
        }, 100);
      } catch (error) {
        console.error("Error generating architect summary:", error);
        // Use fallback summary
        setSummary({
          problemStatement: manifest.goal || "Build an AI agent",
          proposedSolution: `An AI agent that will ${manifest.goal || "perform tasks"}`,
          workflowSteps: ["Initialize", "Process", "Execute", "Complete"],
          mermaidDiagram: "graph TD\n  A[Start] --> B[End]",
        });
      } finally {
        setIsGenerating(false);
      }
    };

    generateSummary();
  }, [manifest]);

  // Show loading state during hydration to prevent mismatch
  // This MUST come after all hooks are declared
  if (!mounted) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Card className="bg-zinc-900 border-zinc-800 p-8 max-w-md w-full text-center">
          <Loader2 className="h-12 w-12 text-zinc-400 mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">
            Loading
          </h2>
          <p className="text-sm text-zinc-400">
            Preparing sign-off...
          </p>
        </Card>
      </div>
    );
  }

  const handleAuthorizeBuild = async () => {
    setIsBuilding(true);

    try {
      if (conversationId) {
        const buildId = createBuild(conversationId, manifest);
        // Navigate to build view
        router.push(`/dashboard/build/${buildId}`);
      } else {
        throw new Error("No conversation ID found");
      }
    } catch (error) {
      console.error("Error starting build:", error);
      setIsBuilding(false);
    }
  };

  if (isComplete) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Card className="bg-zinc-900 border-zinc-800 p-8 max-w-md w-full text-center">
          <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-zinc-100 mb-2">
            Build Authorized!
          </h2>
          <p className="text-sm text-zinc-400">
            Your agent workflow is being generated. You'll be notified when it's
            ready.
          </p>
        </Card>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Card className="bg-zinc-900 border-zinc-800 p-8 max-w-md w-full text-center">
          <Loader2 className="h-12 w-12 text-zinc-400 mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">
            Generating Summary
          </h2>
          <p className="text-sm text-zinc-400">
            Analyzing your agent specification with Gemini...
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Sticky Header */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-4 sticky top-0 z-10">
        <h2 className="text-lg font-semibold text-zinc-100">Ready to Build</h2>
        <p className="text-xs text-zinc-400 mt-1">
          Review and authorize your agent
        </p>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1 px-6 py-4">
        <div className="space-y-6">
          {/* Problem Statement */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Problem Statement
                </h3>
                <p className="text-sm text-zinc-100 leading-relaxed">
                  {summary?.problemStatement || manifest.goal || "No problem statement defined"}
                </p>
              </div>
            </div>
          </Card>

          {/* Proposed Solution */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Workflow className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Proposed Solution
                </h3>
                <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap">
                  {summary?.proposedSolution || `An AI agent that will ${manifest.goal || "perform tasks"}`}
                </p>
                {summary?.workflowSteps && summary.workflowSteps.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-xs font-medium text-zinc-400 mb-2">Workflow Steps:</h4>
                    <ol className="list-decimal list-inside space-y-1 text-sm text-zinc-300">
                      {summary.workflowSteps.map((step, index) => (
                        <li key={index}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Workflow Visualization */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-start gap-3">
              <Workflow className="h-5 w-5 text-zinc-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-zinc-300 mb-3">
                  Workflow Visualization
                </h3>
                <div className="bg-zinc-950 rounded-md p-4 border border-zinc-800">
                  <div ref={mermaidRef} className="flex items-center justify-center min-h-[200px]">
                    {!summary?.mermaidDiagram && (
                      <p className="text-sm text-zinc-500">Loading diagram...</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </ScrollArea>

      {/* Action Button */}
      <div className="border-t border-zinc-800 p-6 bg-zinc-950">
        <Button
          onClick={handleAuthorizeBuild}
          disabled={isBuilding}
          className="w-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200 font-semibold h-12 text-base"
          size="lg"
        >
          {isBuilding ? "Building..." : "Authorize Build"}
        </Button>
      </div>
    </div>
  );
}

