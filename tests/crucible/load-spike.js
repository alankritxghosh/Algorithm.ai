/**
 * The Crucible - Stage 2: Load Spike Test ("DDoS" Simulation)
 * 
 * k6 load testing script to prove the system can ingest 500 agents/min
 * without database lockups or service degradation.
 * 
 * Configuration:
 * - Ramp: 0 to 500 VUs in 30 seconds
 * - Each VU: POST /api/agent/run with X-Test-Mode: ingestion header
 * - Tests REAL Temporal ingestion with noopWorkflow (not mocks)
 * - Success Criteria: P95 Latency < 300ms
 * 
 * Usage:
 *   k6 run tests/crucible/load-spike.js
 *   k6 run --env BASE_URL=http://localhost:3000 tests/crucible/load-spike.js
 *   K6_WEB_DASHBOARD=true k6 run tests/crucible/load-spike.js
 */

import http from "k6/http";
import { check, sleep, group } from "k6";
import { Counter, Rate, Trend, Gauge } from "k6/metrics";
import { uuidv4 } from "https://jslib.k6.io/k6-utils/1.4.0/index.js";

// =============================================================================
// CONFIGURATION
// =============================================================================

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

/**
 * Load Test Profile: Aggressive ramp to 500 VUs
 * 
 * This simulates a sudden spike of traffic - the "DDoS" scenario.
 */
export const options = {
  stages: [
    { duration: "5s", target: 50 },    // Quick warm-up
    { duration: "10s", target: 200 },  // Ramp to 200
    { duration: "15s", target: 500 },  // Ramp to 500 VUs
    { duration: "30s", target: 500 },  // Hold at 500 for 30s
    { duration: "10s", target: 200 },  // Scale down
    { duration: "5s", target: 0 },     // Cool down
  ],

  // Success thresholds
  thresholds: {
    // 🎯 P95 Latency < 300ms (Primary target)
    "http_req_duration{type:agent_run}": ["p(95)<300", "p(99)<500"],
    
    // Error rate < 1%
    "http_req_failed": ["rate<0.01"],
    
    // Checks pass rate > 99%
    "checks": ["rate>0.99"],
    
    // Custom metrics
    "agent_creation_success": ["rate>0.99"],
    "validation_errors": ["count<10"],
  },

  // Summary output
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
};

// =============================================================================
// CUSTOM METRICS
// =============================================================================

// Success/failure tracking
const agentCreationSuccess = new Rate("agent_creation_success");
const validationErrors = new Counter("validation_errors");

// Latency tracking
const agentRunLatency = new Trend("agent_run_latency", true);

// Throughput
const agentsCreated = new Counter("agents_created");
const requestsPerSecond = new Gauge("requests_per_second");

// =============================================================================
// TEST DATA GENERATORS
// =============================================================================

/**
 * Generate a valid workflow payload for load testing
 * Uses minimal data to reduce network overhead
 */
