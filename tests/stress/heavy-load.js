/**
 * The Crucible - Phase 3: Load & Scalability Testing ("The $300M Check")
 * 
 * k6 load testing script to validate system behavior under high concurrency.
 * 
 * Configuration:
 * - Ramp up to 1,000 concurrent virtual users over 30 seconds
 * - Each user creates an agent, triggers a run, and polls status 5 times
 * 
 * Success Criteria:
 * - P99 Latency for API response < 200ms
 * - Error rate < 0.1%
 * - Live Feed API does not return 500 errors under DB read pressure
 * 
 * Usage:
 *   k6 run tests/stress/heavy-load.js
 *   k6 run --vus 100 --duration 30s tests/stress/heavy-load.js
 *   k6 run --out json=results.json tests/stress/heavy-load.js
 */

import http from "k6/http";
import { check, sleep, group } from "k6";
import { Counter, Rate, Trend, Gauge } from "k6/metrics";
import { uuidv4 } from "https://jslib.k6.io/k6-utils/1.4.0/index.js";

// =============================================================================
// CONFIGURATION
// =============================================================================

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const TEMPORAL_ENABLED = __ENV.TEMPORAL_ENABLED !== "false";

// Load test configuration
export const options = {
  // Ramp up to 1000 VUs over 30 seconds, hold for 60 seconds, ramp down
  stages: [
    { duration: "10s", target: 100 },   // Warm up
    { duration: "20s", target: 500 },   // Ramp to 500
    { duration: "30s", target: 1000 },  // Ramp to 1000
    { duration: "60s", target: 1000 },  // Hold at 1000
    { duration: "30s", target: 500 },   // Scale down
    { duration: "10s", target: 0 },     // Cool down
  ],
  
  // Thresholds for pass/fail criteria
  thresholds: {
    // P99 latency < 200ms
    "http_req_duration{type:api}": ["p(99)<200"],
    
    // Error rate < 0.1%
    "http_req_failed": ["rate<0.001"],
    
    // Specific endpoint thresholds
    "http_req_duration{endpoint:run}": ["p(95)<500", "p(99)<1000"],
    "http_req_duration{endpoint:status}": ["p(95)<100", "p(99)<200"],
    
    // Live Feed specific (should not 500)
    "live_feed_errors": ["count<10"],
    
    // Workflow success rate
    "workflow_success_rate": ["rate>0.95"],
    
    // Custom checks
    "checks": ["rate>0.99"],
  },
  
  // Summary output configuration
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
};

// =============================================================================
// CUSTOM METRICS
// =============================================================================

// Error counters
const liveFeedErrors = new Counter("live_feed_errors");
const runApiErrors = new Counter("run_api_errors");
const statusApiErrors = new Counter("status_api_errors");

// Success rates
const workflowSuccessRate = new Rate("workflow_success_rate");

// Latency trends
const runApiLatency = new Trend("run_api_latency", true);
const statusApiLatency = new Trend("status_api_latency", true);
const e2eLatency = new Trend("e2e_latency", true);

// Concurrent workflows gauge
const activeWorkflows = new Gauge("active_workflows");

// =============================================================================
// TEST DATA GENERATORS
// =============================================================================

/**
 * Generate a minimal valid manifest for load testing
 */
function generateTestManifest() {
  return {
    goal: `Load Test Workflow - VU ${__VU}`,
    target_audience: "Load Testers",
    integrations: ["custom_http"],
    triggers: ["manual"],
    required_capabilities: ["http_request"],
    type: "automation",
  };
}

/**
 * Generate a lightweight workflow for stress testing
 */
