/**
 * Worker Health Check Endpoint
 * 
 * Simple HTTP server that exposes a health check endpoint.
 * This allows the main app to verify the worker is running.
 * 
 * Usage:
 *   npx ts-node -P tsconfig.worker.json -r tsconfig-paths/register apps/worker/health.ts
 */

import { createLogger } from "@/lib/utils/logger";
import * as http from "http";

const log = createLogger("worker-health");

const PORT = process.env.WORKER_HEALTH_PORT || 3001;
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
  process.exit(1);
});

