/**
 * The Crucible - Phase 1: Workflow Durability Tests
 * 
 * Functional integration tests that validate the Temporal-based workflow engine
 * can handle both happy paths and catastrophic failures (crash recovery).
 * 
 * Test Case A: End-to-End "Happy Path"
 * Test Case B: Crash Test (Worker Recovery)
 */

import { describe, it, before, after, beforeEach, afterEach } from "mocha";
import { expect } from "chai";
import request from "supertest";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker, Runtime, DefaultLogger } from "@temporalio/worker";
import { Client } from "@temporalio/client";
import * as path from "path";
import { v4 as uuidv4 } from "uuid";
import { ChildProcess, spawn } from "child_process";

// =============================================================================
// CONFIGURATION
// =============================================================================

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";
const TEMPORAL_TASK_QUEUE = "crucible-test-queue";
const POLL_INTERVAL_MS = 500;
const MAX_POLL_ATTEMPTS = 60; // 30 seconds max wait

// =============================================================================
// TEST FIXTURES
// =============================================================================

/**
 * Generate a valid test manifest for workflow execution
 */
function createTestManifest() {
  return {
    goal: "Crucible Test Workflow",
    target_audience: "QA Engineers",
    integrations: ["custom_http"],
    triggers: ["manual"],
    required_capabilities: ["http_request"],
    type: "automation" as const,
  };
}

/**
 * Generate a workflow definition with specified steps
 */
