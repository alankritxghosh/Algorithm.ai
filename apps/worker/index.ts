/**
 * Temporal Worker Service
 * 
 * Standalone service that runs the Temporal worker for executing workflows.
 * This must be running for the platform to execute agents.
 * 
 * Usage:
 *   npm run worker:start
 * 
 * Or directly:
 *   npx ts-node -P tsconfig.worker.json -r tsconfig-paths/register apps/worker/index.ts
 */

import { Worker, NativeConnection, bundleWorkflowCode } from "@temporalio/worker";
import * as path from "path";
import * as http from "http";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("temporal-worker");

// =============================================================================
// ENVIRONMENT VALIDATION
// =============================================================================

const REQUIRED_ENV_VARS = [
  "TEMPORAL_ADDRESS",
] as const;

function validateEnvironment(): void {
  const missing: string[] = [];
  
  for (const varName of REQUIRED_ENV_VARS) {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  }
  
  if (missing.length > 0) {
    log.error("Missing required environment variables", { missing });
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
      `Worker cannot start without these.`
    );
  }
  
  log.info("Environment validation passed", {
    temporalAddress: process.env.TEMPORAL_ADDRESS,
    taskQueue: process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows",
    namespace: process.env.TEMPORAL_NAMESPACE || "default",
  });
}

// =============================================================================
// WORKER CONFIGURATION
// =============================================================================

const TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows";
const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS || "localhost:7233";
const NAMESPACE = process.env.TEMPORAL_NAMESPACE || "default";

// =============================================================================
// WORKER INITIALIZATION
// =============================================================================

/**
 * Create and run the Temporal worker
 */
async function runWorker(): Promise<void> {
  // Validate environment before starting
  validateEnvironment();
  
  log.info("Initializing Temporal worker...");
  log.info("Worker configuration", { 
    taskQueue: TASK_QUEUE, 
    address: TEMPORAL_ADDRESS,
    namespace: NAMESPACE,
  });
  
  try {
    // Create connection to Temporal server
    const connection = await NativeConnection.connect({
      address: TEMPORAL_ADDRESS,
    });
    
    log.info("Connected to Temporal server", { address: TEMPORAL_ADDRESS });
    
    // Bundle workflows for the isolated V8 environment
    log.info("Bundling workflows...");
    const workflowsPath = path.resolve(__dirname, "../../src/temporal/workflows");
    
    const workflowBundle = await bundleWorkflowCode({
      workflowsPath,
    });
    
    log.info("Workflows bundled successfully");
    
    // Import activities
    const activities = await import("../../src/temporal/activities");
    
    // Create the worker
    const worker = await Worker.create({
      connection,
      namespace: NAMESPACE,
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
    log.info("Worker is now ONLINE and ready to execute workflows");
    
    // Run the worker until shutdown signal
    await worker.run();
  } catch (error) {
    log.error("Fatal error during worker initialization", { 
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
}

// =============================================================================
// HEALTH CHECK SERVER
// =============================================================================

/**
 * Start health check HTTP server
 * This allows Render and other platforms to verify the worker is running
 */
function startHealthServer(): void {
  const PORT = process.env.WORKER_HEALTH_PORT || process.env.PORT || 3001;
  const TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE || "algorithm-ai-workflows";
  
  const server = http.createServer((req, res) => {
    if (req.url === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "healthy",
          timestamp: new Date().toISOString(),
          taskQueue: TASK_QUEUE,
          service: "temporal-worker",
        })
      );
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    }
  });
  
  server.listen(PORT, () => {
    log.info(`Worker health check server listening on port ${PORT}`);
    log.info(`Health endpoint: http://localhost:${PORT}/health`);
  });
  
  server.on("error", (error) => {
    log.error("Health check server error", { error: error.message });
    // Don't exit on health server error - worker can still function
  });
}

// =============================================================================
// GRACEFUL SHUTDOWN
// =============================================================================

/**
 * Graceful shutdown handling
 */
async function main(): Promise<void> {
  // Start health server first (non-blocking)
  startHealthServer();
  
  try {
    await runWorker();
  } catch (error) {
    log.error("Fatal error", { error: error instanceof Error ? error.message : error });
    process.exit(1);
  }
}

// Handle shutdown signals
process.on("SIGINT", () => {
  log.info("Received SIGINT, shutting down gracefully...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  log.info("Received SIGTERM, shutting down gracefully...");
  process.exit(0);
});

// Handle uncaught errors
process.on("uncaughtException", (error) => {
  log.error("Uncaught exception", { 
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  log.error("Unhandled rejection", { 
    reason: reason instanceof Error ? reason.message : String(reason),
  });
  process.exit(1);
});

// Start the worker
main().catch((error) => {
  log.error("Failed to start worker", { error });
  process.exit(1);
});

