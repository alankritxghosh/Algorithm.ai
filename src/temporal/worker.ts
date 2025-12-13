/**
 * Temporal Worker
 * 
 * This file initializes and runs the Temporal worker that executes
 * workflows and activities. Run this as a separate process.
 * 
 * Usage:
 *   npx ts-node src/temporal/worker.ts
 * 
 * Or with the npm script:
 *   npm run temporal:worker
 */

import { Worker, NativeConnection, bundleWorkflowCode } from "@temporalio/worker";
import * as activities from "./activities/integrations";
import * as path from "path";

const TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows";
const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS || "localhost:7233";

/**
 * Create and run the Temporal worker
 */
async function runWorker(): Promise<void> {
  console.log("[Worker] Initializing Temporal worker...");
  console.log(`[Worker] Task Queue: ${TASK_QUEUE}`);
  console.log(`[Worker] Temporal Address: ${TEMPORAL_ADDRESS}`);
  
  // Create connection to Temporal server
  const connection = await NativeConnection.connect({
    address: TEMPORAL_ADDRESS,
  });
  
  console.log("[Worker] Connected to Temporal server");
  
  // Bundle workflows for the isolated V8 environment
  console.log("[Worker] Bundling workflows...");
  const workflowsPath = path.resolve(__dirname, "./workflows");
  
  const workflowBundle = await bundleWorkflowCode({
    workflowsPath,
  });
  
  console.log("[Worker] Workflows bundled successfully");
  
  // Create the worker
  const worker = await Worker.create({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE || "default",
    taskQueue: TASK_QUEUE,
    
    // Use pre-bundled workflow code
    workflowBundle,
    
    // Register all activities
    activities,
    
    // Worker configuration
    maxConcurrentActivityTaskExecutions: 10,
    maxConcurrentWorkflowTaskExecutions: 10,
  });
  
  console.log("[Worker] Worker created successfully");
  console.log("[Worker] Starting to poll for tasks...");
  
  // Run the worker until shutdown signal
  await worker.run();
}

/**
 * Graceful shutdown handling
 */
async function main(): Promise<void> {
  try {
    await runWorker();
  } catch (error) {
    console.error("[Worker] Fatal error:", error);
    process.exit(1);
  }
}

// Handle shutdown signals
process.on("SIGINT", () => {
  console.log("[Worker] Received SIGINT, shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("[Worker] Received SIGTERM, shutting down...");
  process.exit(0);
});

// Start the worker
main();