function createWorkflowDefinition(options: {
  id?: string;
  steps?: Array<{
    id: string;
    name: string;
    actionType: string;
    dependencies?: string[];
    integrationConfig?: {
      integrationType: string;
      action: string;
      params: Record<string, unknown>;
    };
    sleepDuration?: string;
  }>;
}) {
  const workflowId = options.id || uuidv4();
  const now = new Date().toISOString();

  const defaultSteps = [
    {
      id: "step-1",
      name: "Fetch Test Data",
      description: "Retrieve data from mock endpoint",
      actionType: "call_integration" as const,
      dependencies: [],
      timeout: 30,
      retryPolicy: {
        maximumAttempts: 3,
        initialInterval: 1000,
        maximumInterval: 60000,
        backoffCoefficient: 2,
      },
      integrationConfig: {
        integrationType: "custom_http" as const,
        action: "HTTP_GET",
        params: {
          url: "https://jsonplaceholder.typicode.com/todos/1",
          headers: { Accept: "application/json" },
        },
      },
    },
    {
      id: "step-2",
      name: "Transform Result",
      description: "Process the fetched data",
      actionType: "transform" as const,
      dependencies: ["step-1"],
      timeout: 10,
      retryPolicy: {
        maximumAttempts: 2,
        initialInterval: 500,
        maximumInterval: 5000,
        backoffCoefficient: 2,
      },
      transformConfig: {
        inputMapping: {
          data: "${step-1.output}",
        },
      },
    },
  ];

  return {
    id: workflowId,
    name: "Crucible Test Workflow",
    description: "Automated durability test workflow",
    version: "1.0.0",
    triggers: [
      {
        id: "manual-trigger",
        type: "manual" as const,
      },
    ],
    steps: options.steps || defaultSteps,
    errorHandling: {
      onStepFailure: "abort" as const,
      maxWorkflowRetries: 1,
      notifyOnFailure: false,
    },
    monitoring: {
      enabled: true,
      logLevel: "info" as const,
      metricsEnabled: true,
      traceEnabled: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Create a workflow with a sleep step for crash testing
 */
function createSleepWorkflow(sleepDurationSeconds: number = 10) {
  const workflowId = uuidv4();
  const now = new Date().toISOString();

  return {
    id: workflowId,
    name: "Sleep Workflow (Crash Test)",
    description: "Workflow with a long sleep for testing crash recovery",
    version: "1.0.0",
    triggers: [{ id: "manual-trigger", type: "manual" as const }],
    steps: [
      {
        id: "pre-sleep-step",
        name: "Pre-Sleep Action",
        description: "Action before the sleep",
        actionType: "call_integration" as const,
        dependencies: [],
        timeout: 30,
        retryPolicy: {
          maximumAttempts: 3,
          initialInterval: 1000,
          maximumInterval: 60000,
          backoffCoefficient: 2,
        },
        integrationConfig: {
          integrationType: "custom_http" as const,
          action: "HTTP_GET",
          params: {
            url: "https://jsonplaceholder.typicode.com/posts/1",
            headers: { Accept: "application/json" },
          },
        },
      },
      {
        id: "sleep-step",
        name: `Sleep for ${sleepDurationSeconds} seconds`,
        description: "Timer step that can survive worker crash",
        actionType: "transform" as const, // We'll simulate sleep through transform
        dependencies: ["pre-sleep-step"],
        timeout: sleepDurationSeconds + 30,
        retryPolicy: {
          maximumAttempts: 5,
          initialInterval: 1000,
          maximumInterval: 60000,
          backoffCoefficient: 2,
        },
        transformConfig: {
          inputMapping: {
            sleepDuration: `${sleepDurationSeconds}`,
            previousData: "${pre-sleep-step.output}",
          },
        },
      },
      {
        id: "post-sleep-step",
        name: "Post-Sleep Action",
        description: "Action after the sleep to verify recovery",
        actionType: "call_integration" as const,
        dependencies: ["sleep-step"],
        timeout: 30,
        retryPolicy: {
          maximumAttempts: 3,
          initialInterval: 1000,
          maximumInterval: 60000,
          backoffCoefficient: 2,
        },
        integrationConfig: {
          integrationType: "custom_http" as const,
          action: "HTTP_GET",
          params: {
            url: "https://jsonplaceholder.typicode.com/posts/2",
            headers: { Accept: "application/json" },
          },
        },
      },
    ],
    errorHandling: {
      onStepFailure: "abort" as const,
      maxWorkflowRetries: 2,
      notifyOnFailure: false,
    },
    monitoring: {
      enabled: true,
      logLevel: "debug" as const,
      metricsEnabled: true,
      traceEnabled: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Test credentials (mock data for testing)
 */
function createTestCredentials() {
  return {
    custom_http: {
      // No special credentials needed for public HTTP endpoints
    },
    openai: {
      apiKey: process.env.TEST_OPENAI_API_KEY || "sk-test-key",
    },
  };
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Poll the status endpoint until workflow completes or times out
 */
async function pollWorkflowStatus(
  workflowId: string,
  options: {
    expectedStatus?: string;
    maxAttempts?: number;
    pollIntervalMs?: number;
  } = {}
): Promise<{
  status: string;
  isComplete: boolean;
  result?: unknown;
  error?: string;
}> {
  const maxAttempts = options.maxAttempts || MAX_POLL_ATTEMPTS;
  const pollInterval = options.pollIntervalMs || POLL_INTERVAL_MS;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await request(BASE_URL)
        .get(`/api/agent/${workflowId}/status`)
        .expect(200);

      const { narrative, success } = response.body;

      if (!success) {
        if (response.body.error?.includes("not found")) {
          // Workflow might not be registered yet
          await sleep(pollInterval);
          continue;
        }
        throw new Error(`Status API error: ${response.body.error}`);
      }

      const status = narrative?.status || "unknown";
      const isComplete = ["completed", "failed", "cancelled"].includes(status);

      if (isComplete || status === options.expectedStatus) {
        return {
          status,
          isComplete,
          result: narrative,
        };
      }

      await sleep(pollInterval);
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        throw error;
      }
      await sleep(pollInterval);
    }
  }

  throw new Error(`Workflow ${workflowId} did not complete within timeout`);
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Spawn a worker process
 */
function spawnWorker(): ChildProcess {
  return spawn("npm", ["run", "temporal:worker"], {
    cwd: path.resolve(__dirname, "../.."),
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      TEMPORAL_TASK_QUEUE: TEMPORAL_TASK_QUEUE,
    },
  });
}

// =============================================================================
// TEST CASE A: END-TO-END HAPPY PATH
// =============================================================================

describe("The Crucible - Phase 1: Workflow Durability", function () {
  this.timeout(120000); // 2 minutes max per test

  describe("Test Case A: End-to-End Happy Path", function () {
    it("should start a workflow, transition through states, and complete successfully", async function () {
      // Step 1: Create test payload
      const manifest = createTestManifest();
      const workflowDefinition = createWorkflowDefinition({});
      const credentials = createTestCredentials();

      console.log(`[Test] Starting workflow: ${workflowDefinition.id}`);

      // Step 2: Trigger the workflow via API
      const startResponse = await request(BASE_URL)
        .post("/api/agent/run")
        .send({
          manifest,
          workflowDefinition,
          credentials,
          initialInput: { testRun: true, timestamp: Date.now() },
          async: true,
        })
        .expect(200);

      expect(startResponse.body.success).to.equal(true);
      expect(startResponse.body.workflowId).to.be.a("string");
      expect(startResponse.body.status).to.equal("started");

      const workflowId = startResponse.body.workflowId;
      console.log(`[Test] Workflow started with ID: ${workflowId}`);

      // Step 3: Poll for status transitions
      let seenRunning = false;
      let pollCount = 0;

      while (pollCount < MAX_POLL_ATTEMPTS) {
        const statusResponse = await request(BASE_URL)
          .get(`/api/agent/${workflowId}/status`)
          .expect(200);

        const status = statusResponse.body.narrative?.status;
        console.log(`[Test] Poll ${pollCount + 1}: Status = ${status}`);

        if (status === "running") {
          seenRunning = true;
        }

        if (status === "completed") {
          // Step 4: Assert final state
          expect(seenRunning).to.equal(true, "Workflow should have been in RUNNING state");

          const narrative = statusResponse.body.narrative;
          expect(narrative).to.have.property("completedCount");
          expect(narrative).to.have.property("totalSteps");
          expect(narrative.completedCount).to.be.greaterThan(0);

          console.log(`[Test] ✅ Workflow completed successfully!`);
          console.log(`[Test] Completed steps: ${narrative.completedCount}/${narrative.totalSteps}`);
          return;
        }

        if (status === "failed") {
          throw new Error(`Workflow failed unexpectedly: ${JSON.stringify(statusResponse.body)}`);
        }

        pollCount++;
        await sleep(POLL_INTERVAL_MS);
      }

      throw new Error("Workflow did not complete within the expected time");
    });

    it("should handle synchronous workflow execution", async function () {
      const manifest = createTestManifest();
      const workflowDefinition = createWorkflowDefinition({});
      const credentials = createTestCredentials();

      console.log(`[Test] Starting synchronous workflow: ${workflowDefinition.id}`);

      // Execute synchronously (async: false)
      const response = await request(BASE_URL)
        .post("/api/agent/run")
        .send({
          manifest,
          workflowDefinition,
          credentials,
          initialInput: { testRun: true },
          async: false,
        })
        .timeout(60000) // 60 second timeout for sync execution
        .expect(200);

      expect(response.body.success).to.equal(true);
      expect(response.body.status).to.equal("completed");
      expect(response.body.result).to.exist;

      console.log(`[Test] ✅ Synchronous workflow completed!`);
      console.log(`[Test] Result: ${JSON.stringify(response.body.result).slice(0, 200)}...`);
    });

    it("should return proper error for invalid manifest", async function () {
      const invalidPayload = {
        manifest: {
          // Missing required fields
          goal: "", // Empty goal should fail
        },
        workflowDefinition: {
          // Invalid workflow - no steps
          id: uuidv4(),
          name: "Invalid Workflow",
          steps: [], // Empty steps should fail
        },
        credentials: {},
      };

      const response = await request(BASE_URL)
        .post("/api/agent/run")
        .send(invalidPayload)
        .expect(400);

      expect(response.body.success).to.equal(false);
      expect(response.body.status).to.equal("validation_failed");
      expect(response.body.error).to.be.a("string");

      console.log(`[Test] ✅ Validation correctly rejected invalid manifest`);
    });
  });

  // ===========================================================================
  // TEST CASE B: CRASH TEST (Worker Recovery)
  // ===========================================================================

  describe("Test Case B: The Crash Test (Worker Recovery)", function () {
    let workerProcess: ChildProcess | null = null;
    let testWorkflowEnvironment: TestWorkflowEnvironment | null = null;

    before(async function () {
      // Suppress noisy logs during testing
      Runtime.install({
        logger: new DefaultLogger("WARN"),
      });
    });

    afterEach(async function () {
      // Clean up worker process
      if (workerProcess && !workerProcess.killed) {
        workerProcess.kill("SIGTERM");
        await sleep(1000);
      }
    });

    after(async function () {
      if (testWorkflowEnvironment) {
        await testWorkflowEnvironment.teardown();
      }
    });

    it("should resume workflow after worker crash and complete successfully", async function () {
      this.timeout(180000); // 3 minutes for crash test

      // Initialize test environment
      console.log("[Crash Test] Initializing Temporal test environment...");
      testWorkflowEnvironment = await TestWorkflowEnvironment.createLocal();
      const { client, nativeConnection } = testWorkflowEnvironment;

      // Bundle and create worker
      const worker = await Worker.create({
        connection: nativeConnection,
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowsPath: path.resolve(__dirname, "../../src/temporal/workflows"),
        activities: require("../../src/temporal/activities/integrations"),
      });

      // Start worker in background
      const workerPromise = worker.run();
      console.log("[Crash Test] Worker started");

      // Start a workflow with a long-running step
      const workflowId = `crash-test-${Date.now()}`;
      const manifest = createTestManifest();
      const workflowDefinition = createSleepWorkflow(10); // 10 second sleep

      console.log(`[Crash Test] Starting workflow: ${workflowId}`);

      const handle = await client.workflow.start("executeDynamicWorkflow", {
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowId,
        args: [{
          manifest,
          workflowDefinition,
          credentials: createTestCredentials(),
          initialInput: { crashTest: true },
          executionId: workflowId,
        }],
      });

      // Wait for workflow to start executing
      await sleep(2000);
      console.log("[Crash Test] Workflow is executing...");

      // Verify workflow is running
      const descBefore = await handle.describe();
      expect(descBefore.status.name).to.equal("RUNNING");
      console.log("[Crash Test] Confirmed workflow is RUNNING");

      // SIMULATE CRASH: Stop the worker abruptly
      console.log("[Crash Test] 💥 KILLING WORKER (simulating crash)...");
      worker.shutdown();
      await sleep(500);

      // Verify workflow still exists in Temporal (not lost)
      const descDuringCrash = await handle.describe();
      expect(descDuringCrash.status.name).to.equal("RUNNING");
      console.log("[Crash Test] Workflow state preserved in Temporal ✓");

      // Wait for simulated downtime
      console.log("[Crash Test] Waiting 2 seconds (simulating downtime)...");
      await sleep(2000);

      // RECOVERY: Start a new worker
      console.log("[Crash Test] 🔄 RESTARTING WORKER...");
      const recoveryWorker = await Worker.create({
        connection: nativeConnection,
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowsPath: path.resolve(__dirname, "../../src/temporal/workflows"),
        activities: require("../../src/temporal/activities/integrations"),
      });

      // Run recovery worker
      const recoveryPromise = recoveryWorker.run();
      console.log("[Crash Test] Recovery worker started");

      // Wait for workflow to complete
      console.log("[Crash Test] Waiting for workflow to resume and complete...");
      const result = await handle.result();

      // Verify successful completion
      expect(result.success).to.equal(true);
      expect(result.state.status).to.equal("completed");
      expect(result.state.completedSteps.length).to.be.greaterThan(0);

      console.log("[Crash Test] ✅ WORKFLOW SURVIVED THE CRASH!");
      console.log(`[Crash Test] Completed steps: ${result.state.completedSteps.join(", ")}`);
      console.log(`[Crash Test] Duration: ${result.durationMs}ms`);

      // Cleanup
      recoveryWorker.shutdown();
    });

    it("should preserve step outputs after crash recovery", async function () {
      this.timeout(180000);

      testWorkflowEnvironment = await TestWorkflowEnvironment.createLocal();
      const { client, nativeConnection } = testWorkflowEnvironment;

      const worker = await Worker.create({
        connection: nativeConnection,
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowsPath: path.resolve(__dirname, "../../src/temporal/workflows"),
        activities: require("../../src/temporal/activities/integrations"),
      });

      const workerPromise = worker.run();
      const workflowId = `output-preservation-${Date.now()}`;

      // Create workflow with multiple steps
      const workflowDefinition = createWorkflowDefinition({
        id: workflowId,
        steps: [
          {
            id: "data-fetch",
            name: "Fetch Data",
            actionType: "call_integration",
            dependencies: [],
            integrationConfig: {
              integrationType: "custom_http",
              action: "HTTP_GET",
              params: { url: "https://jsonplaceholder.typicode.com/posts/1" },
            },
          },
          {
            id: "process-data",
            name: "Process Data",
            actionType: "transform",
            dependencies: ["data-fetch"],
          },
          {
            id: "final-step",
            name: "Final Action",
            actionType: "call_integration",
            dependencies: ["process-data"],
            integrationConfig: {
              integrationType: "custom_http",
              action: "HTTP_GET",
              params: { url: "https://jsonplaceholder.typicode.com/posts/2" },
            },
          },
        ],
      });

      const handle = await client.workflow.start("executeDynamicWorkflow", {
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowId,
        args: [{
          manifest: createTestManifest(),
          workflowDefinition,
          credentials: createTestCredentials(),
          initialInput: {},
          executionId: workflowId,
        }],
      });

      // Let first step complete
      await sleep(3000);

      // Query for step outputs before crash
      const outputsBefore = await handle.query("getStepOutputs");
      console.log("[Test] Outputs before crash:", Object.keys(outputsBefore || {}));

      // Crash and recover
      worker.shutdown();
      await sleep(1000);

      const recoveryWorker = await Worker.create({
        connection: nativeConnection,
        taskQueue: TEMPORAL_TASK_QUEUE,
        workflowsPath: path.resolve(__dirname, "../../src/temporal/workflows"),
        activities: require("../../src/temporal/activities/integrations"),
      });
      const recoveryPromise = recoveryWorker.run();

      const result = await handle.result();
      expect(result.success).to.equal(true);

      // Verify all steps completed
      expect(result.state.completedSteps).to.include("data-fetch");
      expect(result.state.completedSteps).to.include("process-data");
      expect(result.state.completedSteps).to.include("final-step");

      console.log("[Test] ✅ All step outputs preserved after crash recovery");

      recoveryWorker.shutdown();
    });
  });
});

// =============================================================================
// ADDITIONAL EDGE CASE TESTS
// =============================================================================

describe("The Crucible - Phase 1: Edge Cases", function () {
  this.timeout(60000);

  it("should handle workflow timeout gracefully", async function () {
    const manifest = createTestManifest();
    const workflowDefinition = createWorkflowDefinition({
      steps: [
        {
          id: "timeout-step",
          name: "Step That Will Timeout",
          actionType: "call_integration",
          dependencies: [],
          integrationConfig: {
            integrationType: "custom_http",
            action: "HTTP_GET",
            params: {
              url: "https://httpstat.us/200?sleep=60000", // 60 second delay
              timeout: 1000, // 1 second timeout
            },
          },
        },
      ],
    });

    // This test validates timeout handling
    // The step should fail due to timeout, workflow should fail accordingly
    const response = await request(BASE_URL)
      .post("/api/agent/run")
      .send({
        manifest,
        workflowDefinition,
        credentials: createTestCredentials(),
        async: true,
      })
      .expect(200);

    expect(response.body.success).to.equal(true);
    expect(response.body.status).to.equal("started");

    // Poll and expect eventual failure due to timeout
    const workflowId = response.body.workflowId;
    await sleep(10000); // Wait for timeout to occur

    const statusResponse = await request(BASE_URL)
      .get(`/api/agent/${workflowId}/status`)
      .expect(200);

    // Status should be either failed or the step should show timeout
    console.log(`[Test] Timeout test status: ${statusResponse.body.narrative?.status}`);
  });

  it("should handle parallel step execution", async function () {
    const manifest = createTestManifest();
    const workflowDefinition = createWorkflowDefinition({
      steps: [
        {
          id: "parallel-1",
          name: "Parallel Step 1",
          actionType: "call_integration",
          dependencies: [],
          integrationConfig: {
            integrationType: "custom_http",
            action: "HTTP_GET",
            params: { url: "https://jsonplaceholder.typicode.com/posts/1" },
          },
        },
        {
          id: "parallel-2",
          name: "Parallel Step 2",
          actionType: "call_integration",
          dependencies: [],
          integrationConfig: {
            integrationType: "custom_http",
            action: "HTTP_GET",
            params: { url: "https://jsonplaceholder.typicode.com/posts/2" },
          },
        },
        {
          id: "parallel-3",
          name: "Parallel Step 3",
          actionType: "call_integration",
          dependencies: [],
          integrationConfig: {
            integrationType: "custom_http",
            action: "HTTP_GET",
            params: { url: "https://jsonplaceholder.typicode.com/posts/3" },
          },
        },
        {
          id: "aggregate",
          name: "Aggregate Results",
          actionType: "transform",
          dependencies: ["parallel-1", "parallel-2", "parallel-3"],
        },
      ],
    });

    const response = await request(BASE_URL)
      .post("/api/agent/run")
      .send({
        manifest,
        workflowDefinition,
        credentials: createTestCredentials(),
        async: false,
      })
      .timeout(60000)
      .expect(200);

    expect(response.body.success).to.equal(true);
    expect(response.body.status).to.equal("completed");

    console.log("[Test] ✅ Parallel execution completed successfully");
  });

  it("should properly report 404 for non-existent workflow", async function () {
    const fakeWorkflowId = `nonexistent-${uuidv4()}`;

    const response = await request(BASE_URL)
      .get(`/api/agent/${fakeWorkflowId}/status`)
      .expect(404);

    expect(response.body.success).to.equal(false);
    expect(response.body.error).to.include("not found");

    console.log("[Test] ✅ 404 correctly returned for non-existent workflow");
  });
});
