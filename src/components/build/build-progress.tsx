"use client";

import { Card } from "@/components/ui/card";
import { type AgentBuild, type BuildState } from "@/lib/types/agent-schema";
import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";
import { motion } from "framer-motion";

const buildSteps: { state: BuildState; label: string; description: string }[] = [
  { state: "PENDING", label: "Pending", description: "Waiting to start" },
  { state: "BUILDING", label: "Building", description: "Initializing build" },
  { state: "GENERATING_CODE", label: "Generating Code", description: "Creating TypeScript agent" },
  { state: "CREATING_WORKFLOW", label: "Creating Workflow", description: "Building workflow nodes" },
  { state: "DEPLOYING", label: "Deploying", description: "Preparing environment" },
  { state: "STRESS_TESTING", label: "The Gauntlet", description: "Automated QA testing" },
  { state: "COMPLETED", label: "Deployed", description: "Agent is live!" },
];

export function BuildProgress({ build }: { build: AgentBuild }) {
  const currentStepIndex = buildSteps.findIndex((s) => s.state === build.state);
  const isFailed = build.state === "FAILED";

  return (
    <Card className="bg-zinc-900 border-zinc-800 m-4 p-6">
      <h2 className="text-lg font-semibold text-zinc-100 mb-4">Build Progress</h2>
      <div className="space-y-4">
        {buildSteps.map((step, index) => {
          const isCompleted = index < currentStepIndex || build.state === "COMPLETED";
          const isCurrent = index === currentStepIndex && !isFailed;
          const isFailedStep = isFailed && index === currentStepIndex;

          return (
            <motion.div
              key={step.state}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-start gap-3"
            >
              <div className="flex-shrink-0 mt-0.5">
                {isCompleted ? (
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : isCurrent ? (
                  <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                ) : isFailedStep ? (
                  <XCircle className="h-5 w-5 text-red-500" />
                ) : (
                  <Circle className="h-5 w-5 text-zinc-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  className={`text-sm font-medium ${
                    isCompleted || isCurrent
                      ? "text-zinc-100"
                      : isFailedStep
                      ? "text-red-400"
                      : "text-zinc-500"
                  }`}
                >
                  {step.label}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">{step.description}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </Card>
  );
}