function generateLightweightWorkflow() {
  const workflowId = uuidv4();
  const now = new Date().toISOString();

  return {
    id: workflowId,
    name: `Stress Test Workflow ${__VU}-${__ITER}`,
    description: "Lightweight workflow for load testing",
    version: "1.0.0",
    triggers: [{ id: "manual", type: "manual" }],
    steps: [
      {
        id: "echo-step",
        name: "Echo Step",
        description: "Quick echo for testing",
        actionType: "transform",
        dependencies: [],
        timeout: 10,
        retryPolicy: {
          maximumAttempts: 1,
          initialInterval: 100,
          maximumInterval: 1000,
          backoffCoefficient: 1.5,
        },
        transformConfig: {
          inputMapping: {
            timestamp: Date.now().toString(),
            vu: __VU.toString(),
            iteration: __ITER.toString(),
          },
        },
      },
    ],
    errorHandling: {
      onStepFailure: "abort",
      maxWorkflowRetries: 0,
      notifyOnFailure: false,
    },
    monitoring: {
      enabled: false,
      logLevel: "error",
      metricsEnabled: false,
      traceEnabled: false,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Generate mock credentials
 */
function generateCredentials() {
  return {
    custom_http: {},
  };
}

// =============================================================================
// API HELPER FUNCTIONS
// =============================================================================

/**
 * Start a workflow via POST /api/agent/run
 */
function startWorkflow() {
  const payload = JSON.stringify({
    manifest: generateTestManifest(),
    workflowDefinition: generateLightweightWorkflow(),
    credentials: generateCredentials(),
    initialInput: {
      loadTest: true,
      vu: __VU,
      iter: __ITER,
      timestamp: Date.now(),
    },
    async: true,
  });

  const params = {
    headers: {
      "Content-Type": "application/json",
    },
    tags: { endpoint: "run", type: "api" },
  };

  const startTime = Date.now();
  const response = http.post(`${BASE_URL}/api/agent/run`, payload, params);
  const latency = Date.now() - startTime;

  runApiLatency.add(latency);

  return { response, latency };
}

/**
 * Poll workflow status via GET /api/agent/{id}/status
 */
function pollStatus(workflowId) {
  const params = {
    tags: { endpoint: "status", type: "api" },
  };

  const startTime = Date.now();
  const response = http.get(`${BASE_URL}/api/agent/${workflowId}/status`, params);
  const latency = Date.now() - startTime;

  statusApiLatency.add(latency);

  return { response, latency };
}

// =============================================================================
// MAIN TEST SCENARIO
// =============================================================================

export default function () {
  group("Workflow Lifecycle", function () {
    const e2eStartTime = Date.now();
    let workflowId = null;
    let workflowSuccess = false;

    // ==========================================================================
    // STEP 1: Create and Start Workflow
    // ==========================================================================
    
    group("1. Start Workflow", function () {
      const { response, latency } = startWorkflow();

      const startChecks = check(response, {
        "run: status is 200": (r) => r.status === 200,
        "run: response has workflowId": (r) => {
          try {
            const body = JSON.parse(r.body);
            workflowId = body.workflowId;
            return !!workflowId;
          } catch {
            return false;
          }
        },
        "run: status is started": (r) => {
          try {
            const body = JSON.parse(r.body);
            return body.status === "started" || body.success === true;
          } catch {
            return false;
          }
        },
        "run: latency < 500ms": () => latency < 500,
      });

      if (!startChecks) {
        runApiErrors.add(1);
        workflowSuccessRate.add(0);
        return;
      }

      activeWorkflows.add(1);
    });

    // Skip polling if workflow didn't start
    if (!workflowId) {
      return;
    }

    // Small delay before first poll
    sleep(0.5);

    // ==========================================================================
    // STEP 2: Poll Status 5 Times
    // ==========================================================================
    
    group("2. Poll Status (5x)", function () {
      let statusChecked = false;
      let pollErrors = 0;

      for (let i = 0; i < 5; i++) {
        const { response, latency } = pollStatus(workflowId);

        const statusChecks = check(response, {
          [`poll ${i + 1}: status is 200`]: (r) => r.status === 200,
          [`poll ${i + 1}: has narrative`]: (r) => {
            try {
              const body = JSON.parse(r.body);
              return body.success === true && body.narrative !== undefined;
            } catch {
              return false;
            }
          },
          [`poll ${i + 1}: latency < 200ms`]: () => latency < 200,
        });

        if (!statusChecks) {
          pollErrors++;
          statusApiErrors.add(1);
          
          // Check for 500 error specifically (Live Feed pressure test)
          if (response.status >= 500) {
            liveFeedErrors.add(1);
          }
        }

        // Check if workflow completed
        try {
          const body = JSON.parse(response.body);
          if (body.narrative?.status === "completed") {
            workflowSuccess = true;
            statusChecked = true;
            break;
          }
          if (body.narrative?.status === "failed") {
            statusChecked = true;
            break;
          }
        } catch {
          // Ignore parse errors
        }

        // Wait between polls (realistic polling interval)
        sleep(0.5 + Math.random() * 0.5);
      }

      // Track workflow outcome
      workflowSuccessRate.add(workflowSuccess ? 1 : 0);
    });

    // Track E2E latency
    const e2eTime = Date.now() - e2eStartTime;
    e2eLatency.add(e2eTime);

    // Decrease active workflow counter
    activeWorkflows.add(-1);
  });

  // Random think time between iterations
  sleep(Math.random() * 2);
}

// =============================================================================
// ADDITIONAL SCENARIOS
// =============================================================================

/**
 * Scenario: Status API Bombardment
 * Tests the Live Feed API under extreme read pressure
 */
export function statusBombardment() {
  const fakeWorkflowId = `bombardment-${uuidv4()}`;
  
  for (let i = 0; i < 10; i++) {
    const response = http.get(`${BASE_URL}/api/agent/${fakeWorkflowId}/status`, {
      tags: { endpoint: "status-bombardment", type: "api" },
    });

    check(response, {
      "bombardment: no 500 error": (r) => r.status !== 500,
      "bombardment: handles gracefully": (r) => r.status === 404 || r.status === 200,
    });

    if (response.status >= 500) {
      liveFeedErrors.add(1);
    }
  }
}

/**
 * Scenario: Concurrent Workflow Creation Spike
 * Tests database write pressure
 */
export function concurrentCreationSpike() {
  const workflows = [];
  
  // Rapidly create 5 workflows without waiting
  for (let i = 0; i < 5; i++) {
    workflows.push(startWorkflow());
  }

  // Check all succeeded
  workflows.forEach(({ response }, idx) => {
    const success = check(response, {
      [`spike ${idx}: created successfully`]: (r) => r.status === 200,
    });
    
    if (!success) {
      runApiErrors.add(1);
    }
  });
}

// =============================================================================
// SETUP AND TEARDOWN
// =============================================================================

export function setup() {
  console.log(`\n🔥 THE CRUCIBLE - Phase 3: Load Testing`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`Target URL: ${BASE_URL}`);
  console.log(`Temporal Enabled: ${TEMPORAL_ENABLED}`);
  console.log(`Max VUs: 1000`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // Verify the API is reachable
  const healthCheck = http.get(`${BASE_URL}/api/agent/run`, {
    headers: { "Content-Type": "application/json" },
  });

  if (healthCheck.status === 0) {
    console.error("❌ Cannot reach API. Is the server running?");
    return { abort: true };
  }

  console.log(`✅ API is reachable (status: ${healthCheck.status})`);
  
  return {
    startTime: Date.now(),
    baseUrl: BASE_URL,
  };
}

export function teardown(data) {
  if (data.abort) {
    console.log("\n❌ Test aborted due to setup failure\n");
    return;
  }

  const duration = ((Date.now() - data.startTime) / 1000).toFixed(2);
  
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`🏁 THE CRUCIBLE - Load Test Complete`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`Total Duration: ${duration}s`);
  console.log(`Base URL: ${data.baseUrl}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`\nCheck the k6 summary above for detailed metrics.`);
  console.log(`Key thresholds:`);
  console.log(`  - P99 Latency < 200ms`);
  console.log(`  - Error Rate < 0.1%`);
  console.log(`  - Live Feed 500s < 10`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
}

// =============================================================================
// HANDLE SUMMARY (Custom HTML Report)
// =============================================================================

export function handleSummary(data) {
  const now = new Date().toISOString().replace(/[:.]/g, "-");
  
  // Generate JSON report
  const jsonReport = {
    timestamp: new Date().toISOString(),
    testName: "The Crucible - Phase 3: Load Testing",
    configuration: {
      baseUrl: BASE_URL,
      maxVUs: 1000,
      duration: "160s",
    },
    thresholds: data.thresholds,
    metrics: {
      httpReqDuration: data.metrics.http_req_duration,
      httpReqFailed: data.metrics.http_req_failed,
      checks: data.metrics.checks,
      runApiLatency: data.metrics.run_api_latency,
      statusApiLatency: data.metrics.status_api_latency,
      e2eLatency: data.metrics.e2e_latency,
      liveFeedErrors: data.metrics.live_feed_errors,
      workflowSuccessRate: data.metrics.workflow_success_rate,
    },
    root_group: data.root_group,
  };

  // Generate simple text summary
  const textSummary = `
THE CRUCIBLE - PHASE 3: LOAD TEST RESULTS
==========================================
Date: ${new Date().toISOString()}
Base URL: ${BASE_URL}

THRESHOLD RESULTS:
${Object.entries(data.thresholds || {})
  .map(([name, threshold]) => `  ${threshold.ok ? "✅" : "❌"} ${name}: ${threshold.ok ? "PASSED" : "FAILED"}`)
  .join("\n")}

KEY METRICS:
  Total Requests: ${data.metrics.http_reqs?.values?.count || "N/A"}
  Failed Requests: ${data.metrics.http_req_failed?.values?.rate?.toFixed(4) || "N/A"}
  
  HTTP Req Duration:
    - Avg: ${data.metrics.http_req_duration?.values?.avg?.toFixed(2) || "N/A"}ms
    - P95: ${data.metrics.http_req_duration?.values?.["p(95)"]?.toFixed(2) || "N/A"}ms
    - P99: ${data.metrics.http_req_duration?.values?.["p(99)"]?.toFixed(2) || "N/A"}ms

  Live Feed 500 Errors: ${data.metrics.live_feed_errors?.values?.count || 0}
  Workflow Success Rate: ${((data.metrics.workflow_success_rate?.values?.rate || 0) * 100).toFixed(2)}%

==========================================
`;

  return {
    [`tests/stress/results/load-test-${now}.json`]: JSON.stringify(jsonReport, null, 2),
    [`tests/stress/results/load-test-${now}.txt`]: textSummary,
    stdout: textSummary,
  };
}