function generateAgentPayload() {
  const workflowId = uuidv4();
  const now = new Date().toISOString();

  return {
    manifest: {
      goal: `Load Test Agent - VU ${__VU} Iter ${__ITER}`,
      target_audience: "Load Testing",
      integrations: ["custom_http"],
      triggers: ["manual"],
      required_capabilities: ["http_request"],
      type: "automation",
    },
    workflowDefinition: {
      id: workflowId,
      name: `LoadTest-${__VU}-${__ITER}`,
      description: "Minimal workflow for load testing",
      version: "1.0.0",
      triggers: [{ id: "manual", type: "manual" }],
      steps: [
        {
          id: "step-1",
          name: "Test Step",
          description: "Load test step",
          actionType: "transform",
          dependencies: [],
          timeout: 30,
          // 🔴 RetryPolicy is now MANDATORY per the Durability Patch
          retryPolicy: {
            maximumAttempts: 3,
            initialInterval: 1000,
            maximumInterval: 60000,
            backoffCoefficient: 2,
          },
          transformConfig: {
            inputMapping: { timestamp: now },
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
    },
    credentials: { custom_http: {} },
    initialInput: {
      vu: __VU,
      iter: __ITER,
      timestamp: Date.now(),
    },
    async: true,
  };
}

// =============================================================================
// MAIN TEST SCENARIO
// =============================================================================

export default function () {
  group("Agent Creation Spike", function () {
    const payload = generateAgentPayload();
    
    const params = {
      headers: {
        "Content-Type": "application/json",
        // 🔴 CRITICAL: X-Test-Mode: ingestion triggers REAL Temporal workflow
        // Uses noopWorkflow to test actual ingestion throughput
        "X-Test-Mode": "ingestion",
      },
      tags: { type: "agent_run" },
    };

    const startTime = Date.now();
    
    // POST to create/run agent
    const response = http.post(
      `${BASE_URL}/api/agent/run`,
      JSON.stringify(payload),
      params
    );

    const latency = Date.now() - startTime;
    agentRunLatency.add(latency);

    // Validation checks
    const checks = check(response, {
      "status is 200": (r) => r.status === 200,
      "response has workflowId": (r) => {
        try {
          const body = JSON.parse(r.body);
          return !!body.workflowId;
        } catch {
          return false;
        }
      },
      "response indicates success": (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.success === true;
        } catch {
          return false;
        }
      },
      "latency under 300ms": () => latency < 300,
      "ingestion mode confirmed": (r) => {
        try {
          const body = JSON.parse(r.body);
          // Check for either ingestion mode or legacy test mode
          return body.message?.includes("INGESTION MODE") || 
                 body.message?.includes("noopWorkflow") ||
                 body.workflowId?.startsWith("load-test-");
        } catch {
          return false;
        }
      },
    });

    if (checks) {
      agentCreationSuccess.add(1);
      agentsCreated.add(1);
    } else {
      agentCreationSuccess.add(0);
      
      // Track validation errors specifically
      if (response.status === 400) {
        validationErrors.add(1);
        console.log(`[VU ${__VU}] Validation error: ${response.body}`);
      }
    }
  });

  // Small random delay between requests (realistic user behavior)
  sleep(Math.random() * 0.5);
}

// =============================================================================
// ADDITIONAL SCENARIOS
// =============================================================================

/**
 * Scenario: Burst of invalid requests (test validation under load)
 */
export function invalidRequestBurst() {
  const invalidPayloads = [
    // Missing retryPolicy (should fail with new strict schema)
    {
      manifest: { goal: "Test" },
      workflowDefinition: {
        id: uuidv4(),
        name: "Invalid",
        steps: [{ id: "s1", name: "S", actionType: "transform", dependencies: [], timeout: 30 }],
      },
    },
    // Empty steps array
    {
      manifest: { goal: "Test" },
      workflowDefinition: { id: uuidv4(), name: "Empty", steps: [] },
    },
  ];

  const payload = invalidPayloads[Math.floor(Math.random() * invalidPayloads.length)];

  const response = http.post(
    `${BASE_URL}/api/agent/run`,
    JSON.stringify(payload),
    {
      headers: {
        "Content-Type": "application/json",
        // Use mock mode for invalid request testing (no Temporal needed)
        "X-Test-Mode": "true",
      },
    }
  );

  check(response, {
    "invalid request returns 400": (r) => r.status === 400,
    "error message present": (r) => {
      try {
        const body = JSON.parse(r.body);
        return !!body.error;
      } catch {
        return false;
      }
    },
  });
}

// =============================================================================
// SETUP & TEARDOWN
// =============================================================================

export function setup() {
  console.log(`
╔═══════════════════════════════════════════════════════════════════╗
║           THE CRUCIBLE - STAGE 2: LOAD SPIKE TEST                 ║
╠═══════════════════════════════════════════════════════════════════╣
║  Target URL:    ${BASE_URL.padEnd(44)}║
║  Max VUs:       500                                               ║
║  Duration:      ~75 seconds                                       ║
║  Test Mode:     X-Test-Mode: ingestion (REAL Temporal workflows)  ║
║  Workflow:      noopWorkflow (lightweight ingestion test)         ║
╠═══════════════════════════════════════════════════════════════════╣
║  SUCCESS CRITERIA:                                                ║
║  • P95 Latency  < 300ms                                          ║
║  • Error Rate   < 1%                                             ║
║  • Pass Rate    > 99%                                            ║
╚═══════════════════════════════════════════════════════════════════╝
  `);

  // Verify API is reachable
  const healthCheck = http.get(`${BASE_URL}/api/agent/run`);
  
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
  
  console.log(`
╔═══════════════════════════════════════════════════════════════════╗
║           THE CRUCIBLE - STAGE 2: COMPLETE                        ║
╠═══════════════════════════════════════════════════════════════════╣
║  Total Duration: ${duration.padEnd(46)}s║
║  Base URL:       ${data.baseUrl.padEnd(44)}║
╠═══════════════════════════════════════════════════════════════════╣
║  Check the k6 summary above for detailed metrics.                 ║
║  Key metric: http_req_duration{type:agent_run} p(95) < 300ms     ║
╚═══════════════════════════════════════════════════════════════════╝
  `);
}

// =============================================================================
// CUSTOM SUMMARY HANDLER
// =============================================================================

export function handleSummary(data) {
  const now = new Date().toISOString().replace(/[:.]/g, "-");
  
  // Extract key metrics
  const p95Latency = data.metrics.http_req_duration?.values?.["p(95)"] || 0;
  const errorRate = data.metrics.http_req_failed?.values?.rate || 0;
  const successRate = data.metrics.agent_creation_success?.values?.rate || 0;
  
  // Determine pass/fail
  const passed = p95Latency < 300 && errorRate < 0.01 && successRate > 0.99;
  
  const summaryText = `
╔═══════════════════════════════════════════════════════════════════╗
║           THE CRUCIBLE - STAGE 2: FINAL REPORT                    ║
╠═══════════════════════════════════════════════════════════════════╣
║  ${passed ? "✅ PASSED" : "❌ FAILED"}                                                          ║
╠═══════════════════════════════════════════════════════════════════╣
║  P95 Latency:     ${p95Latency.toFixed(2).padEnd(10)}ms  (Target: < 300ms) ${p95Latency < 300 ? "✅" : "❌"}      ║
║  Error Rate:      ${(errorRate * 100).toFixed(2).padEnd(10)}%   (Target: < 1%)   ${errorRate < 0.01 ? "✅" : "❌"}      ║
║  Success Rate:    ${(successRate * 100).toFixed(2).padEnd(10)}%   (Target: > 99%)  ${successRate > 0.99 ? "✅" : "❌"}      ║
╠═══════════════════════════════════════════════════════════════════╣
║  Total Requests:  ${data.metrics.http_reqs?.values?.count || "N/A"}                                            ║
║  VUs (max):       ${data.metrics.vus_max?.values?.max || "N/A"}                                              ║
╚═══════════════════════════════════════════════════════════════════╝
`;

  const jsonReport = {
    timestamp: new Date().toISOString(),
    testName: "Crucible Stage 2: Load Spike",
    passed,
    metrics: {
      p95Latency,
      errorRate,
      successRate,
      totalRequests: data.metrics.http_reqs?.values?.count,
      maxVUs: data.metrics.vus_max?.values?.max,
    },
    thresholds: data.thresholds,
    fullMetrics: data.metrics,
  };

  return {
    [`tests/crucible/results/load-spike-${now}.json`]: JSON.stringify(jsonReport, null, 2),
    [`tests/crucible/results/load-spike-${now}.txt`]: summaryText,
    stdout: summaryText,
  };
}
