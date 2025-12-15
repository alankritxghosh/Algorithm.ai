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
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("temporal-worker");

const TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows";
const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS || "localhost:7233";

/**
 * Create and run the Temporal worker
 */
async function runWorker(): Promise<void> {
  log.info("Initializing Temporal worker...");
  log.info("Worker configuration", { taskQueue: TASK_QUEUE, address: TEMPORAL_ADDRESS });
  
  // Create connection to Temporal server
  const connection = await NativeConnection.connect({
    address: TEMPORAL_ADDRESS,
  });
  
  log.info("Connected to Temporal server");
  
  // Bundle workflows for the isolated V8 environment
  log.info("Bundling workflows...");
  const workflowsPath = path.resolve(__dirname, "./workflows");
  
  const workflowBundle = await bundleWorkflowCode({
    workflowsPath,
  });
  
  log.info("Workflows bundled successfully");
  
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
  
  log.info("Worker created successfully");
  log.info("Starting to poll for tasks...");
  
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
    log.error("Fatal error", { error: error instanceof Error ? error.message : error });
    process.exit(1);
  }
}

// Handle shutdown signals
process.on("SIGINT", () => {
  log.info("Received SIGINT, shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  log.info("Received SIGTERM, shutting down...");
  process.exit(0);
});

// Start the worker
main();
